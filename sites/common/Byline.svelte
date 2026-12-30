<script>
	// The byline under a site's main heading, with a link to the landing page, which lists all the
	// sites. The link is absolute, so that the prerender crawler doesn't look for it in this build.
</script>

<p class="byline">
	By Chuan-Zheng Lee<span class="credit">, with implementation by Claude</span>
	<span class="dot">·</span>
	<a href="https://czlee.nz/elections/">More election data nerdery</a>
</p>

<style>
	.byline { margin-top: -0.4em; color: var(--text-2); font-size: 0.9rem; }
	.credit, .dot, a { color: var(--text-3); }
	/* No room on one line: the link goes on a line of its own, without the dot. */
	@media (max-width: 600px) {
		.dot { display: none; }
		a { display: block; width: fit-content; }
	}
</style>
