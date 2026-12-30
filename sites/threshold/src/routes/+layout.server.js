import { SITE_NAME, SITE_ORIGIN, CARD, pageMeta } from '#lib/server/og.js';

export function load({ url }) {
	const { version, ...meta } = pageMeta();
	// url.pathname includes the base path while prerendering.
	const pageUrl = SITE_ORIGIN + url.pathname;
	return {
		meta: {
			...meta, siteName: SITE_NAME, url: pageUrl,
			image: `${pageUrl}og.png?v=${version}`, imageWidth: CARD.width, imageHeight: CARD.height
		}
	};
}
