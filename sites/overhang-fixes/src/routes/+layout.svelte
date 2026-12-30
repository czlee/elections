<script>
	// Figtree, self-hosted via Fontsource (SIL Open Font License); latin and latin-ext subsets.
	import '@fontsource/figtree/400.css';
	import '@fontsource/figtree/500.css';
	import '@fontsource/figtree/600.css';
	import '@fontsource/figtree/700.css';
	import 'katex/dist/katex.min.css';
	import '../app.css';
	import favicon from '#lib/assets/favicon.svg';
	import appleTouchIcon from '#lib/assets/apple-touch-icon.png';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import NavMenu from '#lib/components/NavMenu.svelte';
	import { DRAFT } from '#lib/config.js';
	import { FIXES, ELECTIONS, DEFAULT_ID, electionPath, fixesOf } from '#lib/site.js';

	/** @type {{data: any, children: import('svelte').Snippet}} */
	let { data, children } = $props();
	const election = $derived(page.params.election ?? DEFAULT_ID);
	/** The fix this page is about, if any. */
	const fix = $derived(FIXES.find((f) => page.route.id?.split('/').includes(f.slug)));
	const href = (/** @type {string} */ id, /** @type {string} */ path) => resolve(/** @type {any} */ (electionPath(id, path)));
	const fixLinks = $derived(fixesOf(election).map((f) => ({
		href: href(election, `/${f.slug}/`), text: f.nav, current: f === fix ? /** @type {const} */ ('page') : undefined
	})));
	/** The same page for each election, newest first (or its home page, if it hasn't got that one). */
	const electionLinks = $derived(ELECTIONS.toReversed().map((id) => ({
		href: href(id, fix && fixesOf(id).includes(fix) ? `/${fix.slug}/` : '/'), text: id, current: id === election ? /** @type {const} */ ('true') : undefined
	})));
</script>

