import { FORMULAS } from '#lib/server/formulas.js';
import { SITE_NAME, SITE_ORIGIN, CARD, pageMeta } from '#lib/server/og.js';
import { resolve } from '$app/paths';

export function load({ route, url, params }) {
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
