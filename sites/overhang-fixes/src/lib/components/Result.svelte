<script>
	// A fix's result: the horseshoe, the key figures (compared with the actual result) and the
	// seats table.
	import Parliament from '$common/Parliament.svelte';
	import WeightedParliament from '#lib/components/WeightedParliament.svelte';
	import Term from '$common/Term.svelte';
	import { colour } from '$common/parties.js';
	import { pct } from '$common/format.js';
	import { chart, namer, partiesOf, listJoin, blocsOf } from '#lib/site.js';
	import { electionData } from '#lib/election.js';
	import CancelledNote from '#lib/components/CancelledNote.svelte';
	import { WORKING_ID, openWorking } from '#lib/components/GallagherWorking.svelte';

	const data = electionData();
	const name = namer(data.election);

	/**
	 * @type {{
	 *   result: any,
	 *   weighted?: boolean,
	 *   singleVote?: boolean,
	 *   balancing?: boolean,
	 *   won?: Record<string, number>,
	 *   children?: import('svelte').Snippet
	 * }}
	 * weighted: show MPs' vote weights. singleVote: show the actual party vote next to the vote here.
	 * balancing: the result has balancing seats (seats above 120 that aren't overhang), shown under
	 * the overhang. won: electorates each party won, where that isn't its electorate MPs (party vote
	 * coverage leaves some unfilled). children: under the key figures.
	 */
	let { result, weighted = false, singleVote = false, balancing = false, won, children } = $props();

	const actual = data.fixes.actual.result;
	const c = $derived(chart(result, data.election));
	/** Each party's vote per MP, where it's below 1. */
	const weights = $derived(Object.fromEntries(Object.entries(result.seats)
		.filter(([, s]) => /** @type {any} */ (s).weight !== undefined).map(([p, s]) => [p, /** @type {any} */ (s).weight])));
	const parties = $derived(partiesOf(result, actual));
	const share = (/** @type {any} */ r, /** @type {string} */ p) =>
		(r.votes[p] ?? 0) / (Object.values(r.votes).reduce((a, b) => a + /** @type {number} */ (b), 0) + r.other_votes);
	const seatsOf = (/** @type {any} */ r, /** @type {string} */ p) => r.seats[p]?.total ?? 0;
	/** Seats as Gallagher sees them: votes in the House if weighted. */
	const effective = (/** @type {string} */ p) => seatsOf(result, p) * (result.seats[p]?.weight ?? 1);
	const fmtSeats = (/** @type {number} */ n) => (Number.isInteger(n) ? String(n) : n.toFixed(2));
	const change = (/** @type {number} */ d) => (d > 0 ? `+${fmtSeats(d)}` : d < 0 ? `−${fmtSeats(-d)}` : '');

	/** Who has a majority on its own, or how short the bigger bloc is. */
	function majorityHolder(/** @type {any} */ r) {
		const b = r.blocs, m = r.majority;
		for (const k of ['left', 'right']) if (b[k].seats >= m) return { text: `${k === 'left' ? 'Left' : 'Right'} bloc`, note: '' };
		const big = b.left.seats >= b.right.seats ? 'left' : 'right';
		return { text: 'No bloc', note: `${big} bloc ${fmtSeats(m - b[big].seats)} short` };
	}
	const overhangers = (/** @type {any} */ r) => /** @type {[string, number][]} */ (Object.entries(r.overhang_by_party));
	const columns = $derived([{ r: result, weighted }, { r: actual, weighted: false }]);
	const BLOCS = blocsOf(data);
	const blocNames = Object.fromEntries(BLOCS.map((b) => [b, listJoin(data.blocs[b].map(name))]));
</script>

