<script>
	import Result from '#lib/components/Result.svelte';
	import GallagherWorking from '#lib/components/GallagherWorking.svelte';
	import VoterWarning from '#lib/components/VoterWarning.svelte';
	import { data } from '#lib/site.js';

	const result = data.fixes.weighted.result;
</script>

<svelte:head>
	<title>Weighted MP votes: overhang fixes, {data.election}</title>
	<meta name="description" content="New Zealand’s {data.election} election with the votes of overhang parties’ MPs weighted down." />
</svelte:head>

<h1>Weighted MP votes</h1>
<div class="explainer">
	<p>
		<strong>How it works:</strong> Every MP keeps their seat, but if a party has overhang, each of its MPs casts less than a full
		vote, so that its votes in the House add up to its share of 120 seats.
	</p>
</div>

<VoterWarning />

<Result {result} weighted />

<GallagherWorking {result} weighted />
