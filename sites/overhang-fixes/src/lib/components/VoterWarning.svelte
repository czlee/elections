<script>
	// The warning that voters wouldn't vote the same way under different rules, for the two-vote fixes.
	// (Single-vote MMP has its own warning.)
	import { data } from '#lib/site.js';

	/** @type {{narrowed?: boolean}} narrowed: the fix only makes overhangs less likely, rather than closing the loophole. */
	let { narrowed = false } = $props();
</script>

<div class="warning" role="note">
	<p class="heading">
		<strong>Warning: Our main assumption about voters isn’t realistic!</strong>
	</p>
	<p>
		This projection assumes that everyone would vote as they did in {data.election}. In reality, under different rules,
		some tactical votes would change.
		{#if narrowed}
			In particular, with overhangs less likely, split voting may not pay off, so some split voters supporting National
			may vote two ticks for their party instead.
		{:else}
			In particular, with the strategic loophole closed, split voters supporting Te Pāti Māori or National would likely
			vote two ticks for their party instead.
		{/if}
	</p>
	<p>
		This projection should be seen as a naive application of modified rules, <strong>not</strong> what would have
		actually happened if the {data.election} election <em>campaign</em> had been run under them.
	</p>
</div>

<style>
	.warning p { margin: 0.3em 0; }
	.heading { font-size: 1rem; }
	/* Only the heading takes the warning colour (the layout colours a warning's first <strong>). */
	.warning p + p strong { color: inherit; }
</style>