<div class="result">
	<div class="chamber">
		{#if weighted}
			<WeightedParliament seats={c.seats} names={c.names} majority={result.majority}
				mark={result.overhang_by_party} highlightLabel="overhang" {weights} />
		{:else}
			<Parliament seats={c.seats} names={c.names} majority={result.majority} overhang={result.overhang}
				mark={result.overhang_by_party} highlightLabel="overhang" blocs={data.blocs} />
		{/if}
	</div>
	<div class="figures">
		<table class="figures-table">
			<thead>
				<tr><th></th><th class="num">Under this fix</th><th class="num">{data.election} result</th></tr>
			</thead>
			<tbody>
				<tr>
					<th scope="row">House</th>
					{#each columns as { r, weighted: w }, i (i)}
						<td class="num">{#if w}{fmtSeats(r.votes_in_house)} votes<br /><span class="small muted">{r.house} MPs</span>{:else}{r.house} seats{/if}</td>
					{/each}
				</tr>
				<tr>
					<th scope="row"><Term tip="Electorates a party won beyond its share of the House from the party vote">Overhang</Term></th>
					{#each columns as { r, weighted: w }, i (i)}
						<td class="num">
							{#if w}
								{fmtSeats(r.votes_in_house - (r.house - r.overhang))} votes
								<span class="small muted line">{r.overhang} overhang MPs</span>
							{:else}
								{r.overhang}
							{/if}
							{#each w ? [] : overhangers(r) as [p, n] (p)}
								<span class="small muted line"><span class="swatch" style:background={colour(p)}></span>{name(p)} +{n}</span>
							{/each}
							{#if balancing && i === 0}
								<span class="small muted line">{r.extra - r.overhang} balancing seats</span>
							{/if}
						</td>
					{/each}
				</tr>
				<tr>
					<th scope="row">{weighted ? 'Votes' : 'Seats'} for majority</th>
					{#each columns as { r, weighted: w }, i (i)}<td class="num">{r.majority} {w ? 'votes' : 'seats'}</td>{/each}
				</tr>
				<tr>
					<th scope="row">Blocs<br /><span class="small muted">{#each BLOCS as k, j (k)}{j ? ' | ' : ''}<Term tip={blocNames[k]}>{k}</Term>{/each}</span></th>
					{#each columns as { r }, i (i)}
						<td class="num blocs">{#each BLOCS as k, j (k)}{j ? ' | ' : ''}{fmtSeats(r.blocs[k].seats)}{/each}</td>
					{/each}
				</tr>
				<tr>
					<th scope="row">Majority on its own</th>
					{#each columns as { r }, i (i)}
						{@const h = majorityHolder(r)}
						<td class="num">{h.text}{#if h.note}<br /><span class="small muted">{h.note}</span>{/if}</td>
					{/each}
				</tr>
				<tr>
					<th scope="row"><span class="jump"><a href="#{WORKING_ID}" onclick={openWorking} aria-describedby="gallagher-jump-tip">Gallagher index</a><span
						id="gallagher-jump-tip" role="tooltip" class="jump-tip">Click to jump to explanation below</span></span></th>
					{#each columns as { r }, i (i)}<td class="num">{r.gallagher.toFixed(2)}</td>{/each}
				</tr>
				<tr>
					<th scope="row"><Term tip="The Gallagher index with each bloc ({data.blocs.unaligned ? 'left, right, unaligned' : 'left, right'} and other) taken as one party">Bloc Gallagher</Term></th>
					{#each columns as { r }, i (i)}<td class="num">{r.bloc_gallagher.toFixed(2)}</td>{/each}
				</tr>
			</tbody>
		</table>
		{@render children?.()}
	</div>
</div>

<div class="table-wrap">
	<table class="seats grouped">
		<thead>
			<tr>
				<th rowspan="2">Party</th>
				{#if singleVote}<th class="num" rowspan="2">Party vote</th><th class="num" rowspan="2">Single vote</th>{:else}<th class="num" rowspan="2">Party vote</th>{/if}
				<th class="num" rowspan="2">Electorates won</th>
				<th class="group start" class:fix={!weighted} colspan="3">MPs under this fix</th>
				{#if weighted}<th class="group start fix" colspan="2">Votes in the House</th>{/if}
				<th class="group start" colspan="3">MPs under {data.election} result</th>
				<th class="num start" rowspan="2">Change</th>
			</tr>
			<tr>
				<th class="num start" class:fix={!weighted}>Electorate</th>
				<th class="num" class:fix={!weighted}>List</th>
				<th class="num" class:fix={!weighted}>Total</th>
				{#if weighted}
					<th class="num start fix">Per MP</th>
					<th class="num fix">Total</th>
				{/if}
				<th class="num start">Electorate</th>
				<th class="num">List</th>
				<th class="num">Total</th>
			</tr>
		</thead>
		<tbody>
			{#each parties as p (p)}
				{@const s = result.seats[p]}
				{@const a = actual.seats[p]}
				<tr>
					<td><span class="swatch" style:background={colour(p)}></span>{name(p)}</td>
					{#if singleVote}<td class="num">{pct(share(actual, p))}</td>{/if}
					<td class="num">{pct(share(result, p))}</td>
					<td class="num">{won?.[p] ?? s?.electorate ?? 0}</td>
					<td class="num start" class:fix={!weighted}>{s?.electorate ?? 0}</td>
					<td class="num" class:fix={!weighted}>{s?.list ?? 0}</td>
					<td class="num" class:fix={!weighted}>{#if weighted}{s?.total ?? 0}{:else}<strong>{s?.total ?? 0}</strong>{/if}</td>
					{#if weighted}
						<td class="num start fix">{s?.weight !== undefined ? s.weight.toFixed(3) : 1}</td>
						<td class="num fix"><strong>{fmtSeats(effective(p))}</strong></td>
					{/if}
					<td class="num start">{a?.electorate ?? 0}</td>
					<td class="num">{a?.list ?? 0}</td>
					<td class="num">{a?.total ?? 0}</td>
					<td class="num start">{change((weighted ? effective(p) : seatsOf(result, p)) - seatsOf(actual, p))}</td>
				</tr>
			{/each}
			{#if result.other_seats || result.other_votes}
				<tr>
					<td><span class="swatch" style:background={colour(null)}></span>Candidates with no party list</td>
					{#if singleVote}<td class="num">—</td>{/if}
					<td class="num">{pct(result.other_votes / (Object.values(result.votes).reduce((a, b) => a + /** @type {number} */ (b), 0) + result.other_votes))}</td>
					<td class="num">{result.other_seats}</td>
					<td class="num start" class:fix={!weighted}>{result.other_seats}</td>
					<td class="num" class:fix={!weighted}>0</td>
					<td class="num" class:fix={!weighted}>{#if weighted}{result.other_seats}{:else}<strong>{result.other_seats}</strong>{/if}</td>
					{#if weighted}
						<td class="num start fix">1</td>
						<td class="num fix"><strong>{result.other_seats}</strong></td>
					{/if}
					<td class="num start">{actual.other_seats}</td>
					<td class="num">0</td>
					<td class="num">{actual.other_seats}</td>
					<td class="num start">{change(result.other_seats - actual.other_seats)}</td>
				</tr>
			{/if}
		</tbody>
	</table>
</div>
<CancelledNote />

<style>
	/* The chart column is wider than the 304px chart so each bloc's parties fit on one line under it
	   (the longest, weighted votes' left bloc, is about 341px). */
	.result {
		display: grid; grid-template-columns: minmax(0, 348px) minmax(0, 1fr); gap: 1em 2em; align-items: start;
		margin: 1em 0;
	}
	@media (max-width: 680px) { .result { grid-template-columns: minmax(0, 1fr); } }
	.figures-table { min-width: 0; }
	/* The figures column is as wide as its table, and text under the table (children) wraps to that
	   width rather than widening it. */
	.figures { width: fit-content; max-width: 100%; }
	.figures > :global(:not(table)) { contain: inline-size; }
	/* The seats table's column groups: a heading over each, and a line where each starts. */
	.grouped th.group { text-align: center; font-weight: 600; border-bottom: 1px solid var(--border); }
	.grouped thead tr:first-child th[rowspan] { vertical-align: bottom; }
	.grouped .start { border-left: 1px solid var(--grid); }
	/* This fix's columns (votes in the House, if weighted), tinted like the Gallagher working box. */
	.grouped .fix { background: var(--surface-2); }
	.figures-table th[scope='row'] { font-weight: 400; color: var(--text-2); border-bottom-color: var(--grid); }
	.figures-table td.num { font-variant-numeric: normal; vertical-align: top; }
	.figures-table td:nth-child(2) { font-weight: 600; }
	.figures-table td .small { font-weight: 400; white-space: normal; }
	.figures-table .line { display: block; }
	/* A link with a tooltip in the style of $common/Term.svelte's, shown by CSS alone: the figures table
	   doesn't scroll, so nothing can clip it. */
	.jump { position: relative; }
	/* Grey like the other row headings, with a solid underline to show it's a link. */
	.jump a { color: inherit; text-decoration: underline; text-underline-offset: 0.2em; }
	.jump-tip {
		display: none; position: absolute; z-index: 10; left: 0; bottom: calc(100% + 6px);
		width: max-content; max-width: min(18em, calc(100vw - 16px)); padding: 0.45em 0.65em;
		border: 1px solid var(--border); border-radius: 6px; background: var(--surface-2); color: var(--text);
		font-size: 0.85rem; font-weight: 400; line-height: 1.35; text-align: left; white-space: normal;
		box-shadow: 0 2px 8px rgb(0 0 0 / 0.15); pointer-events: none;
	}
	.jump:hover .jump-tip, .jump a:focus-visible + .jump-tip { display: block; }
</style>
