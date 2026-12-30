<script>
	import Result from '#lib/components/Result.svelte';
	import GallagherWorking from '#lib/components/GallagherWorking.svelte';
	import VoterWarning from '#lib/components/VoterWarning.svelte';
	import ProsCons from '#lib/components/ProsCons.svelte';
	import { electionData } from '#lib/election.js';

	const data = electionData();
	const result = data.fixes.weighted.result;
</script>

<h1>Weighted MP votes</h1>
<div class="explainer">
	<p>
		<strong>How it works:</strong> Every MP keeps their seat, but if a party has overhang, each of its MPs casts less than a full
		vote, so that its votes in the House add up to its share of 120 seats.
	</p>
</div>

<VoterWarning />

<ProsCons method="weighted MP votes">
	<p>
		This allows winning candidates to take their seats <em>and</em> proportionality to be restored, by breaking a
		different long-held parliamentary convention: that each MP has one vote. Instead, if a party is in overhang, its
		votes in Parliament are scaled down to its party vote entitlement by reducing the voting weight of each of its MPs.
	</p>
	<p>
		Nearly all votes in Parliament are strictly along party lines, so this apparent complexity would have nearly no
		impact in Parliament. (Procedurally, votes are taken in Parliament by having party whips stand and announce which way
		their party’s votes are going, so for example {data.election === '2023' ? 'Te Pāti Māori’s' : 'National’s'} whip would still just say
		“{result.entitlement[data.election === '2023' ? 'te-pati-maori' : 'national']} votes in favour”.) The tricky situations are conscience votes (where MPs vote as
		individuals), and if an MP leaves their party but stays in Parliament.
	</p>
	{#if data.election === '2023'}
	<p>
		Note: If we actually ran weighted MP votes, Te Pāti Māori MPs might have more than
		⅔ of a vote each. Te Pāti Māori would probably campaign more vigorously for the party vote,
		knowing that they need it to gain votes in Parliament. If all voters who cast electorate votes for Te Pāti Māori
		candidates also gave their party vote to Te Pāti Māori, that would entitle Te Pāti Māori to five votes.
	</p>
	{:else}
	<p>
		Note: If we actually ran weighted MP votes, it’s not likely that Te Pāti Māori MPs would have
		⅕ of a vote each. Te Pāti Māori would campaign more vigorously for the party vote,
		knowing that they need it to gain votes in Parliament. If all voters who cast electorate votes for Te Pāti Māori
		candidates also gave their party vote to Te Pāti Māori, that would entitle Te Pāti Māori to four votes. I suspect that
		Te Pāti Māori voters in the general electorates could round out the fifth.
	</p>
	{/if}
	{#snippet pros()}
		<li>Restores proportionality by voting weight</li>
		<li>All winning candidates still go to Parliament</li>
	{/snippet}
	{#snippet cons()}
		<li>Complicates counting votes in Parliament in some circumstances</li>
		<li>Upends a core tenet of Parliament, that every MP has one vote</li>
	{/snippet}
	{#snippet after()}
		<p class="muted"><strong>Similar alternative:</strong></p>
		<ul class="muted">
			<li>
				Instead of “weighting” votes, designate some MPs as non-voting (choosing by either list ranking or electorate vote
				share), able to participate in parliamentary processes but not vote
			</li>
		</ul>
	{/snippet}
</ProsCons>

<Result {result} weighted />

<GallagherWorking {result} weighted />
