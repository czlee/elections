<script>
	// The warning that voters wouldn't vote the same way under different rules, for the two-vote fixes.
	// (Single-vote MMP has its own warning.)
	import { data } from '#lib/site.js';

	/** @type {{narrowed?: boolean}} narrowed: the fix only makes overhangs less likely, rather than closing the loophole. */
	let { narrowed = false } = $props();
</script>

<div class="warning" role="note">
	<p>
		<strong>Warning: our main assumption about voters isn’t realistic.</strong>
		This projection assumes that everyone would vote the same way as in the {data.election} election. In reality, if the
		election were run under different rules, some tactical voters would change their strategy.
		{#if narrowed}
			In particular, with overhangs less likely, split voting would pay off less often, so some split voters supporting
			Te Pāti Māori or National would likely vote two ticks for their party instead.
		{:else}
			In particular, with the strategic loophole closed, split voters supporting Te Pāti Māori or National would likely
			vote two ticks for their party instead.
		{/if}
	</p>
	<p>
		So this projection should be seen as a naive application of the modified rules, not what would actually have
		happened if the {data.election} election had been run under them.
	</p>
</div>

<style>
	.warning p { margin: 0.3em 0; }
</style>
