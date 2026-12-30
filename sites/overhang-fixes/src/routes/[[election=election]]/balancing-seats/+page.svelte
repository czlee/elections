<script>
	import Result from '#lib/components/Result.svelte';
	import GallagherWorking from '#lib/components/GallagherWorking.svelte';
	import VoterWarning from '#lib/components/VoterWarning.svelte';
	import ProsCons from '#lib/components/ProsCons.svelte';
	import { pct } from '$common/format.js';
	import { namer } from '#lib/site.js';
	import { electionData } from '#lib/election.js';

	const data = electionData();
	const name = namer(data.election);
	const b = data.fixes.balancing;
	const result = b.result;
	const actual = data.fixes.actual.result;
	const totalVotes = Object.values(actual.votes).reduce((a, x) => a + /** @type {number} */ (x), 0);
	const last = b.breakdown.at(-1);
</script>

<h1>Balancing seats</h1>
<div class="explainer">
	<p>
		<strong>How it works:</strong> Keep adding list seats until every party’s share of the House covers the electorates
		it won. This way, any overhang is balanced out by extra seats for everyone else. Germany did this (<i>Ausgleichsmandate</i>) from 2013 to 2021.
	</p>
</div>

<VoterWarning />

<ProsCons method="balancing seats">
	<p>
		To allow all overhang MPs to keep their seats without disturbing proportionality, this method compensates other
		parties by giving them extra seats too. Because all parties are given extra seats, this can blow out the size of
		Parliament.
	</p>
	<p>
		Germany did this (<i>Ausgleichsmandate</i>) from 2013 to 2021. To prevent <i>Ausgleichsmandate</i> from adding too
		many more MPs, in 2020 they added a sort of “release valve”, permitting up to three overhang seats before this
		measure kicks in. Even so, the Bundestag elected in 2021 had 736 MPs, an extra 138 over the nominal 598.
	</p>
	{#if data.election === '2023'}
	<p>
		Note: If we actually ran balancing seats, it might not result in a {b.house}-seat Parliament. With overhangs no longer
		adding to a party’s influence, Te Pāti Māori would have more reason to campaign for the party vote, which could mean
		fewer balancing seats.
	</p>
	{:else}
	<p>
		Note: If we actually ran balancing seats, it’s not likely that this would result in a {b.house}-seat Parliament. Te
		Pāti Māori wouldn’t gain an advantage with their strategy, so would campaign “normally” instead and probably end up
		with a higher party vote. That said, there could still well be a “natural” overhang, which would trigger balancing
		seats, just not as many as {b.house - 120}.
	</p>
	{/if}
	{#snippet pros()}
		<li>All overhang MPs keep their seats</li>
		<li>Restores proportionality</li>
	{/snippet}
	{#snippet cons()}
		<li>Can result in very large Parliaments</li>
		<li>
			The more well-executed a deliberate overhang strategy, the more seats we have to add. A perfectly executed strategy
			(zero party vote) would require infinitely many balancing seats.
		</li>
	{/snippet}
</ProsCons>

<p>
	This makes for a House of <strong>{b.house} seats</strong>, {b.house - 120} more than 120.
	{#each b.breakdown as r (r.party)}
		{' '}{#if r === last}
			{name(r.party)}’s {actual.seats[r.party].electorate} electorates, on {pct(actual.votes[r.party] / totalVotes)} of the party vote, take it to {r.house}.
		{:else}
			Balancing only {name(r.party)}’s overhang would require {r.house} seats.
		{/if}
	{/each}
</p>

<Result {result} balancing />

<GallagherWorking {result} />
