<script>
	// The warning that voters wouldn't vote the same way under different rules, for the two-vote fixes.
	// (Single-vote MMP has its own warning.) Each election's is written out in full: a new election with overhang
	// needs its own, and the build fails without it.
	import { electionData } from '#lib/election.js';

	const data = electionData();

	/** @type {{narrowed?: boolean}} narrowed: the fix only makes overhangs less likely, rather than closing the loophole. */
	let { narrowed = false } = $props();
</script>

<!-- Te Pāti Māori didn't run a strategic campaign in 2023, so this doesn't talk about closing a loophole. -->
{#snippet warning2023()}
	<p class="heading"><strong>Warning: This assumes everyone would vote as they did in 2023, which may not hold!</strong></p>
	<p>
		With the party vote more critical to a party’s influence, some split voters supporting Te Pāti Māori may vote two
		ticks for their party instead. This is a naive application of modified rules, <strong>not</strong> what would have
		happened if the 2023 election <em>campaign</em> had been run under them.
	</p>
{/snippet}

{#snippet warning2026()}
	<p class="heading"><strong>Warning: This assumes everyone would vote as they did in 2026, which isn’t realistic!</strong></p>
	<p>
		With the strategic loophole closed, split voters supporting Te Pāti Māori or National would likely vote two ticks
		for their party instead. This is a naive application of modified rules, <strong>not</strong> what would have
		happened if the 2026 election <em>campaign</em> had been run under them.
	</p>
{/snippet}

{#snippet warning2026Narrowed()}
	<p class="heading"><strong>Warning: This assumes everyone would vote as they did in 2026, which isn’t realistic!</strong></p>
	<p>
		With overhangs less likely, split voting may not pay off, so some split voters supporting National may vote two
		ticks for their party instead. This is a naive application of modified rules, <strong>not</strong> what would have
		happened if the 2026 election <em>campaign</em> had been run under them.
	</p>
{/snippet}

<div class="warning" role="note">
	{@render /** @type {Record<string, import('svelte').Snippet>} */ ({
		2023: warning2023,
		2026: narrowed ? warning2026Narrowed : warning2026
	})[data.election]()}
</div>

<style>
	.warning p { margin: 0.3em 0; }
	/* Only the heading takes the warning colour (the layout colours a warning's first <strong>). */
	.warning p + p strong { color: inherit; }
</style>
