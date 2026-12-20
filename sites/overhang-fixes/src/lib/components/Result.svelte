<script>
	// A fix's result: the horseshoe, the key figures (compared with the actual result) and the
	// seats table.
	import Parliament from '$common/Parliament.svelte';
	import WeightedParliament from '#lib/components/WeightedParliament.svelte';
	import Term from '$common/Term.svelte';
	import { colour } from '$common/parties.js';
	import { pct } from '$common/format.js';
	import { chart, name, partiesOf, data, listJoin } from '#lib/site.js';
	import { WORKING_ID, openWorking } from '#lib/components/GallagherWorking.svelte';

	/**
	 * @type {{
	 *   result: any,
	 *   weighted?: boolean,
	 *   singleVote?: boolean,
	 *   balancing?: boolean,
	 *   children?: import('svelte').Snippet
	 * }}
	 * weighted: show MPs' vote weights. singleVote: show the actual party vote next to the vote here.
	 * balancing: the result has balancing seats (seats above 120 that aren't overhang), shown under
	 * the overhang. children: under the key figures.
	 */
	let { result, weighted = false, singleVote = false, balancing = false, children } = $props();

	const actual = data.fixes.actual.result;
	const c = $derived(chart(result));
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
	const BLOCS = ['left', 'unaligned', 'right'];
	const blocNames = Object.fromEntries(BLOCS.map((b) => [b, listJoin(data.blocs[b].map(name))]));
</script>

<div class="result">
	<div class="chamber">
		{#if weighted}
			<WeightedParliament seats={c.seats} names={c.names} majority={result.majority}
				mark={result.overhang_by_party} highlightLabel="overhang" {weights} />
		{:else}
			<Parliament seats={c.seats} names={c.names} majority={result.majority} overhang={result.overhang}
				mark={result.overhang_by_party} highlightLabel="overhang" />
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
								<span class="small muted line">{r.overhang} overhang MPs, weighted down</span>
							{:else}
								{r.overhang}
							{/if}
							{#each overhangers(r) as [p, n] (p)}
								<span class="small muted line"><span class="swatch" style:background={colour(p)}></span>{name(p)} +{n}</span>
							{/each}
							{#if balancing && i === 0}
								<span class="small muted line">{r.extra - r.overhang} balancing seats</span>
							{/if}
						</td>
					{/each}
				</tr>
				<tr>
					<th scope="row">Majority</th>
					{#each columns as { r, weighted: w }, i (i)}<td class="num">{r.majority} {w ? 'votes' : 'seats'}</td>{/each}
				</tr>
				<tr>
					<th scope="row"><Term tip="Left bloc: {blocNames.left}. Unaligned: {blocNames.unaligned}. Right bloc: {blocNames.right}.">Blocs</Term><br /><span class="small muted">left | unaligned | right</span></th>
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
					<th scope="row"><Term tip="The Gallagher index with each bloc (left, right, unaligned and other) taken as one party">Bloc Gallagher</Term></th>
					{#each columns as { r }, i (i)}<td class="num">{r.bloc_gallagher.toFixed(2)}</td>{/each}
				</tr>
			</tbody>
		</table>
		{@render children?.()}
	</div>
</div>

<div class="table-wrap">
	<table class="seats">
		<thead>
			<tr>
				<th>Party</th>
				{#if singleVote}<th class="num">Party vote</th><th class="num">Single vote</th>{:else}<th class="num">Party vote</th>{/if}
				{#if weighted}
					<th class="num">Votes in House</th>
				{:else}
					<th class="num">Electorate</th>
					<th class="num">List</th>
					<th class="num">Seats</th>
				{/if}
				<th class="num">Actual seats</th>
				<th class="num">Change</th>
				{#if weighted}
					<th class="num">MPs</th>
					<th class="num">Electorate</th>
					<th class="num">List</th>
					<th class="num">Vote weight</th>
				{/if}
			</tr>
		</thead>
		<tbody>
			{#each parties as p (p)}
				{@const s = result.seats[p]}
				<tr>
					<td><span class="swatch" style:background={colour(p)}></span>{name(p)}</td>
					{#if singleVote}<td class="num">{pct(share(actual, p))}</td>{/if}
					<td class="num">{pct(share(result, p))}</td>
					{#if weighted}
						<td class="num"><strong>{fmtSeats(effective(p))}</strong></td>
					{:else}
						<td class="num">{s?.electorate ?? 0}</td>
						<td class="num">{s?.list ?? 0}</td>
						<td class="num"><strong>{s?.total ?? 0}</strong></td>
					{/if}
					<td class="num">{seatsOf(actual, p)}</td>
					<td class="num">{change((weighted ? effective(p) : seatsOf(result, p)) - seatsOf(actual, p))}</td>
					{#if weighted}
						<td class="num">{s?.total ?? 0}</td>
						<td class="num">{s?.electorate ?? 0}</td>
						<td class="num">{s?.list ?? 0}</td>
						<td class="num">{s?.weight !== undefined ? s.weight.toFixed(3) : 1}</td>
					{/if}
				</tr>
			{/each}
			{#if result.other_seats || result.other_votes}
				<tr>
					<td><span class="swatch" style:background={colour(null)}></span>Candidates with no party list</td>
					{#if singleVote}<td class="num">—</td>{/if}
					<td class="num">{pct(result.other_votes / (Object.values(result.votes).reduce((a, b) => a + /** @type {number} */ (b), 0) + result.other_votes))}</td>
					{#if weighted}
						<td class="num"><strong>{result.other_seats}</strong></td>
					{:else}
						<td class="num">{result.other_seats}</td>
						<td class="num">0</td>
						<td class="num"><strong>{result.other_seats}</strong></td>
					{/if}
					<td class="num">{actual.other_seats}</td>
					<td class="num">{change(result.other_seats - actual.other_seats)}</td>
					{#if weighted}
						<td class="num">{result.other_seats}</td>
						<td class="num">{result.other_seats}</td>
						<td class="num">0</td>
						<td class="num">1</td>
					{/if}
				</tr>
			{/if}
		</tbody>
	</table>
</div>

<style>
	.result {
		display: grid; grid-template-columns: minmax(0, 304px) minmax(0, 1fr); gap: 1em 2em; align-items: start;
		margin: 1em 0;
	}
	@media (max-width: 680px) { .result { grid-template-columns: minmax(0, 1fr); } }
	.figures-table { min-width: 0; }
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
