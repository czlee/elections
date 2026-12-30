import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

// To be served from https://czlee.nz/elections/threshold/ (GitHub Pages for czlee/elections,
// with the build copied into a threshold/ folder).
const base = process.env.BASE_PATH ?? '/elections/threshold';

export default defineConfig({
	plugins: [
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},
			adapter: adapter({ strict: true }),
			// Code shared by all the sites (the horseshoe chart, party colours, the seat allocation...).
			alias: { $common: '../common' },
			paths: { base }
		})
	],
	// Let the dev server serve sites/common/, which is outside this site's directory.
	server: { fs: { allow: ['../common'] } }
});
