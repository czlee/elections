// Shapes for the weighted-votes chart (WeightedParliament.svelte): a circle with a slice cut off, so
// what's left is an MP's share of a vote; a circle cut into equal shares, as a pie; and outlines round
// marked shapes. Coordinates are SVG's (y down), centred on
// the circle unless they say otherwise. Plain JavaScript with no imports, so that `npm test` can run it.

/** Area of the part of a unit circle beyond a chord at distance c from the centre (c from −1 to 1). */
export const segment = (/** @type {number} */ c) => Math.acos(c) - c * Math.sqrt(1 - c * c);

/** The c (−1 to 1) where segment(c) is `area`, by bisection: segment falls as c rises. */
export function chordFor(/** @type {number} */ area) {
	let lo = -1, hi = 1;
	for (let i = 0; i < 60; i++) {
		const mid = (lo + hi) / 2;
		if (segment(mid) > area) lo = mid; else hi = mid;
	}
	return (lo + hi) / 2;
}

/**
 * Where to cut a circle of radius r so that the part on the near side of the chord is `share` of it:
 * the chord's distance from the centre (negative if more than half is cut off).
 */
export const cutFor = (/** @type {number} */ r, /** @type {number} */ share) => r * chordFor(Math.PI * (1 - share));

/** A circle of radius r with the part beyond x = c cut off (or, with dir −1, the part before x = −c). */
export function chipPath(/** @type {number} */ r, /** @type {number} */ c, dir = 1) {
	const y = Math.sqrt(Math.max(0, r * r - c * c));
	const x = dir * c;
	// The long way round the circle, from the chord's top end to its bottom end, then along the chord.
	return `M${x} ${-y}A${r} ${r} 0 1 ${dir === 1 ? 0 : 1} ${x} ${y}Z`;
}

/** A point at angle a (radians, anticlockwise from the right, as on paper) and distance d. */
const polar = (/** @type {number} */ a, /** @type {number} */ d) => [d * Math.cos(a), -d * Math.sin(a)];

/** The pie slice of a circle of radius r from angle a0 anticlockwise to a1 (radians). */
export function wedgePath(/** @type {number} */ r, /** @type {number} */ a0, /** @type {number} */ a1) {
	const [x0, y0] = polar(a0, r), [x1, y1] = polar(a1, r);
	return `M0 0L${x0} ${y0}A${r} ${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 0 ${x1} ${y1}Z`;
}

/** Points round a chipped circle (as chipPath), for outlines. */
export function chipPoints(/** @type {number} */ r, /** @type {number} */ c, dir = 1, n = 48) {
	const pts = [];
	for (let i = 0; i < n; i++) {
		const a = (2 * Math.PI * i) / n, x = r * Math.cos(a), y = r * Math.sin(a);
		pts.push([dir === 1 ? Math.min(x, c) : Math.max(x, -c), y]);
	}
	return pts;
}

/** An SVG path through some points, closed. */
export const pathOf = (/** @type {number[][]} */ pts) => 'M' + pts.map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`).join('L') + 'Z';

/**
 * An outline `pad` outside the convex hull of some points, as an SVG path: for each direction, the
 * point furthest that way, pushed out by pad. Round the shape's corners, like a halo.
 */
export const hullOutline = (/** @type {number[][]} */ points, /** @type {number} */ pad, n = 72) => pathOf(hullPoints(points, pad, n));

/** hullOutline()'s points. */
export function hullPoints(/** @type {number[][]} */ points, /** @type {number} */ pad, n = 72) {
	const pts = [];
	for (let i = 0; i < n; i++) {
		const a = (2 * Math.PI * i) / n, ux = Math.cos(a), uy = Math.sin(a);
		let best = points[0], most = -Infinity;
		for (const p of points) {
			const d = p[0] * ux + p[1] * uy;
			if (d > most) { most = d; best = p; }
		}
		pts.push([best[0] + pad * ux, best[1] + pad * uy]);
	}
	return pts;
}

/**
 * An outline round the pie slices of a circle of radius r from angle lo anticlockwise to hi
 * (radians): an arc `pad` outside them, and, where the other slices are, along the cuts into the
 * centre, so the slices left out are plainly outside it. ox, oy: the circle's centre.
 */
export function pieOutline(/** @type {number} */ r, /** @type {number} */ lo, /** @type {number} */ hi, /** @type {number} */ pad, ox = 0, oy = 0) {
	const pts = [];
	const steps = 48;
	for (let i = 0; i <= steps; i++) pts.push(polar(lo + ((hi - lo) * i) / steps, r + pad));
	pts.push([0, 0]);
	return pathOf(pts.map(([x, y]) => [x + ox, y + oy]));
}
