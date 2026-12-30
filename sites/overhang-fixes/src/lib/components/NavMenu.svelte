<script>
	// A dropdown of links in the nav bar. Links, not a <select>, so that prerendering and search engines find
	// every page.
	/** @type {{label: string, text: string, items: {href: string, text: string, current: 'page' | 'true' | undefined}[]}} */
	let { label, text, items } = $props();

	/** @type {HTMLDetailsElement | undefined} */
	let menu = $state();
	let open = $state(false);
	/** Close it on a click outside it, or on one of its links. */
	function onclick(/** @type {MouseEvent} */ event) {
		const target = /** @type {Element} */ (event.target);
		if (!menu?.contains(target) || target.closest('a')) open = false;
	}
	function onkeydown(/** @type {KeyboardEvent} */ event) {
		if (event.key !== 'Escape' || !open) return;
		open = false;
		menu?.querySelector('summary')?.focus();
	}
</script>

<svelte:window {onclick} {onkeydown} />

<details bind:this={menu} bind:open>
	<summary aria-label="{label}: {text}">{text}</summary>
	<span class="menu">
		{#each items as item (item.href)}
			<a href={item.href} aria-current={item.current}>{item.text}</a>
		{/each}
	</span>
</details>

<style>
	details { position: relative; }
	summary { cursor: pointer; list-style: none; color: var(--text); white-space: nowrap; }
	summary::-webkit-details-marker { display: none; }
	summary::after {
		content: ''; display: inline-block; width: 0.35em; height: 0.35em; margin-left: 0.5em; vertical-align: 0.2em;
		border: solid currentColor; border-width: 0 1.5px 1.5px 0; transform: rotate(45deg);
	}
	.menu {
		position: absolute; right: 0; top: calc(100% + 0.4em); z-index: 20; display: flex; flex-direction: column;
		min-width: 100%; padding: 0.25em; background: var(--surface); border: 1px solid var(--border); border-radius: 4px;
		box-shadow: 0 2px 8px rgb(0 0 0 / 0.15);
	}
	a { padding: 0.35em 0.7em; border-radius: 3px; color: var(--text-2); text-decoration: none; white-space: nowrap; }
	a:hover { color: var(--text); background: var(--surface-2); }
	a[aria-current] { color: var(--text); font-weight: 600; }
</style>
