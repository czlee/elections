import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

// Served from https://czlee.nz/elections/2026-projection-complicated/ (GitHub Pages for
// czlee/elections, with the build copied into a 2026-projection-complicated/ folder).
const base = process.env.BASE_PATH ?? '/elections/2026-projection-complicated';

export default defineConfig({
	plugins: [
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},
			adapter: adapter({ strict: true }),
			// Code shared by all the sites (the horseshoe chart, party colours, card drawing...).
			alias: { $common: '../common' },
			paths: { base }
		})
	],
	// Let the dev server serve sites/common/, which is outside this site's directory.
	server: { fs: { allow: ['../common'] } }
});
