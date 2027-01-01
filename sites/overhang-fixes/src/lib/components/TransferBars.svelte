<script>
	// One overhang party's transfer as bars, all on one scale: the party's vote and, dashed, the votes it
	// needs, filled with the votes that move to it; then each other party's vote: the rest of it, the votes on
	// ballots that elected one of the party's MPs that stay, and (at the right, next to where they go) the
	// votes that move. Each bar's top two-thirds is the party vote's party; its bottom third the electorate
	// vote's.
	import { colour } from '$common/parties.js';
	import { votes as fmt } from '$common/format.js';
	import { namer } from '#lib/site.js';
	import { electionId } from '#lib/election.js';
	import { transferEntitlements } from '#lib/transfer.js';

	/**
	 * @type {{x: any, votes: Record<string, number>, notInParliament: number, max: number,
	 *   ev: Record<string, Record<string, number>> | null, legend?: boolean, estimated?: boolean,
	 *   transfers: any[], qualified: string[], otherSeats: number}}
	 * x: a transfer from fixes.py. votes: party votes as cast. notInParliament: party votes for parties
	 * that didn't qualify. max: the votes a full-width bar stands for. ev: how each party's voters (by
	 * party id, "other" for parties not in Parliament) cast their electorate votes (by candidate's party,
	 * "other" for candidates with no party list, "none" for no valid electorate vote), or null if unknown.
	 * legend: show the key above the bars. estimated: the split votes are estimates (for the key).
	 * transfers, qualified, otherSeats: every transfer, the parties in Parliament and the electorates won by
	 * candidates with no party list, for the slider's seat count.
	 */
	let { x, votes, notInParliament, max, ev, legend = false, estimated = false, transfers, qualified, otherSeats } = $props();

	const name = namer(electionId());
	const P = $derived(x.party);
	// The share slider: the share of each party's votes on ballots that elected P's MPs that moves. It starts
	// at the share the transfer found; the bars follow it.
	// svelte-ignore state_referenced_locally
	let f = $state(x.f);
	const S = $derived(Object.values(x.split).reduce((a, b) => a + /** @type {number} */ (b), 0));
	const moved = $derived(/** @type {Record<string, number>} */ (Object.fromEntries(Object.entries(x.split).map(([q, n]) => [q, f * /** @type {number} */ (n)]))));
	const total = $derived(x.wasted_used + f * S);
	/** P's Sainte-Laguë share of 120 at this share, or null on a tie for the last seat. */
	const seatsAt = $derived.by(() => {
		try {
			return transferEntitlements(transfers, votes, qualified, otherSeats, P, f)[P] ?? 0;
		} catch {
			return null;
		}
	});
	/** The box for the votes P needs, and the moved votes in it: as wide as whichever is more. */
	const boxed = $derived(Math.max(x.needed, total));
	const w = (/** @type {number} */ v) => `${(100 * Math.max(0, v)) / max}%`;
	/** The parties votes come from, with null for those not in Parliament. */
	const sources = $derived([
		{ id: null, label: 'Not in Parliament', total: notInParliament, split: x.wasted, moved: x.wasted_used },
		...Object.entries(x.split).map(([q, n]) => ({ id: q, label: name(q), total: votes[q], split: n, moved: moved[q] }))
	]);
	const short = $derived(x.needed - total);

	/** The width of a bar's track in pixels, less the room for the arrows (.track's padding). */
	const ARROW_ROOM = 24;
	let trackWidth = $state(0);
	/**
	 * The angle (degrees anticlockwise from east) from the end of source i's bar to the middle of the box for
	 * the votes P needs. Kept between 25 and 120, so the arrow always curves up and stays clear of its own bar.
	 * @param {number} i @param {number} end the votes at the bar's right end
	 */
	function arrowAngle(i, end) {
		const barWidth = trackWidth - ARROW_ROOM;
		if (barWidth <= 0) return 60;
		const dx = ((votes[P] + boxed / 2 - end) / max) * barWidth - 9;
		const dy = 9.5 + 24.5 * (i + 1); // about the rows' height, at the chart's font size
		return Math.min(120, Math.max(25, (Math.atan2(dy, dx) * 180) / Math.PI));
	}
	/**
	 * An arrow's path: right from (0, 10), the middle of the bar's end, then curving to point at `angle`.
	 * Short enough to stay out of the row above.
	 * @param {number} angle
	 */
	function arrowPath(angle) {
		const at = (/** @type {number} */ deg, /** @type {number} */ len) =>
			[len * Math.cos((deg * Math.PI) / 180), -len * Math.sin((deg * Math.PI) / 180)];
		const [ux, uy] = at(angle, 12);
		const [x, y] = [9 + ux, 10 + uy];
		const [ax, ay] = at(angle + 145, 5);
		const [bx, by] = at(angle - 145, 5);
		return `M0 10Q9 10 ${x} ${y}M${x + ax} ${y + ay}L${x} ${y}L${x + bx} ${y + by}`;
	}
	/** The largest party votes come from, for the legend's example bar. */
	const example = $derived(Object.keys(x.split)[0]);

	/**
	 * A party's votes split by where their electorate votes went, largest first ("none" last), totalling
	 * `total`: all of them, or (with `less`) all but `less` of those for the overhang party's candidates.
	 * @param {string | null} q @param {number} total @param {number} less
	 */
	function pieces(q, total, less = 0) {
		const row = ev?.[q ?? 'other'];
		if (!row) return [{ k: 'none', v: total }];
		const entries = Object.entries(row).map(([k, v]) => ({ k, v: k === P ? v - less : v })).filter((e) => e.v > 0);
		entries.sort((a, b) => (a.k === 'none' ? 1 : b.k === 'none' ? -1 : b.v - a.v));
		const sum = entries.reduce((a, e) => a + e.v, 0);
		return entries.map((e) => ({ k: e.k, v: (e.v * total) / sum }));
	}
	/** The bottom band's colour for an electorate vote: none for no valid vote. */
	/** A share as a percentage, to one decimal place (the slider's steps). */
	const pctOf = (/** @type {number} */ f) => `${(100 * f).toFixed(1)}%`;
	const evColour = (/** @type {string} */ k) => (k === 'none' ? 'transparent' : colour(k === 'other' ? null : k));

	/**
	 * A segment's tooltip: "1,234 ballots with party vote ACT and electorate vote National", and a note.
	 * @param {number} n @param {string | null} pv party vote (null: a party not in Parliament)
	 * @param {string} ev electorate vote, as in `ev` @param {string} [note]
	 */
	function tipText(n, pv, ev, note = '') {
		const pvPart = pv === null ? 'a party vote for a party not in Parliament' : `party vote ${name(pv)}`;
		const evPart = ev === 'none' ? 'no valid electorate vote'
			: ev === 'other' ? 'an electorate vote for a candidate with no party list' : `electorate vote ${name(ev)}`;
		return `${fmt(n)} ballots with ${pvPart} and ${evPart}${note}`;
	}

	/**
	 * The tooltip for the votes on ballots that elected P's MPs that stay, or that move: "95,091 ballots: 57.4% of
	 * the 165,528 ballots with party vote ACT that elected a National MP. These stay; …"
	 * @param {{id: string | null, split: number, moved: number}} s @param {boolean} moves
	 */
	function shareTip(s, moves) {
		const share = s.split > 0 ? s.moved / s.split : 0;
		const who = s.id === null ? 'a party vote for a party not in Parliament' : `party vote ${name(s.id)}`;
		const of = `of the ${fmt(s.split)} ballots with ${who} that elected a ${name(P)} MP.`;
		return moves
			? `${fmt(s.moved)} ballots: ${pctOf(share)} ${of} ${share >= 1 ? 'All of them move' : 'This is the share that moves'} to ${name(P)}.`
			: `${fmt(s.split - s.moved)} ballots: ${pctOf(1 - share)} ${of} These stay; the other ${pctOf(share)} move to ${name(P)}.`;
	}

	// One tooltip for the chart, in the style of $common/Term.svelte's: fixed to the viewport, kept inside
	// it, above the segment (or below it, if there's no room above).
	let tip = $state('');
	/** @type {DOMRect | null} */
	let anchor = $state(null);
	/** @type {HTMLSpanElement | undefined} */
	let box = $state();
	let tipX = $state(0);
	let tipY = $state(0);
	/** Handlers that show `text` for a segment on hover or tap. */
	const hover = (/** @type {string} */ text) => ({
		onpointerenter: (/** @type {PointerEvent} */ e) => { tip = text; anchor = /** @type {Element} */ (e.currentTarget).getBoundingClientRect(); },
		onpointerleave: (/** @type {PointerEvent} */ e) => { if (e.pointerType === 'mouse') anchor = null; },
		onclick: (/** @type {MouseEvent} */ e) => { tip = text; anchor = /** @type {Element} */ (e.currentTarget).getBoundingClientRect(); }
	});
	$effect(() => {
		if (!anchor || !box) return;
		const w = box.offsetWidth, h = box.offsetHeight, margin = 8;
		tipX = Math.min(Math.max(anchor.left + anchor.width / 2 - w / 2, margin), innerWidth - margin - w);
		tipY = anchor.top < h + 12 ? anchor.bottom + 6 : anchor.top - h - 6;
		const close = (/** @type {Event} */ ev) => {
			if (!(ev.target instanceof Element && ev.target.closest('.seg'))) anchor = null;
		};
		addEventListener('pointerdown', close);
		addEventListener('scroll', close, { passive: true });
		return () => { removeEventListener('pointerdown', close); removeEventListener('scroll', close); };
	});
