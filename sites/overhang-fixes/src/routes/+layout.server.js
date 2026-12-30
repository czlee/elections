import { FORMULAS } from '#lib/server/formulas.js';
import { SITE_NAME, SITE_ORIGIN, CARD, pageMeta } from '#lib/server/og.js';
import { DEFAULT_ID, FIXES, fixesOf } from '#lib/site.js';
import { resolve } from '$app/paths';
import { error } from '@sveltejs/kit';

export function load({ route, url, params }) {
	// Some elections don't have a page for every fix. (Nothing links to these, so only the dev server gets here.)
	const fix = FIXES.find((f) => route.id?.split('/').includes(f.slug));
	if (fix && !fixesOf(params.election ?? DEFAULT_ID).includes(fix)) error(404, `No ${fix.title} page for ${params.election}`);
	const { title, description, imageAlt, imagePath, version } = pageMeta(route.id, params.election);
	// url.pathname includes the base path while prerendering, and so does resolve().
	const image = new URL(resolve(/** @type {any} */ (imagePath)), SITE_ORIGIN + url.pathname).href;
	return {
		formulas: FORMULAS,
		meta: {
			siteName: SITE_NAME, title, description, url: SITE_ORIGIN + url.pathname,
			image: `${image}?v=${version}`, imageAlt, imageWidth: CARD.width, imageHeight: CARD.height
		}
	};
}
