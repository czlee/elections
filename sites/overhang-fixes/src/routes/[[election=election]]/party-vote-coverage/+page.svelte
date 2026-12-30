<script>
	import Result from '#lib/components/Result.svelte';
	import GallagherWorking from '#lib/components/GallagherWorking.svelte';
	import VoterWarning from '#lib/components/VoterWarning.svelte';
	import ProsCons from '#lib/components/ProsCons.svelte';
	import { colour } from '$common/parties.js';
	import { pct, candidateName } from '$common/format.js';
	import { namer } from '#lib/site.js';
	import { electionData } from '#lib/election.js';

	const data = electionData();
	const name = namer(data.election);
	const c = data.fixes.coverage;
	const result = c.result;
	/** Electorates each party won: its electorate MPs, and the electorates left without one. */
	const won = Object.fromEntries(Object.entries(result.seats).map(([p, s]) => [p, /** @type {any} */ (s).electorate]));
	for (const u of c.unrepresented) won[u.party] = (won[u.party] ?? 0) + 1;
</script>

<h1>Party vote coverage</h1>
<div class="explainer">
	<p>
		<strong>How it works:</strong> A party gets its share of the 120 seats from the party vote, and no more. If it wins more electorates than that, the
		ones it won with the smallest share of the vote aren’t filled. Germany adopted this
		(<i>Zweitstimmendeckung</i>) in 2023.
	</p>
</div>

<VoterWarning />

<ProsCons method="party vote coverage">
	<p>
		This resolves the conflict between proportionality and winning candidates in favour of proportionality: a winning
		candidate only takes their seat if their party’s seat entitlement from the party vote would “cover” it.
	</p>
	<p>
		The winning candidates in the overhang party who don’t take their seats are the ones who won their electorates with
		the smallest share of the electorate vote.
	</p>
	<p>
		Germany adopted this (<i>Zweitstimmendeckung</i>) in 2023. In their 2025 election, 23 electorate winners missed out
		on a seat for want of party vote coverage. Some in Germany have proposed taking the runner-up or allowing voters to
		cast a backup electorate vote. As far as I can tell, this is still unresolved in Germany.
	</p>
	{#if data.election === '2023'}
	<p>
		Note: If we actually ran party vote coverage, it might not leave two Māori electorates unrepresented. Te Pāti
		Māori would probably campaign more vigorously for the party vote, knowing that they need it to gain more seats. If all voters who cast electorate votes for Te Pāti Māori candidates also gave their party vote to Te
		Pāti Māori, that would entitle Te Pāti Māori to five seats from the party vote.
	</p>
	{:else}
	<p>
		Note: If we actually ran party vote coverage, it’s not likely that four Māori electorates would actually go
		unrepresented. Te Pāti Māori would campaign more vigorously for the party vote, knowing that they need it to gain
		more seats. If all voters who cast electorate votes for Te Pāti Māori candidates also gave their party vote to Te
		Pāti Māori, that would entitle Te Pāti Māori to four seats from the party vote. I suspect that Te Pāti Māori voters
		in the general electorates could round out the five.
	</p>
	{/if}
	{#snippet pros()}
		<li>Restores proportionality</li>
		<li>Clearly incentivises campaigning for the party vote</li>
	{/snippet}
	{#snippet cons()}
		<li>Some electorates won’t have a local MP, even if the overhang wasn’t deliberate</li>
	{/snippet}
	{#snippet after()}
		<p class="muted"><strong>Similar alternatives:</strong></p>
		<ul class="muted">
			<li>Choose the MPs within the overhang party by list ranking (rather than electorate vote share)</li>
			<li>
				Make the “uncovered” winners non-voting MPs instead, able to participate in parliamentary processes but not vote
			</li>
		</ul>
	{/snippet}
</ProsCons>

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
