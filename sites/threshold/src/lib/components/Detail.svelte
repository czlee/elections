<script>
	// One election in full: the horseshoe, the key figures and each party's seats, against the actual result.
	import Parliament from '$common/Parliament.svelte';
	import Term from '$common/Term.svelte';
	import { colour, party } from '$common/parties.js';
	import { prose } from '$common/grammar.js';
	import { pct } from '$common/format.js';
	import { absorbedOverhang, belowThreshold, extraOverhang, totalVotes } from '#lib/rules.js';
	import { blocsOf, chart, listJoin, majorityBloc, namer } from '#lib/site.js';

	/** @type {{data: any, result: any, actual: any, settings: {tenths: number, coattailing: boolean}}} */
	let { data, result, actual, settings } = $props();

	const name = $derived(namer(data.election));
	const c = $derived(chart(result, data.election));
	const total = $derived(totalVotes(data));
	const seatsOf = (/** @type {any} */ r, /** @type {string} */ p) => r.seats[p]?.total ?? 0;
	const change = (/** @type {number} */ d) => (d > 0 ? `+${d}` : d < 0 ? `−${-d}` : '');
	/** Parties by votes: those with seats in either result, or 1% of the vote. */
	const parties = $derived(Object.keys(data.votes)
		.filter((p) => seatsOf(result, p) || seatsOf(actual, p) || data.votes[p] >= 0.01 * total)
		.sort((a, b) => data.votes[b] - data.votes[a]));
	const withShare = (/** @type {string} */ p) => `${name(p)} (${pct(data.votes[p] / total)})`;
	const below = $derived(belowThreshold(data, settings).map(([p]) => p));
	/** Who's in and out compared with the actual result, and who has only the electorates they won. */
	const lists = $derived([
		{ label: 'In', ids: parties.filter((p) => seatsOf(result, p) && !seatsOf(actual, p)) },
		{ label: 'Out', ids: parties.filter((p) => !seatsOf(result, p) && seatsOf(actual, p)) },
		{ label: 'Electorates only, no coat-tailing', ids: parties.filter((p) => below.includes(p)) }
	].filter((l) => l.ids.length));
	const absorbed = $derived(absorbedOverhang(data, settings).map((x) => ({ ...x, record: party(x.party, undefined, data.election) })));
	/** Seats that other parties would have lost to those, but keep as overhang. */
	const kept = $derived(absorbed.length ? extraOverhang(data, settings) : []);
	/** The blocs with seats in either result, so that both columns list the same ones. Others go last, muted, in brackets. */
	const shown = $derived([...blocsOf(result), ...blocsOf(actual)]);
	const blocs = $derived(['left', 'unaligned', 'right'].filter((b) => shown.includes(b)));
	const others = $derived(shown.includes('other'));
	const blocTip = (/** @type {string} */ b) => (data.blocs[b] ? listJoin(data.blocs[b].map(name)) : 'Every other party');
	const majorityText = (/** @type {any} */ r) => ({ left: 'Left bloc', right: 'Right bloc' })[/** @type {'left'} */ (majorityBloc(r))] ?? 'Neither bloc';
	/** The parties in overhang, most overhang seats first, with how many. */
	const overhangers = (/** @type {any} */ r) =>
		/** @type {[string, number][]} */ (Object.entries(r.overhang_by_party)).sort((a, b) => b[1] - a[1]);
</script>

