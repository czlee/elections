<script>
	import Result from '#lib/components/Result.svelte';
	import GallagherWorking from '#lib/components/GallagherWorking.svelte';
	import VoterWarning from '#lib/components/VoterWarning.svelte';
	import { pct } from '$common/format.js';
	import { data, name } from '#lib/site.js';

	const b = data.fixes.balancing;
	const result = b.result;
	const actual = data.fixes.actual.result;
	const totalVotes = Object.values(actual.votes).reduce((a, x) => a + /** @type {number} */ (x), 0);
	const last = b.breakdown.at(-1);
</script>

<svelte:head>
	<title>Balancing seats: overhang fixes, {data.election}</title>
	<meta name="description" content="New Zealand’s {data.election} election with balancing seats (Ausgleichsmandate)." />
</svelte:head>

<h1>Balancing seats</h1>
<p>
	<strong>How it works:</strong> Keep adding list seats, one at a time, until every party’s share of the House covers
	the electorates it won. The {data.electorates.length} electorates stay the same. This way, any overhang is balanced out
	by extra seats for everyone else. Germany did this (<i>Ausgleichsmandate</i>) from 2013 to 2021.
</p>

<VoterWarning />

<p>
	That takes a House of <strong>{b.house} seats</strong>, {b.house - 120} more than 120.
	{#each b.breakdown as r (r.party)}
		{' '}{#if r === last && b.breakdown.length > 1}
			{name(r.party)}’s {actual.seats[r.party].electorate} electorates, on {pct(actual.votes[r.party] / totalVotes)} of the party vote, take it to {r.house}.
		{:else}
			Balancing only {name(r.party)}’s overhang would require {r.house} seats.
		{/if}
	{/each}
</p>

<Result {result} balancing />

<GallagherWorking {result} />
