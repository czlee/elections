<script>
	import Result from '#lib/components/Result.svelte';
	import GallagherWorking from '#lib/components/GallagherWorking.svelte';
	import { colour } from '$common/parties.js';
	import { pct, candidateName } from '$common/format.js';
	import { data, name } from '#lib/site.js';

	const c = data.fixes.coverage;
	const result = c.result;
	const byParty = Object.groupBy(c.unrepresented, (/** @type {any} */ u) => u.party);
</script>

<svelte:head>
	<title>Party vote coverage: overhang fixes, {data.election}</title>
	<meta name="description" content="New Zealand’s {data.election} election with party vote coverage (Zweitstimmendeckung)." />
</svelte:head>

<h1>Party vote coverage</h1>
<p>
	A party gets its share of the 120 seats from the party vote, and no more. If it wins more electorates than that, the
	ones it won with the smallest share of the vote aren’t filled. Germany adopted this
	(<i>Zweitstimmendeckung</i>) in 2023.
</p>

<div class="assumptions">
	<h2>Assumptions</h2>
	<ul>
		<li>Everyone votes as they did.</li>
		<li>
			A party that wins more electorates than its share loses the ones whose winning candidate had the smallest share
			of the electorate vote (Germany’s rule).
		</li>
		<li>Those electorates have no MP.</li>
	</ul>
</div>

<Result {result} />

<h2>Electorates with no MP</h2>
<p>
	{c.unrepresented.length} electorates would have no MP:
	{#each Object.entries(byParty) as [p, us], i (p)}{i ? ' and ' : ''}{us?.length} won by {name(p)}{/each}.
</p>
<div class="table-wrap">
	<table>
		<thead>
			<tr>
				<th>Electorate</th>
				<th>Won by</th>
				<th class="num">Share of electorate vote</th>
				<th>If a runner-up took the seat</th>
			</tr>
		</thead>
		<tbody>
			{#each c.unrepresented as u (u.id)}
				<tr>
					<td>{u.name}</td>
					<td><span class="swatch" style:background={colour(u.party)}></span>{candidateName(u.candidate)} ({name(u.party)})</td>
					<td class="num">{pct(u.share, 1)}</td>
					<td>
						{#if u.replacement}
							<span class="swatch" style:background={colour(u.replacement.party)}></span>{candidateName(u.replacement.candidate)} ({name(u.replacement.party)}){#if u.replacement.place > 2}<span class="muted">, came {u.replacement.place}</span>{/if}
						{:else}
							<span class="muted">No one: stays empty</span>
						{/if}
					</td>
				</tr>
			{/each}
		</tbody>
	</table>
</div>
<p class="small muted">
	A variation fills these seats instead: each goes to the highest-placed other candidate whose party can take it in place
	of one of its list seats. That changes who the MPs are, but not how many seats each party has.
</p>

<GallagherWorking {result} />
