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
	import { DRAFT } from '#lib/config.js';
	import { FIXES } from '#lib/site.js';

	/** @type {{data: any, children: import('svelte').Snippet}} */
	let { data, children } = $props();
	const href = (/** @type {string} */ path) => resolve(/** @type {any} */ (path));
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
		<a class="brand" href={href('/')}>Overhang fixes{#if DRAFT}<span class="draft-tag">DRAFT</span>{/if}</a>
		<span class="fixes" role="group" aria-label="Fixes">
			{#each FIXES as f (f.slug)}
				<a href={href(`/${f.slug}/`)} aria-current={page.route.id === `/${f.slug}` ? 'page' : undefined}>{f.nav}</a>
			{/each}
		</span>
	</nav>
</header>

<main>
	{@render children()}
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
	.fixes { display: inline-flex; flex-wrap: wrap; gap: 0.15em; font-size: 0.9rem; }
	.fixes a { padding: 0.05em 0.5em; border-radius: 4px; border: 1px solid transparent; }
	.fixes a:hover { color: var(--text); }
	.fixes a[aria-current='page'] { color: var(--text); font-weight: 600; border-color: var(--border); }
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
