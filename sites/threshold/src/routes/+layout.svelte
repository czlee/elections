<script>
	// Figtree, self-hosted via Fontsource (SIL Open Font License); latin and latin-ext subsets.
	import '@fontsource/figtree/400.css';
	import '@fontsource/figtree/500.css';
	import '@fontsource/figtree/600.css';
	import '@fontsource/figtree/700.css';
	import '../app.css';
	import favicon from '#lib/assets/favicon.svg';
	import appleTouchIcon from '#lib/assets/apple-touch-icon.png';
	import { DRAFT } from '#lib/config.js';

	/** @type {{data: any, children: import('svelte').Snippet}} */
	let { data, children } = $props();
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

<main>{@render children()}</main>

<footer>
	<p>
		By Chuan-Zheng Lee. Not an official result. The method and design decisions are mine; the code, including the
		data processing and this website, was largely written by <a href="https://claude.ai/">Claude</a>, under my
		direction.
	</p>
	<p>
		Data: <a href="https://www.electionresults.govt.nz/">Electoral Commission</a>. Code:
		<a href="https://github.com/czlee/elections">czlee/elections</a>.
	</p>
	<p><a href="https://czlee.nz/elections/">More election data nerdery</a></p>
</footer>

<style>
	.draft-banner {
		background: #fab219; color: #1a1a19; font-size: 0.85rem; text-align: center; padding: 0.35em 16px;
	}
	main, footer { max-width: 1040px; margin: 0 auto; padding: 0 16px; }
	main { padding-block: 0.7em 3em; }
	footer { border-top: 1px solid var(--border); color: var(--text-3); font-size: 0.8rem; padding-block: 1em 2em; }
	footer a { color: var(--text-2); }
</style>
