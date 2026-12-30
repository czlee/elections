<script>
	// The page's two controls: the threshold slider, with the chosen election's parties marked under it, and
	// the coattailing switch.
	import { colour } from '$common/parties.js';
	import { pct } from '$common/format.js';
	import { ACTUAL, MAX_TENTHS, belowThreshold, effectiveThreshold, resultOf, totalVotes } from '#lib/rules.js';
	import { DATA, namer } from '#lib/site.js';

	/**
	 * @type {{tenths: number, coattailing: boolean, election: string, onsettle: () => void}}
	 * election: whose parties to mark. onsettle: called when a control has been changed (for the slider, once
	 * it's let go).
	 */
	let { tenths = $bindable(), coattailing = $bindable(), election, onsettle } = $props();

	const PRESETS = [0, 30, 35, 40, 50];
	const MAX = MAX_TENTHS / 1000;
	/** The slider's thumb, in px: its centre is this/2 from the track's end at either extreme. */
	const THUMB = 18;

	const data = $derived(DATA[election]);
	const effective = $derived(effectiveThreshold(data));
	const qualifies = $derived(new Set(resultOf(data, { tenths, coattailing }).qualified));
	let width = $state(640);
	const xOf = (/** @type {number} */ share) => THUMB / 2 + (width - THUMB) * (share / MAX);
	/**
	 * Labels for the parties whose share is on the slider and either is enough for a seat or came with an
	 * electorate, each on the first row where it fits. A label starts at its party's square, or ends there if
	 * there's no room to the right.
	 */
	const marks = $derived.by(() => {
		const name = namer(election), total = totalVotes(data);
		/** @type {number[]} each row's right-hand end so far */
		const ends = [];
		return Object.entries(data.votes)
			.map(([p, v]) => ({ p, share: /** @type {number} */ (v) / total }))
			.filter(({ p, share }) => share <= MAX && (share >= effective || data.won[p]))
			.sort((a, b) => a.share - b.share)
			.map(({ p, share }) => {
				const text = name(p), x = xOf(share), w = 18 + 6.6 * text.length;
				const flip = x + w > width;
				const [start, end] = flip ? [x + 6 - w, x + 6] : [x - 6, x - 6 + w];
				let row = ends.findIndex((e) => e + 4 <= start);
				if (row < 0) row = ends.length;
				ends[row] = end;
				return { p, share, text, x, row, flip };
			});
	});
	const rows = $derived(Math.max(0, ...marks.map((m) => m.row + 1)));
	const isActual = $derived(tenths === ACTUAL.tenths && coattailing === ACTUAL.coattailing);

	function set(/** @type {number} */ t, /** @type {boolean} */ c) {
		tenths = t;
		coattailing = c;
		onsettle();
	}
</script>

