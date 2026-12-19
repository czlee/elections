<script>
	import Term from '$common/Term.svelte';
	import { pct } from '$common/format.js';
	import { resolve } from '$app/paths';
	import { data, name, listJoin, PRESET_TEXT } from '#lib/site.js';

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
		...Object.entries(f.enlarge.presets).map(([n, x]) => ({ label: 'Bigger House', sub: `${n} seats`, path: '/bigger-house/', r: /** @type {any} */ (x).result })),
		{ label: 'Balancing seats', path: '/balancing-seats/', r: f.balancing.result },
		{ label: 'Party vote coverage', path: '/party-vote-coverage/', r: f.coverage.result },
		{ label: 'Weighted MP votes', path: '/weighted-votes/', r: f.weighted.result, weighted: true },
		...Object.entries(f.single_vote.presets).map(([k, x]) => ({
			label: `Single vote ${k}`, sub: PRESET_TEXT[/** @type {'A'} */ (k)].short, path: `/single-vote/#${k}`,
			r: /** @type {any} */ (x).result, warn: k === 'A'
		}))
	];
	const fmt = (/** @type {number} */ n) => (Number.isInteger(n) ? String(n) : n.toFixed(2));
	const majorityHolder = (/** @type {any} */ r) =>
		r.blocs.left.seats >= r.majority ? 'Left' : r.blocs.right.seats >= r.majority ? 'Right' : 'None';
</script>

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
	There are several ways to fix this. Each page shows what the {data.election} Parliament would have looked like under
	one of them, from the final results. Unless a fix says otherwise, everyone votes as they did.
</p>

<h2>All the fixes</h2>
<div class="table-wrap">
	<table class="seats compare">
		<thead>
			<tr>
				<th>Fix</th>
				<th class="num">House</th>
				<th class="num">Overhang</th>
				<th class="num">Left</th>
				<th class="num">Right</th>
				<th class="num"><Term tip="Opportunity, which didn’t say which side it would support">Unaligned</Term></th>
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
					<td class="num">{fmt(row.r.blocs.left.seats)}</td>
					<td class="num">{fmt(row.r.blocs.right.seats)}</td>
					<td class="num">{fmt(row.r.blocs.unaligned.seats)}</td>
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

<style>
	.compare td:first-child { min-width: 13em; }
	tr.actual td { background: var(--surface-2); }
	.warn-mark { color: var(--warn-border); margin-left: 0.3em; }
</style>
