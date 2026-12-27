<script>
	// The collapsed box discussing a fix, straight under the page's warning: some background, then its pros and cons.
	/**
	 * @type {{
	 *   method: string,
	 *   children?: import('svelte').Snippet,
	 *   pros: import('svelte').Snippet,
	 *   cons: import('svelte').Snippet
	 * }}
	 * method: its name, as it goes after "More about". children: the background, as paragraphs or numbered lists. pros, cons: list items.
	 */
	let { method, children, pros, cons } = $props();
</script>

<details class="pros-cons">
	<summary>More about {method}</summary>
	{@render children?.()}
	<p class="pros"><strong>Pros:</strong></p>
	<ul>{@render pros()}</ul>
	<p class="cons"><strong>Cons:</strong></p>
	<ul>{@render cons()}</ul>
</details>

<style>
	.pros-cons {
		margin: 1em 0; padding: 0.6em 1em; max-width: var(--measure); background: var(--surface-2);
		border: 1px solid var(--border); border-radius: 6px;
	}
	summary { cursor: pointer; font-weight: 600; }
	.pros, .cons { margin: 0.8em 0 0.2em; }
	.pros { color: var(--pro); }
	.cons { color: var(--con); }
	ul { margin: 0.2em 0 0.5em; padding-left: 1.2em; }
	.pros-cons :global(ol) { margin: 0.5em 0; padding-left: 1.5em; }
	.pros-cons :global(li) { margin: 0.2em 0; }
</style>