</script>

{#snippet arrow(/** @type {number} */ angle)}
	<svg class="arrow" width="24" height="20" aria-hidden="true"><path d={arrowPath(angle)} /></svg>
{/snippet}

{#if legend}
	<div class="legend small">
		<!-- The example bar at the chart's size, with a line from each label to its band. Units: 10 = 1em. -->
		<svg class="bands" viewBox="0 0 200 28" aria-hidden="true">
			<rect x="0" y="6.5" width="32" height="9.8" style:fill={colour(example)} />
			<rect x="0" y="16.7" width="32" height="4.8" style:fill={colour(P)} />
			<line x1="34" y1="11.4" x2="44" y2="5" />
			<line x1="34" y1="19.1" x2="44" y2="23" />
			<text x="46" y="5">Party vote: {name(example)}</text>
			<text x="46" y="23">Electorate vote: {name(P)}</text>
		</svg>
		<span class="sr-only">Each bar’s top two-thirds is the party vote, its bottom third the electorate vote.</span>
		<span class="keys">
			<span><span class="key seg rest" style:--pv="var(--text-2)" style:--ev="var(--text-2)"></span>Votes ineligible for transfer</span>
			<span><span class="key seg split" style:--pv="var(--text-2)" style:--ev="var(--text-2)"></span>Elected an overhang party’s MP{estimated ? ' (estimated)' : ''}, but stays</span>
			<span><span class="key seg moved" style:--pv="var(--text-2)" style:--ev="var(--text-2)"></span>{@render arrow(60)}Moves to the overhang party</span>
			<span><span class="key need"></span>Votes it needs</span>
		</span>
	</div>
{/if}

<div class="bars" role="group" aria-label="{name(P)}’s transfer">
	<span class="label"><span class="swatch" style:background={colour(P)}></span>{name(P)}</span>
	<span class="track" bind:clientWidth={trackWidth} role="img" aria-label="{name(P)}: {fmt(votes[P])} party votes; needs {fmt(x.needed)} more; gets {fmt(total)}">
		{#each pieces(P, votes[P]) as p (p.k)}
			<span class="seg" style:width={w(p.v)} style:--pv={colour(P)} style:--ev={evColour(p.k)}
				{...hover(tipText(p.v, P, p.k))}></span>
		{/each}
		<span class="boxed" style:width={w(boxed)}>
			{#each sources as s (s.id)}
				<span class="seg" style:width="{(100 * s.moved) / boxed}%" style:--pv={colour(s.id)} style:--ev={colour(P)}
					{...hover(tipText(s.moved, s.id, P, `. Counted for ${name(P)}.`))}></span>
			{/each}
			<span class="need" style:width="{(100 * x.needed) / boxed}%" aria-hidden="true"></span>
		</span>
	</span>
	<span class="figure">
		+{fmt(total)}
		{#if short > 0.5}<span class="muted of-needed">of {fmt(x.needed)} needed</span>{/if}
	</span>

	{#each sources as s, i (s.id)}
		<span class="label" class:first={i === 0}><span class="swatch" style:background={colour(s.id)}></span>{s.label}</span>
		<span class="track" class:first={i === 0} role="img"
			aria-label="{s.label}: {fmt(s.total)} party votes; {fmt(s.split)} on ballots that elected a {name(P)} MP; {fmt(s.moved)} move">
			{#each pieces(s.id, s.total - s.split, s.split) as p (p.k)}
				<span class="seg rest" style:width={w(p.v)} style:--pv={colour(s.id)} style:--ev={evColour(p.k)}
					{...hover(tipText(p.v, s.id, p.k, p.k === P ? `, for ${name(P)} candidates who lost.` : ''))}></span>
			{/each}
			<span class="seg split" style:width={w(s.split - s.moved)} style:--pv={colour(s.id)} style:--ev={colour(P)}
				{...hover(shareTip(s, false))}></span>
			<span class="seg moved" style:width={w(s.moved)} style:--pv={colour(s.id)} style:--ev={colour(P)}
				{...hover(shareTip(s, true))}></span>
			{#if s.moved > 0.5}{@render arrow(arrowAngle(i, s.total))}{/if}
		</span>
		<span class="figure" class:first={i === 0}>−{fmt(s.moved)}</span>
	{/each}
</div>
{#if x.covered}
	<!-- Try another share: the bars above follow, and so does P's share of the House. -->
	<div class="slider small">
		<label for="share-{P}">Try another share:</label>
		<span class="range">
			<!-- Dragging moves in steps of 0.1%; it starts (and resets) at the exact share the transfer found,
			     which is between steps. (step="any", so the browser doesn't round that starting value.) -->
			<input id="share-{P}" type="range" min="0" max="1" step="any" value={f}
				oninput={(e) => (f = Math.round(1000 * Number(e.currentTarget.value)) / 1000)} />
			<span class="mark" style:--at={x.f} aria-hidden="true">{pctOf(x.f)}: just enough</span>
		</span>
		<output for="share-{P}">
			<strong>{pctOf(f)}</strong> of each party’s votes on ballots that elected a {name(P)} MP gives {name(P)}
			{#if seatsAt === null}a tie for the last seat{:else}<strong>{seatsAt}</strong> of 120 seats{/if}
			for its {x.electorates} electorates{#if seatsAt !== null && seatsAt < x.electorates}: {x.electorates - seatsAt}
				short{:else if seatsAt !== null && seatsAt > x.electorates}: {seatsAt - x.electorates} too
				many{:else if seatsAt !== null}: enough{/if}.
		</output>
		{#if Math.abs(f - x.f) > 1e-9}<button type="button" onclick={() => (f = x.f)}>Reset</button>{/if}
	</div>
{/if}
<span role="tooltip" class="tip" class:open={anchor !== null} bind:this={box} style:left="{tipX}px" style:top="{tipY}px">{tip}</span>

<style>
	.bars {
		display: grid; grid-template-columns: max-content minmax(0, 1fr) max-content; gap: 0.3em 0.6em;
		align-items: center; margin: 0.6em 0 0.4em; font-size: 0.85rem;
	}
	.label { white-space: nowrap; }
	.figure { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
	.first { margin-top: 0.7em; }
	/* On a phone, leave more room for the bars. */
	@media (max-width: 600px) {
		/* The page's table has this number too. */
		.of-needed { display: none; }
		/* Names wrap, as narrow as the longest word. A second line spills evenly above and below the row
		   (at a bar's height), so the rows stay evenly spaced, as arrowAngle() assumes. */
		.bars { grid-template-columns: min-content minmax(0, 1fr) max-content; }
		.label { display: flex; align-items: center; height: 1.5em; line-height: 1.1; white-space: normal; }
		.label .swatch { flex: none; }
	}
	/* The padding is room for the arrows (ARROW_ROOM), on every bar so they share a scale. */
	.track { display: flex; height: 1.5em; align-items: stretch; padding-right: 24px; }
	/* From the votes that move, towards the box for the votes the overhang party needs. */
	.arrow { flex: none; align-self: center; overflow: visible; pointer-events: none; }
	.arrow path { fill: none; stroke: var(--text); stroke-width: 1.3; stroke-linecap: round; stroke-linejoin: round; }
	.track > .arrow { margin-right: -24px; }
	.keys .arrow { margin-left: -0.35em; }
	/* Top two-thirds: the party vote's party (--pv). Bottom third: the electorate vote's (--ev), if shown.
	   A hairline gap between them, so similar colours still read as two bands. --a fades both. */
	.seg {
		--a: 100%; --cut: 66.67%;
		display: block; flex: none;
		background: linear-gradient(to bottom,
			color-mix(in srgb, var(--pv) var(--a), transparent) 0 calc(var(--cut) - 0.5px),
			transparent calc(var(--cut) - 0.5px) calc(var(--cut) + 0.5px),
			color-mix(in srgb, var(--ev, transparent) var(--a), transparent) calc(var(--cut) + 0.5px) 100%);
	}
	/* The moved votes, and over them, the dashed box for the votes P needs: they can spill past it, or
	   leave it part empty, when the slider is off the share the transfer found. */
	.boxed { display: flex; flex: none; position: relative; }
	/* (Only in the bars: the legend's key for it is a .need too.) */
	.boxed > .need {
		position: absolute; top: 0; bottom: 0; left: 0; box-sizing: border-box; border: 1px dashed var(--text);
		pointer-events: none;
	}
	/* The votes that move are outlined. */
	.moved { box-shadow: inset 0 0 0 1px var(--text); }
	/* A small gap before the votes that move, as if they're about to leave the bar. */
	.track > .moved { margin-left: 3px; }
	.split { --a: 100%; }
	/* The segment under the pointer, at full strength. */
	.track .seg:hover { --a: 100%; }
	.rest { --a: 50%; }

	.legend { display: flex; flex-wrap: wrap; align-items: center; gap: 0.6em 1.6em; color: var(--text-2); margin: 0.5em 0; }
	/* The example bar, with a label beside each band. */
	/* 20em by 2.8em, so the viewBox's 10 units are 1em: the bar is 1.5em tall like the chart's. */
	.bands { width: 20em; height: 2.8em; overflow: visible; flex: none; }
	.bands text { font-size: 10px; dominant-baseline: central; fill: var(--text-2); }
	.bands line { stroke: var(--text-2); stroke-width: 0.8; }
	.keys { display: flex; flex-wrap: wrap; gap: 0.3em 1.2em; }
	.keys > span { display: inline-flex; align-items: center; gap: 0.35em; }
	.key { display: inline-block; width: 1.6em; height: 1.2em; }
	.key.need { border: 1px dashed var(--text); box-sizing: border-box; }
	.slider {
		display: flex; flex-wrap: wrap; align-items: center; gap: 0.4em 0.8em; margin: 0.3em 0 0.8em;
		color: var(--text-2);
	}
	.range { position: relative; flex: 1 1 14em; padding-bottom: 1.3em; }
	.range input { width: 100%; margin: 0; accent-color: var(--accent); }
	/* Under the slider, at the share the transfer found (the thumb is about 16px wide). */
	.mark {
		position: absolute; top: 1.4em; left: calc(var(--at) * (100% - 16px) + 8px); transform: translateX(-50%);
		white-space: nowrap; font-size: 0.85em;
	}
	.mark::before {
		content: ''; position: absolute; left: 50%; top: -0.45em; height: 0.4em; border-left: 1px solid var(--text-2);
	}
	output { flex: 1 1 100%; color: var(--text); }
	.slider button { font: inherit; padding: 0.15em 0.6em; }
	.tip {
		display: none; position: fixed; z-index: 10;
		width: max-content; max-width: min(18em, calc(100vw - 16px)); padding: 0.45em 0.65em;
		border: 1px solid var(--border); border-radius: 6px; background: var(--surface-2); color: var(--text);
		font-size: 0.85rem; font-weight: 400; line-height: 1.35; text-align: left; white-space: normal;
		box-shadow: 0 2px 8px rgb(0 0 0 / 0.15); pointer-events: none;
	}
	.tip.open { display: block; }
	.sr-only {
		position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap;
	}
</style>
