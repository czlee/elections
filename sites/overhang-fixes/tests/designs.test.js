// Second-class: checks the designs page's code (src/lib/designs/), the designs the weighted-votes
// chart tried and didn't choose, so that page can't break unnoticed; and that only that page uses it.
// Run with `npm test`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { placeSeats, P } from '../../common/horseshoe.js';
import { readdirSync, statSync } from 'node:fs';
import { majorityLine, placeSizedVariants as placeSized } from '../src/lib/designs/layout.js';
import { stripCuts, clipX } from '../src/lib/designs/shapes.js';
import { segment } from '../src/lib/circles.js';

const close = (/** @type {number} */ a, /** @type {number} */ b) => Math.abs(a - b) < 1e-6;
/** The line's angle from the arch's centre, outer end, in degrees (90 is straight up). */
const angleOf = (/** @type {any} */ l, /** @type {any} */ g) => (Math.atan2(g.cy - l.y1, l.x1 - g.cx) * 180) / Math.PI;
const seatsOf = (/** @type {Record<string, number>} */ totals) =>
	Object.fromEntries(Object.entries(totals).map(([p, total]) => [p, { total, electorate: 0 }]));

test('version 1: with every weight 1, the line is straight up through the top of the arch', () => {
	for (const n of [120, 121, 130, 131, 250, 704]) {
		const { dots, geometry } = placeSeats(seatsOf({ labour: Math.floor(n / 3), green: 10, national: n - Math.floor(n / 3) - 10 }));
		const l = majorityLine(dots, () => 1, geometry, P);
		assert.ok(close(l.x1, geometry.cx) && close(l.x2, geometry.cx), `${n} seats: x ${l.x1}, ${l.x2}`);
	}
});

test('version 1, 2026: between the last two Opportunity seats, a seat left of the top', () => {
	const r = JSON.parse(readFileSync(new URL('../src/lib/data/2026.json', import.meta.url), 'utf-8')).fixes.weighted.result;
	const seats = Object.fromEntries(Object.entries(r.seats).map(([p, s]) => [p, { total: s.total, electorate: s.electorate }]));
	const weights = Object.fromEntries(Object.entries(r.seats).map(([p, s]) => [p, s.weight ?? 1]));
	const { dots, geometry } = placeSeats(seats);
	const l = majorityLine(dots, (p) => weights[p], geometry, P);
	const a = angleOf(l, geometry);
	const angle = (/** @type {number} */ i) => (Math.atan2(geometry.cy - dots[i].y, dots[i].x - geometry.cx) * 180) / Math.PI;
	// Seats 0–63 (Labour, Greens, Te Pāti Māori, six of Opportunity's seven) are 60 votes.
	assert.equal(dots[63].party, 'top');
	assert.equal(dots[64].party, 'top');
	assert.ok(angle(63) > a && a > angle(64), `${angle(63)} > ${a} > ${angle(64)}`);
	assert.ok(a > 90, 'left of the top');
});

test('version 1: in a leg, the line runs across it', () => {
	// 100 of 130 seats at a weight of 0.1 put half the votes well down the right leg.
	const { dots, geometry } = placeSeats(seatsOf({ labour: 100, national: 30 }));
	const l = majorityLine(dots, (p) => (p === 'labour' ? 0.1 : 1), geometry, P);
	assert.equal(l.y1, l.y2);
	assert.ok(l.y1 > geometry.cy && l.x1 > geometry.cx, `${l.x1}, ${l.y1}`);
});

const S = 12.4;
function weighted2026() {
	const r = JSON.parse(readFileSync(new URL('../src/lib/data/2026.json', import.meta.url), 'utf-8')).fixes.weighted.result;
	const seats = Object.fromEntries(Object.entries(r.seats).map(([p, s]) => [p, { total: s.total, electorate: s.electorate }]));
	const weights = Object.fromEntries(Object.entries(r.seats).filter(([, s]) => s.weight !== undefined).map(([p, s]) => [p, s.weight]));
	return { r, seats, weights, out: placeSized(seats, weights, placeSeats, P, S, { mark: r.overhang_by_party }) };
}

test('version 2: 2026 is 130 MPs in 120 slots, each party taking its votes in space', () => {
	const { r, seats, weights, out } = weighted2026();
	assert.equal(out.total, 120);
	assert.equal(out.mps.length, 130);
	for (const [p, s] of Object.entries(seats)) {
		const ms = out.mps.filter((m) => m.party === p);
		assert.equal(ms.length, s.total, p);
		const ink = ms.reduce((a, m) => a + m.len, 0) / S;
		assert.ok(close(ink, s.total * (weights[p] ?? 1)), `${p}: ${ink} squares of ink`);
	}
	// Te Pāti Māori: one upright square in five strips side by side, four of them overhang.
	const tpm = out.mps.filter((m) => m.party === 'te-pati-maori');
	assert.equal(new Set(tpm.map((m) => m.slot)).size, 1);
	assert.ok(tpm.every((m) => close(m.len, S / 5) && m.rot === 0 && m.y === tpm[0].y));
	assert.ok(close(tpm[4].x - tpm[0].x, (4 * S) / 5));
	assert.equal(tpm.filter((m) => m.marked).length, r.overhang_by_party['te-pati-maori']);
	assert.equal(out.mps.filter((m) => m.party === 'national' && m.marked).length, r.overhang_by_party.national);
	// An outline round each of National's overhang MPs, and one round Te Pāti Māori's marked strips,
	// whose side next to the unmarked strip is the cut between them.
	assert.equal(out.halos.length, r.overhang_by_party.national + 1);
	const cut = Math.min(...tpm.filter((m) => m.marked).map((m) => m.x - m.len / 2));
	assert.ok(tpm.some((m) => !m.marked && close(m.x + m.len / 2, cut)), 'the unmarked strip is next to the cut');
	assert.ok(out.halos.some((h) => h.startsWith(`M${cut} `)), 'an outline starts on the cut');
});

