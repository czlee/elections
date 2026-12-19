<script>
	import Result from '#lib/components/Result.svelte';
	import GallagherWorking from '#lib/components/GallagherWorking.svelte';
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
	<strong>How it works:</strong> Keep adding list seats until every party’s share of the House covers the electorates
	it won. This way, any overhang is balanced out by extra seats for everyone else. Germany did this
	(<i>Ausgleichsmandate</i>) from 2013 to 2021.
</p>

<div class="assumptions">
	<h2>Assumptions</h2>
	<ul>
		<li>Everyone votes as they did. (Under different rules, some tactical voting would probably change.)</li>
		<li>The same {data.electorates.length} electorates: the extra seats are all list seats.</li>
		<li>The House is the smallest one at which no party overhangs.</li>
	</ul>
</div>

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

<Result {result} placeholder="A {b.house}-seat chamber chart is to come: the usual horseshoe would be far too tall at this size." />

<GallagherWorking {result} />
