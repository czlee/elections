<script>
	// A fix's result: the horseshoe, the key figures (compared with the actual result) and the
	// seats table.
	import Parliament from '$common/Parliament.svelte';
	import Term from '$common/Term.svelte';
	import { colour } from '$common/parties.js';
	import { pct } from '$common/format.js';
	import { chart, name, partiesOf, data } from '#lib/site.js';

	/**
	 * @type {{
	 *   result: any,
	 *   weighted?: boolean,
	 *   singleVote?: boolean,
	 *   placeholder?: string,
	 *   children?: import('svelte').Snippet
	 * }}
	 * weighted: show MPs' vote weights. singleVote: show the actual party vote next to the vote here.
	 * placeholder: show this text instead of the horseshoe. children: under the key figures.
	 */
	let { result, weighted = false, singleVote = false, placeholder = '', children } = $props();

	const actual = data.fixes.actual.result;
	const c = $derived(chart(result));
	const parties = $derived(partiesOf(result, actual));
	const share = (/** @type {any} */ r, /** @type {string} */ p) =>
		(r.votes[p] ?? 0) / (Object.values(r.votes).reduce((a, b) => a + /** @type {number} */ (b), 0) + r.other_votes);
	const seatsOf = (/** @type {any} */ r, /** @type {string} */ p) => r.seats[p]?.total ?? 0;
	/** Seats as Gallagher sees them: votes in the House if weighted. */
	const effective = (/** @type {string} */ p) => seatsOf(result, p) * (result.seats[p]?.weight ?? 1);
	const fmtSeats = (/** @type {number} */ n) => (Number.isInteger(n) ? String(n) : n.toFixed(2));
	const change = (/** @type {number} */ d) => (d > 0 ? `+${fmtSeats(d)}` : d < 0 ? `−${fmtSeats(-d)}` : '');

	const blocLine = $derived.by(() => {
		const b = result.blocs, m = result.majority;
		const unit = weighted ? 'votes' : 'seats';
		for (const k of ['left', 'right']) {
			if (b[k].seats >= m) return `The ${k} bloc has a majority on its own (${fmtSeats(b[k].seats)} of ${fmtSeats(result.votes_in_house)} ${unit}).`;
		}
		const big = b.left.seats >= b.right.seats ? 'left' : 'right';
		return `No bloc has a majority on its own: the ${big} bloc is ${fmtSeats(m - b[big].seats)} short.`;
	});
	const overhangText = $derived(
		Object.entries(result.overhang_by_party).map(([p, n]) => `${name(p)} +${n}`).join(', ')
	);
</script>

<div class="result">
	<div class="chamber">
		{#if placeholder}
			<div class="placeholder small muted">{placeholder}</div>
		{:else}
			<Parliament seats={c.seats} names={c.names} majority={result.majority} overhang={result.overhang} />
		{/if}
	</div>
	<div class="figures">
		<dl>
			<dt>House</dt>
			<dd>
				{#if weighted}
					<strong>{result.house} MPs</strong>, with <strong>{fmtSeats(result.votes_in_house)} votes</strong> between them
				{:else}
					<strong>{result.house} seats</strong>{#if result.house !== actual.house}<span class="muted"> (actually {actual.house})</span>{/if}
				{/if}
			</dd>
			<dt><Term tip="Electorates a party won beyond its share of the House from the party vote">Overhang</Term></dt>
			<dd>
				<strong>{result.overhang}</strong>{#if result.overhang}<span class="muted"> ({overhangText})</span>{/if}
				{#if result.extra > result.overhang && !weighted}
					<br /><span class="muted">{result.extra} seats more than 120 in all</span>
				{/if}
			</dd>
			<dt>Majority</dt>
			<dd><strong>{result.majority}</strong> {weighted ? 'votes' : 'seats'}<br /><span class="muted">{blocLine}</span></dd>
			<dt><Term tip="How far seat shares are from vote shares, party by party: 0 is exactly proportional. Working below.">Gallagher index</Term></dt>
			<dd><strong>{result.gallagher.toFixed(2)}</strong><span class="muted"> (actually {actual.gallagher.toFixed(2)})</span></dd>
			<dt><Term tip="The Gallagher index with each bloc (left, right, unaligned and other) taken as one party">Bloc Gallagher</Term></dt>
			<dd><strong>{result.bloc_gallagher.toFixed(2)}</strong><span class="muted"> (actually {actual.bloc_gallagher.toFixed(2)})</span></dd>
		</dl>
		{@render children?.()}
	</div>
</div>

<div class="table-wrap">
	<table class="seats">
		<thead>
			<tr>
				<th>Party</th>
				{#if singleVote}<th class="num">Party vote</th><th class="num">Single vote</th>{:else}<th class="num">Party vote</th>{/if}
				<th class="num">Electorate</th>
				<th class="num">List</th>
				<th class="num">{weighted ? 'MPs' : 'Seats'}</th>
				{#if weighted}<th class="num">Vote weight</th><th class="num">Votes in House</th>{/if}
				<th class="num">Actual seats</th>
				<th class="num">Change</th>
			</tr>
		</thead>
		<tbody>
			{#each parties as p (p)}
				{@const s = result.seats[p]}
				<tr>
					<td><span class="swatch" style:background={colour(p)}></span>{name(p)}</td>
					{#if singleVote}<td class="num">{pct(share(actual, p))}</td>{/if}
					<td class="num">{pct(share(result, p))}</td>
					<td class="num">{s?.electorate ?? 0}</td>
					<td class="num">{s?.list ?? 0}</td>
					<td class="num"><strong>{s?.total ?? 0}</strong></td>
					{#if weighted}<td class="num">{s?.weight !== undefined ? s.weight.toFixed(3) : 1}</td><td class="num">{fmtSeats(effective(p))}</td>{/if}
					<td class="num">{seatsOf(actual, p)}</td>
					<td class="num">{change((weighted ? effective(p) : seatsOf(result, p)) - seatsOf(actual, p))}</td>
				</tr>
			{/each}
			{#if result.other_seats || result.other_votes}
				<tr>
					<td><span class="swatch" style:background={colour(null)}></span>Candidates with no party list</td>
					{#if singleVote}<td class="num">—</td>{/if}
					<td class="num">{pct(result.other_votes / (Object.values(result.votes).reduce((a, b) => a + /** @type {number} */ (b), 0) + result.other_votes))}</td>
					<td class="num">{result.other_seats}</td>
					<td class="num">0</td>
					<td class="num"><strong>{result.other_seats}</strong></td>
					{#if weighted}<td class="num">1</td><td class="num">{result.other_seats}</td>{/if}
					<td class="num">{actual.other_seats}</td>
					<td class="num">{change(result.other_seats - actual.other_seats)}</td>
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
	.placeholder {
		border: 1px dashed var(--border); border-radius: 6px; padding: 2em 1em; text-align: center;
		background: var(--surface-2);
	}
	dl { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: 0.45em 1em; margin: 0; }
	dt { color: var(--text-2); }
	dd { margin: 0; }
</style>
