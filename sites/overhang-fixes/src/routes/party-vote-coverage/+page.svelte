<script>
	import Result from '#lib/components/Result.svelte';
	import GallagherWorking from '#lib/components/GallagherWorking.svelte';
	import VoterWarning from '#lib/components/VoterWarning.svelte';
	import { colour } from '$common/parties.js';
	import { pct, candidateName } from '$common/format.js';
	import { data, name } from '#lib/site.js';

	const c = data.fixes.coverage;
	const result = c.result;
	/** Electorates each party won: its electorate MPs, and the electorates left without one. */
	const won = Object.fromEntries(Object.entries(result.seats).map(([p, s]) => [p, /** @type {any} */ (s).electorate]));
	for (const u of c.unrepresented) won[u.party] = (won[u.party] ?? 0) + 1;
</script>

<svelte:head>
	<title>Party vote coverage: overhang fixes, {data.election}</title>
	<meta name="description" content="New Zealand’s {data.election} election with party vote coverage (Zweitstimmendeckung)." />
</svelte:head>

<h1>Party vote coverage</h1>
<div class="explainer">
	<p>
		<strong>How it works:</strong> A party gets its share of the 120 seats from the party vote, and no more. If it wins more electorates than that, the
		ones it won with the smallest share of the vote aren’t filled. Germany adopted this
		(<i>Zweitstimmendeckung</i>) in 2023.
	</p>
</div>

<VoterWarning />

<Result {result} {won} />

<h2>Electorates with no MP</h2>
<p class="small muted">
	An alternative to leaving seats unfilled is to fill them with the runner-up instead, or the highest-placed candidate
	with enough party vote coverage. This would change the MPs within a party, but not <em>how many</em> MPs each party
	has.
</p>
<div class="table-wrap">
	<table class="no-mp">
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

<GallagherWorking {result} />

<style>
	/* Space between the share column and the runner-up column. */
	.no-mp th:nth-child(3), .no-mp td:nth-child(3) { padding-right: 50px; }
</style>
