<script>
	import Term from '$common/Term.svelte';
	import Parliament from '$common/Parliament.svelte';
	import WeightedParliament from '#lib/components/WeightedParliament.svelte';
	import { pct } from '$common/format.js';
	import { resolve } from '$app/paths';
	import { data, name, listJoin, chart, PRESET_TEXT } from '#lib/site.js';

	const href = (/** @type {string} */ path) => resolve(/** @type {any} */ (path));
	const f = data.fixes;
	const actual = f.actual.result;
	const totalVotes = Object.values(actual.votes).reduce((a, b) => a + /** @type {number} */ (b), 0);
	const overhangers = Object.entries(actual.overhang_by_party).map(([p, n]) => ({
		p, n, won: actual.seats[p].electorate, ent: actual.entitlement[p] ?? 0, share: actual.votes[p] / totalVotes
	}));
	const singleA = f.single_vote.presets.A.result;
	const dropped = actual.qualified.filter((/** @type {string} */ p) => !singleA.qualified.includes(p));

	/** @type {{label: string, sub?: string, path: string, r: any, weighted?: boolean, warn?: boolean}[]} */
	const rows = [
		{ label: 'Actual result', path: '/', r: actual },
		...Object.entries(f.enlarge.presets).map(([n, x]) => ({ label: 'Bigger House', sub: `${n} seats before overhang`, path: '/bigger-house/', r: /** @type {any} */ (x).result })),
		{ label: 'Balancing seats', path: '/balancing-seats/', r: f.balancing.result },
		{ label: 'Party vote coverage', path: '/party-vote-coverage/', r: f.coverage.result },
		{ label: 'Overhang transfer', sub: f.transfer.rates_from ? 'Split votes estimated' : undefined, path: '/overhang-transfer/', r: f.transfer.result },
		{ label: 'Weighted MP votes', path: '/weighted-votes/', r: f.weighted.result, weighted: true },
		...Object.entries(f.single_vote.presets).map(([k, x]) => ({
			label: `Single vote ${k}`, sub: PRESET_TEXT[/** @type {'A'} */ (k)].short, path: `/single-vote/#${k}`,
			r: /** @type {any} */ (x).result, warn: k === 'A'
		}))
	];
	const fmt = (/** @type {number} */ n) => (Number.isInteger(n) ? String(n) : n.toFixed(2));
	const majorityHolder = (/** @type {any} */ r) =>
		r.blocs.left.seats >= r.majority ? 'Left' : r.blocs.right.seats >= r.majority ? 'Right' : 'None';

	/** A card's plain line about the overhang. */
	function overhangLine(/** @type {any} */ r, weighted = false) {
		return r.overhang === 0
			? r.house > 120 ? `No overhang, but ${r.house - 120} extra seats` : 'No overhang'
			: weighted
				? `${r.overhang} overhang MPs, but ${fmt(r.votes_in_house)} votes`
				: `${r.overhang} overhang seat${r.overhang === 1 ? '' : 's'}`;
	}
	/** Each party's vote per MP, where it's below 1. */
	const weightsOf = (/** @type {any} */ r) => Object.fromEntries(Object.entries(r.seats)
		.filter(([, s]) => /** @type {any} */ (s).weight !== undefined).map(([p, s]) => [p, /** @type {any} */ (s).weight]));

</script>

