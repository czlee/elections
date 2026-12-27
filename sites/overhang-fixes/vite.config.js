import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

// To be served from https://czlee.nz/elections/overhang-fixes/ (GitHub Pages for czlee/elections,
// with the build copied into an overhang-fixes/ folder). A draft for now: see DRAFT in src/lib/config.js.
const base = process.env.BASE_PATH ?? '/elections/overhang-fixes';

export default defineConfig({
	plugins: [
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},
			adapter: adapter({ strict: true }),
			// Code shared by all the sites (the horseshoe chart, party colours, the map...).
			// sites/common/ has no node_modules, so the packages its map imports resolve
			// to this site's (for both the build and svelte-check).
			alias: {
				$common: '../common',
				'd3-geo': 'node_modules/d3-geo',
				'topojson-client': 'node_modules/topojson-client'
			},
			paths: { base }
		})
	],
	// Let the dev server serve sites/common/, which is outside this site's directory.
	server: { fs: { allow: ['../common'] } }
});
