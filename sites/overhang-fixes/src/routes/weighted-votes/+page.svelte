<script>
	import Result from '#lib/components/Result.svelte';
	import GallagherWorking from '#lib/components/GallagherWorking.svelte';
	import VoterWarning from '#lib/components/VoterWarning.svelte';
	import { data } from '#lib/site.js';

	const result = data.fixes.weighted.result;
</script>

<svelte:head>
	<title>Weighted MP votes: overhang fixes, {data.election}</title>
	<meta name="description" content="New Zealand’s {data.election} election with overhang MPs’ votes weighted down." />
</svelte:head>

<h1>Weighted MP votes</h1>
<p>
	<strong>How it works:</strong> Every MP keeps their seat, but the MPs of a party with overhang each cast less than a full vote, so that the party’s
	votes in the House match its share of 120 seats.
</p>

<VoterWarning />

<Result {result} weighted />

<GallagherWorking {result} weighted />