{#if lists.length}
	<table class="lists">
		<tbody>
			{#each lists as l (l.label)}
				<tr>
					<th scope="row">{l.label}</th>
					<td>{#each l.ids as p (p)}<span class="party"><span class="swatch" style:background={colour(p)}></span>{withShare(p)}</span>{' '}{/each}</td>
				</tr>
			{/each}
		</tbody>
	</table>
{:else}
	<p class="muted">No change from the {data.election} result.</p>
{/if}
{#each absorbed as { party: p, record, seats, overhang } (p)}
	<p>
		{prose(record, true)} had {overhang} overhang seat{overhang === 1 ? '' : 's'}, so they get
		{seats === 1 ? 'their 1 seat' : `all their ${seats} seats`} either way. Without coat-tailing,
		{seats === 1 ? 'this seat comes' : `these ${seats} come`} out of the 120 before the rest are allocated, reducing the number
		of seats for other parties by {overhang}.
		{#each kept as { party: q, extra } (q)}
			But {extra} of those {overhang} {extra === 1 ? `becomes a ${name(q)} overhang seat` : `become ${name(q)} overhang seats`}
			instead, so other parties lose only {overhang - extra}.
		{/each}
	</p>
{/each}

<div class="detail">
	<Parliament seats={c.seats} names={c.names} compare={actual.seats} highlightLabel="gained compared with the {data.election} result"
		majority={result.majority} overhang={result.overhang} blocs={data.blocs} />
	<div class="tables">
		<div class="table-wrap">
			<table class="seats">
				<thead>
					<tr><th>Party</th><th class="num">Party vote</th><th class="num">Electorates</th><th class="num">Under these rules</th><th class="num">{data.election} result</th><th class="num">Change</th></tr>
				</thead>
				<tbody>
					{#each parties as p (p)}
						<tr class:none={!seatsOf(result, p)}>
							<td><span class="swatch" style:background={colour(p)}></span>{name(p)}</td>
							<td class="num">{pct(data.votes[p] / total)}</td>
							<td class="num">{data.won[p] ?? 0}</td>
							<td class="num"><strong>{seatsOf(result, p)}</strong></td>
							<td class="num">{seatsOf(actual, p)}</td>
							<td class="num">{change(seatsOf(result, p) - seatsOf(actual, p))}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
		<div class="table-wrap">
			<table class="seats">
				<thead><tr><th></th><th class="num">Under these rules</th><th class="num">{data.election} result</th></tr></thead>
				<tbody>
					<tr><td>House</td>{#each [result, actual] as r, i (i)}<td class="num">{r.house} seats</td>{/each}</tr>
					<tr>
						<td><Term tip="Electorates a party won beyond its share of the House from the party vote">Overhang</Term></td>
						{#each [result, actual] as r, i (i)}
							<td class="num">{r.overhang}{#each overhangers(r) as [p, n] (p)}<span class="small muted line"><span class="swatch" style:background={colour(p)}></span>{name(p)} {n}</span>{/each}</td>
						{/each}
					</tr>
					<tr>
						<td>Blocs<br /><span class="small muted">{#each blocs as b, i (b)}{i ? ' | ' : ''}<Term tip={blocTip(b)}>{b}</Term>{/each}{#if others}{' '}(<Term tip={blocTip('other')}>other</Term>){/if}</span></td>
						{#each [result, actual] as r, i (i)}<td class="num">{blocs.map((b) => r.blocs[b].seats).join(' | ')}{#if r.blocs.other.seats}{' '}<span class="muted">({r.blocs.other.seats})</span>{/if}</td>{/each}
					</tr>
					<tr>
						<td>Majority on its own</td>
						{#each [result, actual] as r, i (i)}<td class="num">{majorityText(r)}<br /><span class="small muted">needs {r.majority}</span></td>{/each}
					</tr>
				</tbody>
			</table>
		</div>
	</div>
</div>

<style>
	.lists { width: 100%; margin: 0.6em 0; }
	/* As narrow as the longest heading, up to a third of the table. */
	.lists th { width: 1%; min-width: min(16em, 33vw); }
	.lists .party { display: inline-block; margin-right: 1em; }
	.detail { display: grid; grid-template-columns: minmax(0, 330px) minmax(0, 1fr); gap: 1em 2em; align-items: start; margin: 1em 0; }
	@media (max-width: 760px) { .detail { grid-template-columns: minmax(0, 1fr); } }
	.table-wrap + .table-wrap { margin-top: 1.8em; }
	/* Let the longer headings wrap where there's no room, rather than scroll the table. */
	thead th.num { white-space: normal; }
	.line { display: block; }
	tr.none td { color: var(--text-3); }
</style>
