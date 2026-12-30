<script>
	// For an election where an electorate's election was cancelled (2023's Port Waikato): why the
	// result has one seat fewer than the House ended up with.
	import { electionData } from '#lib/election.js';

	const data = electionData();
	const cancelled = data.electorates.some((/** @type {any} */ e) => e.cancelled);
</script>

{#if cancelled && data.election === '2023'}
	<p class="small muted">
		In 2023, the election for the Port Waikato electorate was cancelled after a candidate died. Everything here follows
		the general election result: Port Waikato’s party votes count, but it has no MP. National won the by-election that
		November, which took the actual House from 122 seats to 123.
	</p>
{/if}