<svelte:head>
	<link rel="icon" href={favicon} type="image/svg+xml" />
	<link rel="apple-touch-icon" href={appleTouchIcon} />
	{#if DRAFT}<meta name="robots" content="noindex, nofollow" />{/if}
	<title>{data.meta.title}</title>
	<meta name="description" content={data.meta.description} />
	<link rel="canonical" href={data.meta.url} />
	<meta property="og:type" content="website" />
	<meta property="og:locale" content="en_NZ" />
	<meta property="og:site_name" content={data.meta.siteName} />
	<meta property="og:title" content={data.meta.title} />
	<meta property="og:description" content={data.meta.description} />
	<meta property="og:url" content={data.meta.url} />
	<meta property="og:image" content={data.meta.image} />
	<meta property="og:image:type" content="image/png" />
	<meta property="og:image:width" content={String(data.meta.imageWidth)} />
	<meta property="og:image:height" content={String(data.meta.imageHeight)} />
	<meta property="og:image:alt" content={data.meta.imageAlt} />
	<meta name="twitter:card" content="summary_large_image" />
</svelte:head>

{#if DRAFT}
	<div class="draft-banner" role="note">
		<strong>DRAFT</strong> · Work in progress: numbers, wording and layout may change. Not an official result.
	</div>
{/if}

<header>
	<nav>
		<a class="brand" href={href(election, '/')}>Overhang fixes{#if DRAFT}<span class="draft-tag">DRAFT</span>{/if}</a>
		<span class="links" role="group" aria-label="Fixes">
			{#each fixLinks as f (f.href)}
				<a href={f.href} aria-current={f.current}>{f.text}</a>
			{/each}
		</span>
		<span class="menus">
			<!-- In place of the links above, where they don't fit on one row. -->
			<span class="fix"><NavMenu label="Fix" text={fix?.nav ?? 'Choose a fix'} items={fixLinks} /></span>
			<span class="election"><NavMenu label="Election" text={election} items={electionLinks} /></span>
		</span>
	</nav>
</header>

<main>
	<!-- Recreated for each election, so that pages needn't react to it changing. -->
	{#key election}{@render children()}{/key}
</main>

<footer>
	<p>
		By Chuan-Zheng Lee. Not an official result. The method and design decisions are mine; the code, including the
		data processing and this website, was largely written by <a href="https://claude.ai/">Claude</a>, under my
		direction. I wrote the longer explanations myself, and reviewed or rewrote all the other text.
	</p>
	<p>
		Data: <a href="https://www.electionresults.govt.nz/">Electoral Commission</a>. Code:
		<a href="https://github.com/czlee/elections">czlee/elections</a>.
	</p>
	<p><a href="https://czlee.nz/elections/">More election data nerdery</a></p>
</footer>

<style>
	header { border-bottom: 1px solid var(--border); }
	.draft-banner {
		background: #fab219; color: #1a1a19; font-size: 0.85rem; text-align: center; padding: 0.35em 16px;
	}
	.draft-tag {
		font-size: 0.65rem; font-weight: 700; letter-spacing: 0.05em; vertical-align: 0.2em; margin-left: 0.5em;
		padding: 0.1em 0.4em; border-radius: 3px; background: #fab219; color: #1a1a19;
	}
	nav, main, footer { max-width: 1040px; margin: 0 auto; padding: 0 16px; }
	nav { display: flex; flex-wrap: wrap; gap: 0.3em 1.2em; align-items: baseline; padding-block: 0.7em; }
	nav a { color: var(--text-2); text-decoration: none; }
	nav .brand { color: var(--text); font-weight: 700; margin-right: auto; }
	.links { display: inline-flex; flex-wrap: wrap; gap: 0.15em; font-size: 0.9rem; }
	.links a { padding: 0.05em 0.5em; border-radius: 4px; border: 1px solid transparent; }
	.links a:hover { color: var(--text); }
	.links a[aria-current] { color: var(--text); font-weight: 600; border-color: var(--border); }
	/* The election, at the far right, with a bar between it and the fixes. */
	.menus { display: inline-flex; align-items: baseline; gap: 0.7em; font-size: 0.9rem; }
	.election { border-left: 1px solid var(--border); padding-left: 1.2em; }
	.fix { display: none; }
	/* No room for the fixes in a row: they're a dropdown, beside the election. */
	@media (max-width: 1000px) {
		nav { column-gap: 0.7em; }
		.links { display: none; }
		.fix { display: inline; }
		.menus { margin-left: auto; }
		.election { padding-left: 0.7em; }
	}
	/* Small enough for the longest fix's name to fit on a 360px phone. */
	@media (max-width: 400px) {
		.menus { font-size: 0.85rem; }
	}
	main { padding-bottom: 3em; }
	footer { border-top: 1px solid var(--border); color: var(--text-3); font-size: 0.8rem; padding-block: 1em 2em; }
	footer a { color: var(--text-2); }
	:global(.warning) {
		border: 1px solid var(--warn-border); border-left-width: 4px; background: var(--warn-bg);
		padding: 0.6em 0.9em; margin: 1em 0; max-width: var(--measure); border-radius: 4px;
	}
	:global(.warning .heading) { font-size: 16px; }
	:global(.warning strong:first-child) { color: var(--warn-text); }
	/* "How it works": the warning box's shape, in the accent colour. */
	:global(.explainer) {
		border: 1px solid var(--accent); border-left-width: 4px;
		background: color-mix(in srgb, var(--accent) 12%, var(--surface));
		padding: 0.6em 0.9em; margin: 1em 0; max-width: var(--measure); border-radius: 4px;
	}
	:global(.explainer p) { margin: 0.3em 0; }
	:global(.explainer strong:first-child) { color: var(--accent); }
	:global(.assumptions) {
		border-left: 3px solid var(--accent); background: var(--surface-2);
		padding: 0.5em 0.9em; margin: 1em 0; max-width: var(--measure);
	}
	:global(.assumptions ul) { margin: 0.3em 0; padding-left: 1.2em; }
	:global(.assumptions li) { margin: 0.2em 0; max-width: var(--measure); }
</style>