<div class="controls">
	<div class="threshold">
		<div class="row">
			<label for="threshold">Party vote threshold: <strong>{(tenths / 10).toFixed(1)}%</strong></label>
			<span class="presets">
				{#each PRESETS as t (t)}
					<button type="button" aria-pressed={tenths === t} onclick={() => set(t, coattailing)}>{t === 0 ? 'None' : `${t / 10}%`}</button>
				{/each}
			</span>
		</div>
		<div class="track" bind:clientWidth={width} style:--thumb="{THUMB}px">
			<input id="threshold" type="range" min="0" max={MAX_TENTHS} step="1" bind:value={tenths} onchange={onsettle}
				aria-valuetext="{(tenths / 10).toFixed(1)}%" />
			<div class="marks" style:height="{rows * 1.3 + 0.5}em" aria-hidden="true">
				{#each marks as m (m.p)}
					<span class="mark" class:out={!qualifies.has(m.p)} class:flip={m.flip} style:left="{m.x}px"
						style:top="{0.5 + 1.3 * m.row}em" style:--c={colour(m.p)} title="{m.text}: {pct(m.share)}"><span class="square"></span><span class="label">{m.text}</span></span>
				{/each}
			</div>
		</div>
		<p class="small muted key">
			Party votes in {election}: <span class="square sample"></span>gets a share of the seats
			<span class="square sample hollow"></span>doesn’t
		</p>
		{#if tenths > 0 && tenths / 1000 < effective && !belowThreshold(data, { tenths, coattailing }).length}
			<p class="small key">
				This is equivalent to no threshold, because a party needs about {pct(effective, 1)} of the vote to earn a seat under
				the Sainte-Laguë method anyway.
			</p>
		{/if}
	</div>
	<div class="coattailing">
		<span class="row start">
			<button type="button" class="switch" role="switch" aria-checked={coattailing} aria-labelledby="coattailing-label"
				aria-describedby="coattailing-text" onclick={() => set(tenths, !coattailing)}><span class="thumb"></span></button>
			<span id="coattailing-label">Coat-tailing: <strong>{coattailing ? 'on' : 'off'}</strong></span>
		</span>
		<p id="coattailing-text" class="small muted">
			{#if coattailing}
				A party that wins an electorate gets its share of the seats, even if it’s below the threshold.
			{:else}
				A party below the threshold keeps any electorates it wins, but gets no list seats. Those electorates come out of
				the 120, as independents’ do.
			{/if}
		</p>
		<button type="button" class="reset" disabled={isActual} onclick={() => set(ACTUAL.tenths, ACTUAL.coattailing)}>Reset to current rules</button>
	</div>
</div>

<style>
	.controls {
		display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 17rem); gap: 0.8em 2em;
		padding: 0.8em 1em; margin: 1em 0; border: 1px solid var(--border); border-radius: 8px; background: var(--surface-2);
	}
	@media (max-width: 760px) { .controls { grid-template-columns: minmax(0, 1fr); } }
	.row { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.3em 1em; }
	.row.start { justify-content: flex-start; gap: 0.6em; }
	.presets { display: inline-flex; gap: 0.3em; }
	.presets button, .reset {
		font: inherit; font-size: 0.85rem; padding: 0.15em 0.7em; border-radius: 4px; cursor: pointer;
		background: var(--surface); color: var(--text-2); border: 1px solid var(--border);
	}
	.presets button[aria-pressed='true'] { background: var(--accent); color: var(--surface); border-color: var(--accent); }
	.reset:disabled { opacity: 0.5; cursor: default; }
	.track { margin-top: 0.5em; }
	/* Drawn rather than native, so that the thumb's width is known and the marks line up with it. */
	input[type='range'] {
		appearance: none; -webkit-appearance: none; display: block; width: 100%; height: var(--thumb); margin: 0;
		background: transparent; cursor: pointer;
	}
	input::-webkit-slider-runnable-track { height: 4px; border-radius: 2px; background: var(--text-3); }
	input::-moz-range-track { height: 4px; border-radius: 2px; background: var(--text-3); }
	input::-webkit-slider-thumb {
		-webkit-appearance: none; box-sizing: border-box; width: var(--thumb); height: var(--thumb);
		margin-top: calc(2px - var(--thumb) / 2); border-radius: 50%; border: 2px solid var(--surface); background: var(--accent);
	}
	input::-moz-range-thumb {
		box-sizing: border-box; width: var(--thumb); height: var(--thumb); border-radius: 50%;
		border: 2px solid var(--surface); background: var(--accent);
	}
	input:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; border-radius: 4px; }
	.marks { position: relative; font-size: 0.75rem; }
	.mark { position: absolute; display: flex; align-items: center; gap: 4px; line-height: 1.3; white-space: nowrap; transform: translateX(-5px); }
	.mark.flip { flex-direction: row-reverse; transform: translateX(calc(-100% + 5px)); }
	.mark.out .label { color: var(--text-3); }
	/* Square, so they don't look like seats. */
	.square { box-sizing: border-box; flex: none; width: 10px; height: 10px; border-radius: 2px; border: 2.5px solid var(--c); background: var(--c); }
	.mark.out .square { background: var(--surface-2); }
	.square.sample { --c: var(--text-2); display: inline-block; vertical-align: -0.05em; margin: 0 0.3em 0 0.2em; }
	.square.sample.hollow { background: var(--surface-2); margin-left: 0.7em; }
	.key { margin: 0.3em 0 0; }
	.coattailing p { margin: 0.4em 0 0.6em; min-height: 4.4em; }
	@media (max-width: 760px) { .coattailing p { min-height: 0; } }
	.switch {
		position: relative; flex: none; width: 2.4em; height: 1.35em; padding: 0; border: 0; border-radius: 1em;
		background: var(--text-3); cursor: pointer; transition: background 0.15s;
	}
	.switch[aria-checked='true'] { background: var(--party-green); }
	.switch .thumb {
		position: absolute; top: 0.15em; left: 0.15em; width: 1.05em; height: 1.05em; border-radius: 50%;
		background: #fff; transition: transform 0.15s;
	}
	.switch[aria-checked='true'] .thumb { transform: translateX(1.05em); }
	.switch:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
</style>
