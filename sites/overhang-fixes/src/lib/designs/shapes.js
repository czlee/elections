// Second-class: kept only for the weighted-votes chart designs page (/weighted-votes/designs/), not
// used by the site's own pages. Fix it only if that page breaks. The circle shapes version 3 tried and
// didn't choose (a circle in parallel strips, equal in area or in width), beside the chosen ones in
// src/lib/circles.js.
import { chordFor } from '../circles.js';

/**
 * Where to cut a circle of radius r into n parallel strips (x from −r to r, n + 1 values): `by` 'area'
 * makes the strips equal in area (the middle ones narrower), 'width' equal in width.
 */
export function stripCuts(/** @type {number} */ r, /** @type {number} */ n, by = 'area') {
	return Array.from({ length: n + 1 }, (_, i) => {
		if (i === 0) return -r;
		if (i === n) return r;
		// The part left of x = −c' is segment(c'), so the cut leaving i/n on its left is at −chordFor(πi/n).
		return by === 'width' ? -r + (2 * r * i) / n : -r * chordFor((Math.PI * i) / n);
	});
}

/** The strip of a circle of radius r between x = a and x = b. */
export function stripPath(/** @type {number} */ r, /** @type {number} */ a, /** @type {number} */ b) {
	const ya = Math.sqrt(Math.max(0, r * r - a * a)), yb = Math.sqrt(Math.max(0, r * r - b * b));
	return `M${a} ${-ya}A${r} ${r} 0 0 1 ${b} ${-yb}L${b} ${yb}A${r} ${r} 0 0 1 ${a} ${ya}Z`;
}

/**
 * The part of a polygon (a closed list of points) with x at least `at` (side 1) or at most `at`
 * (side −1): one pass of Sutherland–Hodgman, so a convex polygon gets a straight edge along x = at.
 */
export function clipX(/** @type {number[][]} */ pts, /** @type {number} */ at, side = 1) {
	const inside = (/** @type {number[]} */ p) => side * (p[0] - at) >= 0;
	const out = [];
	for (let i = 0; i < pts.length; i++) {
		const p = pts[i], q = pts[(i + 1) % pts.length];
		if (inside(p)) out.push(p);
		if (inside(p) !== inside(q)) {
			const t = (at - p[0]) / (q[0] - p[0]);
			out.push([at, p[1] + t * (q[1] - p[1])]);
		}
	}
	return out;
}

