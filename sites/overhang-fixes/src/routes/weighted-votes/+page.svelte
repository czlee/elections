<script>
	import Result from '#lib/components/Result.svelte';
	import GallagherWorking from '#lib/components/GallagherWorking.svelte';
	import { data, name, listJoin } from '#lib/site.js';

	const result = data.fixes.weighted.result;
	const weighted = Object.entries(result.seats).filter(([, s]) => /** @type {any} */ (s).weight !== undefined)
		.map(([p, s]) => ({ p, s: /** @type {any} */ (s) }));
</script>

<svelte:head>
	<title>Weighted MP votes: overhang fixes, {data.election}</title>
	<meta name="description" content="New Zealand’s {data.election} election with overhang MPs’ votes weighted down." />
</svelte:head>

<h1>Weighted MP votes</h1>
<p>
	Every MP keeps their seat, but the MPs of a party with overhang each cast less than a full vote, so that the party’s
	votes in the House match its share of 120 seats.
</p>

<div class="assumptions">
	<h2>Assumptions</h2>
	<ul>
		<li>Everyone votes as they did.</li>
		<li>
			A party with overhang has as many votes in the House as its share of 120 seats, split equally among its MPs:
			{listJoin(weighted.map(({ p, s }) => `${name(p)}’s ${s.total} MPs have ${s.weight.toFixed(2)} of a vote each`))}.
		</li>
		<li>The Gallagher indices count votes in the House, not MPs.</li>
	</ul>
</div>

<Result {result} weighted>
	<p class="small muted">
		The chart still shows every MP at full size. Drawing the overhang MPs’ seats smaller, by their vote weight, is to come.
	</p>
</Result>

<GallagherWorking {result} weighted />
