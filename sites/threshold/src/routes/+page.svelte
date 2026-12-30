<script>
	import { onMount } from 'svelte';
	import { replaceState } from '$app/navigation';
	import Byline from '$common/Byline.svelte';
	import Parliament from '$common/Parliament.svelte';
	import Controls from '#lib/components/Controls.svelte';
	import Detail from '#lib/components/Detail.svelte';
	import { ACTUAL, formatHash, parseHash, resultOf } from '#lib/rules.js';
	import { DATA, ELECTIONS, chart } from '#lib/site.js';

	let tenths = $state(ACTUAL.tenths);
	let coattailing = $state(ACTUAL.coattailing);
	/** The election shown in full. */
	let election = $state(ELECTIONS[0]);
	const settings = $derived({ tenths, coattailing });

	const actuals = Object.fromEntries(ELECTIONS.map((id) => [id, resultOf(DATA[id], ACTUAL)]));
	const results = $derived(Object.fromEntries(ELECTIONS.map((id) => [id, resultOf(DATA[id], settings)])));

	/** How many seats changed hands: gains, or losses if there are more (the House can change size). */
	function changed(/** @type {any} */ a, /** @type {any} */ b) {
		let gains = 0, losses = 0;
		for (const p of Object.keys({ ...a.seats, ...b.seats })) {
			const d = (a.seats[p]?.total ?? 0) - (b.seats[p]?.total ?? 0);
			if (d > 0) gains += d;
			else losses -= d;
		}
		return Math.max(gains, losses);
	}
	/** Seats by bloc: left, unaligned (if any) and right, e.g. "45 | 12 | 59". Others go after it, muted, in brackets. */
	const blocText = (/** @type {any} */ { blocs: b }) =>
		[b.left.seats, ...(b.unaligned.seats ? [b.unaligned.seats] : []), b.right.seats].join(' | ');
	const blocTitle = (/** @type {any} */ { blocs: b }) =>
		`left bloc | ${b.unaligned.seats ? 'unaligned | ' : ''}right bloc${b.other.seats ? ' (other)' : ''}`;
	const changeText = (/** @type {number} */ n) => (n === 0 ? 'No change' : `${n} seat${n === 1 ? '' : 's'} changed`);

	function readHash() {
		const h = parseHash(location.hash, ELECTIONS);
		if (h.election) election = h.election;
		if (h.tenths !== undefined) tenths = h.tenths;
		if (h.coattailing !== undefined) coattailing = h.coattailing;
	}
	/** Keep the address a link to what's showing. */
	const writeHash = () => replaceState(formatHash(election, { tenths, coattailing }), {});
	function choose(/** @type {string} */ id) {
		election = id;
		writeHash();
	}
	onMount(readHash);
</script>

<svelte:window onhashchange={readHash} />
<svelte:head>
	<title>What if the threshold were different?</title>
	<meta name="description" content="What New Zealand’s Parliaments since 2008 would have looked like with a different party vote threshold, or without coat-tailing." />
</svelte:head>

<h1>What if the threshold were different?</h1>
<Byline />
<p>
	To get into Parliament, a party needs to meet one of two <strong>thresholds</strong>: 5% of the party vote, or one
	electorate. The latter is also known as <em>coat-tailing</em>, because the electorate winner can bring in list MPs. On
	this page, you can see what recent Parliaments would have looked like under different thresholds.
</p>
<div class="warning" role="note">
	<p><strong>Warning: This assumes everyone would vote as they did, which may not be the case!</strong></p>
	<p>
		With a lower threshold, for example, fewer people might avoid minor parties for fear of wasting their vote. This is a
		naive application of modified rules, <em>not</em> what would have happened if the election campaigns had been run under
		them.
	</p>
</div>

<Controls bind:tenths bind:coattailing {election} onsettle={writeHash} />

<div class="cards" role="group" aria-label="Elections">
	{#each ELECTIONS as id (id)}
		{@const r = results[id]}
		{@const c = chart(r, id)}
		{@const n = changed(r, actuals[id])}
		<button type="button" class="card" aria-pressed={id === election} onclick={() => choose(id)}>
			<span class="card-title">{id}</span>
			<Parliament seats={c.seats} names={c.names} majority={r.majority} compact />
			<span class="small" title={blocTitle(r)}>{blocText(r)}{#if r.blocs.other.seats}{' '}<span class="muted">({r.blocs.other.seats})</span>{/if}</span>
			<span class="small" class:muted={!n}>{changeText(n)}</span>
		</button>
	{/each}
</div>

<h2>{election}</h2>
<Detail data={DATA[election]} result={results[election]} actual={actuals[election]} {settings} />

<style>
	.warning {
		border: 1px solid var(--warn-border); border-left-width: 4px; background: var(--warn-bg);
		padding: 0.6em 0.9em; margin: 1em 0; max-width: var(--measure); border-radius: 4px;
	}
	.warning p { margin: 0.3em 0; }
	.warning strong { color: var(--warn-text); }
	/* Every election in one row, which scrolls if there isn't room. The padding keeps the focus outline from being cut off. */
	.cards {
		display: grid; grid-auto-flow: column; grid-auto-columns: minmax(7.5rem, 1fr); gap: 0.5em;
		margin: 1em -4px; padding: 4px; overflow-x: auto;
	}
	.card {
		display: flex; flex-direction: column; gap: 0.2em; padding: 0.5em; font: inherit; color: inherit; text-align: left;
		border: 1px solid var(--border); border-radius: 8px; background: var(--surface-2); cursor: pointer;
	}
	.card:hover { border-color: var(--accent); }
	.card[aria-pressed='true'] { border-color: var(--accent); box-shadow: inset 0 0 0 1px var(--accent); }
	.card:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
	.card-title { font-weight: 600; }
	.card :global(figure) { margin: 0.2em 0; width: 100%; }
	h2 { margin-top: 1.2em; }
</style>
