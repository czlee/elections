// Checks the circle shapes for the weighted-votes chart (src/lib/circles.js), and that National's
// cut-down circles fit in its slots. Run with `npm test`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { placeSeats, P, R } from '../../common/horseshoe.js';
import { segment, cutFor, pieOutline } from '../src/lib/circles.js';
import { placeSized } from '../src/lib/weighted.js';

const close = (/** @type {number} */ a, /** @type {number} */ b, eps = 1e-6) => Math.abs(a - b) < eps;
/** The share of a circle of radius r left of x. */
const leftOf = (/** @type {number} */ r, /** @type {number} */ x) => 1 - segment(x / r) / Math.PI;

test('cutFor leaves the share asked for', () => {
	for (const share of [0.2, 0.5, 0.85, 0.99]) assert.ok(close(leftOf(R, cutFor(R, share)), share), `${share}`);
	assert.ok(close(cutFor(R, 0.5), 0));
});

test('pieOutline runs into the centre', () => {
	assert.ok(pieOutline(R, 0.5, 5, 2.2, 10, 20).endsWith('L10.00 20.00Z'));
});

test("2026: National's 40 cut-down circles fit in its 34 slots", () => {
	const r = JSON.parse(readFileSync(new URL('../src/lib/data/2026.json', import.meta.url), 'utf-8')).fixes.weighted.result;
	const seats = Object.fromEntries(Object.entries(r.seats).map(([p, s]) => [p, { total: s.total, electorate: s.electorate }]));
	const weights = Object.fromEntries(Object.entries(r.seats).filter(([, s]) => s.weight !== undefined).map(([p, s]) => [p, s.weight]));
	// A chip's length along the lane, all facing the same way: from R behind its centre to c ahead.
	const length = R + cutFor(R, weights.national);
	const nats = placeSized(seats, weights, placeSeats, P).mps.filter((m) => m.party === 'national');
	assert.equal(nats.length, 40);
	for (const lane of Map.groupBy(nats, (m) => m.lane).values()) {
		lane.sort((a, b) => a.u - b.u);
		for (let i = 1; i < lane.length; i++) {
			const gap = lane[i].u - lane[i - 1].u - length;
			assert.ok(gap > 3 && gap < 5, `gap ${gap}`);
		}
	}
});
