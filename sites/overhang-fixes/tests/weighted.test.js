// Checks where the weighted-votes chart puts each MP (src/lib/weighted.js). Run with `npm test`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { placeSeats, P, R } from '../../common/horseshoe.js';
import { placeSized } from '../src/lib/weighted.js';
import { cutFor } from '../src/lib/circles.js';

function weighted2026() {
	const r = JSON.parse(readFileSync(new URL('../src/lib/data/2026.json', import.meta.url), 'utf-8')).fixes.weighted.result;
	const seats = Object.fromEntries(Object.entries(r.seats).map(([p, s]) => [p, { total: s.total, electorate: s.electorate }]));
	const weights = Object.fromEntries(Object.entries(r.seats).filter(([, s]) => s.weight !== undefined).map(([p, s]) => [p, s.weight]));
	return { r, seats, weights, out: placeSized(seats, weights, placeSeats, P, { mark: r.overhang_by_party }) };
}

test('2026: 130 MPs in 120 slots, each party taking its votes in space', () => {
	const { r, seats, out } = weighted2026();
	assert.equal(out.total, 120);
	assert.equal(out.mps.length, 130);
	for (const [p, s] of Object.entries(seats)) assert.equal(out.mps.filter((m) => m.party === p).length, s.total, p);
	// Te Pāti Māori: five pieces of one slot, four of them overhang.
	const tpm = out.mps.filter((m) => m.party === 'te-pati-maori');
	assert.equal(new Set(tpm.map((m) => m.slot)).size, 1);
	assert.deepEqual(tpm.map((m) => m.piece), [0, 1, 2, 3, 4]);
	assert.equal(tpm.filter((m) => m.marked).length, r.overhang_by_party['te-pati-maori']);
	// National: along the lanes, in proportion to each lane's slots (8, 8, 9 and 9 of its 34).
	const nats = out.mps.filter((m) => m.party === 'national');
	const perLane = Map.groupBy(nats, (m) => m.lane);
	assert.deepEqual([0, 1, 2, 3].map((lane) => perLane.get(lane)?.length), [9, 9, 11, 11]);
	assert.equal(nats.filter((m) => m.marked).length, r.overhang_by_party.national);
});

test("2026: unweighted parties' seats are where placeSeats puts them", () => {
	const { seats, weights, out } = weighted2026();
	const slots = Object.fromEntries(Object.entries(seats).map(([p, s]) => {
		const v = Math.round(s.total * (weights[p] ?? 1));
		return [p, weights[p] ? { total: v, electorate: v } : s];
	}));
	const plain = placeSeats(slots).dots.filter((d) => !weights[d.party]);
	const got = out.mps.filter((m) => !weights[m.party]);
	assert.deepEqual(got.map((m) => [m.x, m.y, m.party, m.electorate]), plain.map((d) => [d.x, d.y, d.party, d.electorate]));
});

test("2023: Te Pāti Māori's 6 MPs fit in 4 slots, clear of each other and of the seats either side", () => {
	const r = JSON.parse(readFileSync(new URL('../src/lib/data/2023.json', import.meta.url), 'utf-8')).fixes.weighted.result;
	const seats = Object.fromEntries(Object.entries(r.seats).map(([p, s]) => [p, { total: s.total, electorate: s.electorate }]));
	const weights = { 'te-pati-maori': r.seats['te-pati-maori'].weight };
	const out = placeSized(seats, weights, placeSeats, P, { mark: r.overhang_by_party, R });
	assert.equal(out.total, 120);
	const tpm = out.mps.filter((m) => m.party === 'te-pati-maori');
	assert.equal(tpm.length, 6);
	assert.equal(tpm.filter((m) => m.marked).length, 2);
	// All left of the top, so each reaches R back along its lane, and to its cut ahead.
	const cut = cutFor(R, 2 / 3);
	for (const [lane, mine] of Map.groupBy(tpm, (m) => m.lane)) {
		const all = out.mps.filter((m) => m.lane === lane).sort((a, b) => a.u - b.u);
		const i = all.indexOf(mine.sort((a, b) => a.u - b.u)[0]);
		const gaps = [];
		for (let j = i; j <= i + mine.length; j++) {
			gaps.push(all[j].u - R - (all[j - 1].u + (all[j - 1].party === 'te-pati-maori' ? cut : R)));
		}
		assert.ok(Math.min(...gaps) > 1, `lane ${lane}: ${gaps}`);
		assert.ok(Math.max(...gaps) - Math.min(...gaps) < 0.5, `lane ${lane}: ${gaps}`);
	}
});

test('R changes nothing on long stretches (2026)', () => {
	const { r, seats, weights, out } = weighted2026();
	assert.deepEqual(placeSized(seats, weights, placeSeats, P, { mark: r.overhang_by_party, R }), out);
});

test("a party's votes must be whole", () => {
	assert.throws(() => placeSized({ national: { total: 40, electorate: 40 } }, { national: 0.84 }, placeSeats, P));
});