{#snippet card(/** @type {typeof rows[number]} */ row)}
	{@const c = chart(row.r)}
	{@const isActual = row.r === actual}
	<svelte:element this={isActual ? 'div' : 'a'} class="card" class:actual={isActual} href={isActual ? undefined : href(row.path)}>
		<span class="card-head">
			<span class="card-title">{row.label}{#if row.warn}<span class="warn-mark" aria-label="warning">⚠</span>{/if}</span>
			{#if row.sub}<span class="card-sub small muted">{row.sub}</span>{/if}
		</span>
		{#if row.weighted}
			<WeightedParliament seats={c.seats} names={c.names} majority={row.r.majority} mark={row.r.overhang_by_party}
				weights={weightsOf(row.r)} compact />
		{:else}
			<Parliament seats={c.seats} names={c.names} majority={row.r.majority} mark={row.r.overhang_by_party} compact />
		{/if}
		<span class="card-lines small">
			<span>{overhangLine(row.r, row.weighted)}</span>
			{#if row.warn}<span class="warn-line">Unrealistic: read the warning</span>{/if}
		</span>
	</svelte:element>
{/snippet}

<svelte:head>
	<title>Overhang fixes: the {data.election} election under different rules</title>
	<meta name="description" content="What New Zealand’s {data.election} election would have looked like under the fixes proposed for overhang." />
</svelte:head>

<h1>Fixing overhang: the {data.election} election under different rules</h1>

<p>
	In {data.election},
	{#each overhangers as o, i (o.p)}{i ? ' ' : ''}{name(o.p)} won {o.won} electorates, but its {pct(o.share)} of the party vote entitled it to only {o.ent} seat{o.ent === 1 ? '' : 's'}.{/each}
	Under MMP, a party keeps every electorate it wins, so these {actual.overhang}
	<Term tip="Electorates a party won beyond its share of the House from the party vote">overhang</Term> seats were added
	to the House, which has {actual.house} seats instead of 120.
</p>
<p>
	There are several ways to fix this. Each card shows what the {data.election} Parliament would have looked like under
	one of them, from the final results; click one for the details. Unless a fix says otherwise, everyone votes as they did.
	Ringed seats are overhang.
</p>

<div class="cards">
	{#each rows as row (row.label + (row.sub ?? ''))}{@render card(row)}{/each}
</div>

<details class="numbers">
<summary>All the numbers</summary>
<div class="table-wrap">
	<table class="seats compare">
		<thead>
			<tr>
				<th>Fix</th>
				<th class="num">House</th>
				<th class="num">Overhang</th>
				<th class="num"><Term tip="Left bloc | unaligned | right bloc, defined below the table">Blocs</Term><br /><span class="small muted">L | U | R</span></th>
				<th class="num">Majority</th>
				<th>Bloc with a majority</th>
				<th class="num"><Term tip="How far seat shares are from vote shares, party by party: 0 is exactly proportional">Gallagher</Term></th>
				<th class="num"><Term tip="The Gallagher index with each bloc taken as one party">Bloc Gallagher</Term></th>
			</tr>
		</thead>
		<tbody>
			{#each rows as row (row.label + (row.sub ?? ''))}
				<tr class:actual={row.r === actual}>
					<td>
						{#if row.r === actual}<strong>{row.label}</strong>{:else}<a href={href(row.path)}>{row.label}</a>{/if}
						{#if row.warn}<span class="warn-mark" title="Read the warning on its page">⚠</span>{/if}
						{#if row.sub}<br /><span class="small muted">{row.sub}</span>{/if}
					</td>
					<td class="num">{row.r.house}{#if row.weighted}<br /><span class="small muted">{fmt(row.r.votes_in_house)} votes</span>{/if}</td>
					<td class="num">{row.r.overhang}</td>
					<td class="num">{fmt(row.r.blocs.left.seats)} | {fmt(row.r.blocs.unaligned.seats)} | {fmt(row.r.blocs.right.seats)}</td>
					<td class="num">{row.r.majority}</td>
					<td>{majorityHolder(row.r)}</td>
					<td class="num">{row.r.gallagher.toFixed(2)}</td>
					<td class="num">{row.r.bloc_gallagher.toFixed(2)}</td>
				</tr>
			{/each}
		</tbody>
	</table>
</div>
<p class="small muted">
	Blocs: left is {listJoin(data.blocs.left.map(name))}; right is {listJoin(data.blocs.right.map(name))}; unaligned is
	{listJoin(data.blocs.unaligned.map(name))}. For weighted MP votes, bloc figures and the majority are votes in the House,
	not MPs.
</p>
{#if dropped.length}
	<p class="small muted">
		<span class="warn-mark">⚠</span> Single vote A takes each party’s vote from its electorate candidates, which pushes
		{listJoin(dropped.map(name))} under the 5% threshold. See the warning on its page.
	</p>
{/if}
</details>

<style>
	.cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(11.5rem, 1fr)); gap: 1em; margin: 1em 0 1.5em; }
	/* Each card spans three rows of the grid (heading, chart, lines) as a subgrid, so the headings
	   in a row of cards share a height and the charts start level, however the headings wrap. */
	.card {
		display: grid; grid-row: span 3; grid-template-rows: subgrid; row-gap: 0.35em; align-content: start;
		padding: 0.75em 0.85em 0.85em;
		border: 1px solid var(--border); border-radius: 8px; background: var(--surface-2);
		color: inherit; text-decoration: none;
	}
	a.card:hover, a.card:focus-visible { border-color: var(--accent); }
	a.card:hover .card-title { color: var(--accent); }
	.card.actual { border-width: 2px; }
	.card-title { font-weight: 600; }
	.card-head { display: flex; flex-direction: column; gap: 0.05em; }
	.card :global(figure) { margin: 0.3em 0; }
	.card-lines { display: flex; flex-direction: column; color: var(--text-2); }
	.warn-line { color: var(--warn-border); font-weight: 600; }
	.numbers { margin: 1.5em 0; }
	.numbers summary { cursor: pointer; font-weight: 600; }
	.compare td:first-child { min-width: 13em; }
	tr.actual td { background: var(--surface-2); }
	.warn-mark { color: var(--warn-border); margin-left: 0.3em; }
</style>
