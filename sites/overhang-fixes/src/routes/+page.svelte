<script>
	import Term from '$common/Term.svelte';
	import Parliament from '$common/Parliament.svelte';
	import WeightedParliament from '#lib/components/WeightedParliament.svelte';
	import { pct } from '$common/format.js';
	import { colour } from '$common/parties.js';
	import { resolve } from '$app/paths';
	import { data, name, chart, PRESET_TEXT } from '#lib/site.js';

	const href = (/** @type {string} */ path) => resolve(/** @type {any} */ (path));
	const f = data.fixes;
	const actual = f.actual.result;
	const totalVotes = Object.values(actual.votes).reduce((a, b) => a + /** @type {number} */ (b), 0);
	const overhangers = Object.entries(actual.overhang_by_party).map(([p, n]) => ({
		p, n, won: actual.seats[p].electorate, ent: actual.entitlement[p] ?? 0, share: actual.votes[p] / totalVotes
	}));

	/** "Electorate vote everywhere" → "electorate vote everywhere", to go after "Follow". */
	const lowerFirst = (/** @type {string} */ s) => s[0].toLowerCase() + s.slice(1);
	/** @type {{label: string, sub?: string, path: string, r: any, weighted?: boolean, warn?: boolean, noCard?: boolean}[]} */
	const rows = [
		{ label: 'Actual result', path: '/', r: actual },
		...Object.entries(f.enlarge.presets).map(([n, x]) => ({ label: 'Bigger House', sub: `${n} seats before overhang`, path: '/bigger-house/', r: /** @type {any} */ (x).result })),
		{ label: 'Balancing seats', path: '/balancing-seats/', r: f.balancing.result },
		{ label: 'Party vote coverage', path: '/party-vote-coverage/', r: f.coverage.result },
		{ label: 'Weighted MP votes', path: '/weighted-votes/', r: f.weighted.result, weighted: true },
		...Object.entries(f.single_vote.presets).map(([k, x]) => ({
			label: 'Single vote', sub: `Assumption ${k}: Follow ${lowerFirst(PRESET_TEXT[/** @type {'A'} */ (k)].short)}`, path: `/single-vote/#${k}`,
			r: /** @type {any} */ (x).result, warn: k === 'A' || k === 'D', noCard: k === 'A'
		})),
		{ label: 'Overhang transfer', sub: f.transfer.rates_from ? 'Split votes estimated' : undefined, path: '/overhang-transfer/', r: f.transfer.result }
	];
	// Single vote A is so unrealistic that it's in the table but has no card. (Single vote D is also
	// marked unrealistic in the table, but keeps its card.)
	const cards = rows.filter((row) => !row.noCard);
	const fmt = (/** @type {number} */ n) => (Number.isInteger(n) ? String(n) : n.toFixed(2));
	/** The bloc with a majority on its own: 'left', 'right' or null. */
	const majorityBloc = (/** @type {any} */ r) =>
		r.blocs.left.seats >= r.majority ? 'left' : r.blocs.right.seats >= r.majority ? 'right' : null;
	/** A bloc's parties with seats in a result, for their colours. */
	const blocParties = (/** @type {any} */ r, /** @type {string} */ b) =>
		data.blocs[b].filter((/** @type {string} */ p) => r.seats[p]?.total);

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
			<span class="card-title">{row.label}</span>
			{#if row.sub}<span class="card-sub small muted">{row.sub}</span>{/if}
			{#if row.warn}<span class="small warn-mark card-warn">⚠ Unrealistic assumption</span>{/if}
		</span>
		{#if row.weighted}
			<WeightedParliament seats={c.seats} names={c.names} majority={row.r.majority} mark={row.r.overhang_by_party}
				weights={weightsOf(row.r)} compact />
		{:else}
			<Parliament seats={c.seats} names={c.names} majority={row.r.majority} mark={row.r.overhang_by_party} compact />
		{/if}
		<span class="card-lines small">
			<span>{overhangLine(row.r, row.weighted)}</span>
		</span>
	</svelte:element>
{/snippet}

<svelte:head>
	<title>Overhang fixes: the {data.election} election under different rules</title>
	<meta name="description" content="What New Zealand’s {data.election} Parliament would have looked like under the fixes proposed for overhang." />
</svelte:head>

<h1>Overhang fixes: What the {data.election} Parliament would have looked like under different rules</h1>

<p>
	In {data.election},
	{#each overhangers as o, i (o.p)}{i ? ' ' : ''}{name(o.p)} won {o.won} electorates, but only enough party votes for {o.ent} seat{o.ent === 1 ? '' : 's'} ({pct(o.share, 1)}).{/each}
	Under current MMP rules, this introduced {actual.overhang}
	<Term tip="Electorates a party won beyond its share of the House from the party vote">overhang</Term> seats, making for
	a Parliament of {actual.house} seats instead of 120.
</p>
<p>
	There are currently a number of proposals going around for how to fix this. This shows what the {data.election}
	Parliament would have looked like under each of them, assuming everyone votes as they did. Click on each card for
	details.
</p>

<div class="cards">
	{#each cards as row (row.label + (row.sub ?? ''))}{@render card(row)}{/each}
</div>

<details class="numbers">
<summary>Comparison by the numbers</summary>
<div class="table-wrap">
	<table class="seats compare">
		<thead>
			<tr>
				<th>Fix</th>
				<th class="num">House</th>
				<th class="num"><Term tip="Electorates a party won beyond its share of the House from the party vote">Overhang</Term></th>
				<th class="num"><Term tip="left bloc | unaligned | right bloc">Blocs</Term><br /><span class="small muted">L | U | R</span></th>
				<th class="num">Majority</th>
				<th>Majority bloc</th>
				<th class="num"><Term tip="Gallagher index, a measure of proportionality, 0 is perfectly proportional">Gallagher</Term></th>
				<th class="num"><Term tip="The Gallagher index with each bloc taken as one party">Bloc Gallagher</Term></th>
			</tr>
		</thead>
		<tbody>
			{#each rows as row (row.label + (row.sub ?? ''))}
				<tr class:actual={row.r === actual}>
					<td>
						{#if row.r === actual}<strong>{row.label}</strong>{:else}<a href={href(row.path)}>{row.label}</a>{/if}
						{#if row.sub}<br /><span class="small muted">{row.sub}</span>{/if}
						{#if row.weighted}<br /><span class="small muted">votes, not seats</span>{/if}
						{#if row.warn}<span class="small warn-mark">⚠ Unrealistic assumption</span>{/if}
					</td>
					<td class="num">{#if row.weighted}{fmt(row.r.votes_in_house)}<br /><span class="small muted">{row.r.house} MPs</span>{:else}{row.r.house}{/if}</td>
					<td class="num">{row.r.overhang}</td>
					<td class="num">{fmt(row.r.blocs.left.seats)} | {fmt(row.r.blocs.unaligned.seats)} | {fmt(row.r.blocs.right.seats)}</td>
					<td class="num">{row.r.majority}</td>
					<td>
						{#if majorityBloc(row.r)}
							{@const b = /** @type {string} */ (majorityBloc(row.r))}
							{#each blocParties(row.r, b) as p (p)}<span class="swatch" style:background={colour(p)}></span>{/each}{b}
						{:else}<span class="muted">none</span>{/if}
					</td>
					<td class="num">{row.r.gallagher.toFixed(2)}</td>
					<td class="num">{row.r.bloc_gallagher.toFixed(2)}</td>
				</tr>
			{/each}
		</tbody>
	</table>
</div>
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
	.numbers { margin: 1.5em 0; }
	.numbers summary { cursor: pointer; font-weight: 600; }
	.compare td:first-child { min-width: 13em; }
	tr.actual td { background: var(--surface-2); }
	.warn-mark { color: var(--warn-border); margin-left: 0.4em; white-space: nowrap; }
	.card-warn { margin-left: 0; }
</style>