test("version 2: unweighted parties' seats are where placeSeats puts them, and nothing overlaps", () => {
	const { seats, weights, out } = weighted2026();
	const slots = Object.fromEntries(Object.entries(seats).map(([p, s]) => {
		const v = Math.round(s.total * (weights[p] ?? 1));
		return [p, weights[p] ? { total: v, electorate: v } : s];
	}));
	const plain = placeSeats(slots).dots.filter((d) => !weights[d.party]);
	const got = out.mps.filter((m) => !weights[m.party]);
	assert.deepEqual(got.map((m) => [m.x, m.y, m.party, m.electorate]), plain.map((d) => [d.x, d.y, d.party, d.electorate]));
	// Along each lane, every MP's ink ends before the next one's starts (unweighted seats are upright
	// squares, so take their extent as S, which in the arch is at most their reach along the track).
	const lanes = Map.groupBy(out.mps, (m) => m.lane);
	for (const [lane, ms] of lanes) {
		ms.sort((a, b) => a.u - b.u);
		for (let i = 1; i < ms.length; i++) {
			if (ms[i].slot && ms[i].slot === ms[i - 1].slot) continue; // strips of one square
			const gap = ms[i].u - ms[i].len / 2 - (ms[i - 1].u + ms[i - 1].len / 2);
			assert.ok(gap > 0.5, `lane ${lane}: ${ms[i - 1].party} then ${ms[i].party}, gap ${gap}`);
		}
	}
});

test("version 2: a party's votes must be whole", () => {
	assert.throws(() => placeSized({ national: { total: 40, electorate: 40 } }, { national: 0.84 }, placeSeats, P, S));
});

test('version 2: the even share puts 10 of National\'s MPs in each lane, and slivers lie along the lane', () => {
	const { seats, weights } = weighted2026();
	const even = placeSized(seats, weights, placeSeats, P, S, { spread: 'even' }).mps.filter((m) => m.party === 'national');
	for (const lane of Map.groupBy(even, (m) => m.lane).values()) assert.equal(lane.length, 10);
	const slivers = placeSized(seats, weights, placeSeats, P, S, { strips: false }).mps.filter((m) => m.party === 'te-pati-maori');
	assert.equal(slivers.length, 5);
	assert.ok(slivers.every((m) => !m.slot && m.rot !== 0));
});

/** The share of a circle of radius r left of x. */
const leftOf = (/** @type {number} */ r, /** @type {number} */ x) => 1 - segment(x / r) / Math.PI;

test('version 3: stripCuts makes equal areas, or equal widths', () => {
	const area = stripCuts(6.6, 5, 'area'), width = stripCuts(6.6, 5, 'width');
	for (let i = 0; i < 5; i++) {
		assert.ok(close(leftOf(6.6, area[i + 1]) - leftOf(6.6, area[i]), 0.2), `area strip ${i}`);
		assert.ok(close(width[i + 1] - width[i], (2 * 6.6) / 5), `width strip ${i}`);
	}
});

test('version 3: clipX cuts a polygon along a line', () => {
	const square = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
	assert.deepEqual(clipX(square, 0.5, 1), [[0.5, -1], [1, -1], [1, 1], [0.5, 1]]);
	assert.deepEqual(clipX(square, 0.5, -1), [[-1, -1], [0.5, -1], [0.5, 1], [-1, 1]]);
});

test('only the designs page (and src/lib/designs/ itself) imports from src/lib/designs/', () => {
	const src = new URL('../src/', import.meta.url).pathname;
	const allowed = [`${src}lib/designs/`, `${src}routes/weighted-votes/designs/`];
	/** @type {string[]} */
	const offenders = [];
	const walk = (/** @type {string} */ dir) => {
		for (const name of readdirSync(dir)) {
			const path = dir + name;
			if (statSync(path).isDirectory()) walk(path + '/');
			else if (/\.(js|svelte)$/.test(name) && !allowed.some((a) => path.startsWith(a)) && /from\s+['"][^'"]*\/designs\//.test(readFileSync(path, 'utf-8')))
				offenders.push(path.slice(src.length));
		}
	};
	walk(src);
	assert.deepEqual(offenders, []);
});
