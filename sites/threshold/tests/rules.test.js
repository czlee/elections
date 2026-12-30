// Checks src/lib/rules.js (and sites/common/seats.js) against scripts/threshold/threshold.py, for every setting
// of the page's controls. Rerun threshold.py (and this) after changing either side. Run with `npm test`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { ACTUAL, MAX_TENTHS, absorbedOverhang, belowThreshold, effectiveThreshold, extraOverhang, formatHash, parseHash, resultOf } from '../src/lib/rules.js';

const read = (/** @type {string} */ path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf-8'));
const elections = readdirSync(new URL('fixtures/', import.meta.url)).map((f) => f.replace(/\.json$/, ''));

function same(/** @type {any} */ js, /** @type {any} */ py, /** @type {string} */ label) {
	for (const key of ['house', 'majority', 'overhang_by_party', 'seats', 'qualified']) assert.deepEqual(js[key], py[key], `${label}: ${key}`);
	for (const b of Object.keys(js.blocs)) assert.equal(js.blocs[b].seats, py.blocs[b] ?? 0, `${label}: ${b} bloc`);
}

for (const election of elections) {
	const data = read(`../src/lib/data/${election}.json`);
	const fixtures = read(`fixtures/${election}.json`);

	test(`${election}: the actual rules give the actual result`, () => same(resultOf(data, ACTUAL), fixtures.actual, 'actual'));

	test(`${election}: every setting`, () => {
		assert.equal(fixtures.settings.length, 2 * (MAX_TENTHS + 1));
		for (const py of fixtures.settings) same(resultOf(data, py), py, `${py.tenths / 10}%, coattailing ${py.coattailing}`);
	});

	// The page says "No change" when nobody's in, out or below the threshold with electorates, so that must be so.
	test(`${election}: if the same parties have seats, and all of them qualify, nothing changes`, () => {
		const actual = resultOf(data, ACTUAL), ids = (/** @type {any} */ r) => Object.keys(r.seats).sort();
		for (const settings of fixtures.settings) {
			const r = resultOf(data, settings);
			if (belowThreshold(data, settings).length || ids(r).join() !== ids(actual).join()) continue;
			assert.deepEqual(r.seats, actual.seats, `${settings.tenths / 10}%, coattailing ${settings.coattailing}`);
		}
	});

	test(`${election}: with no threshold, exactly the parties above the effective threshold have seats`, () => {
		const total = Object.values(data.votes).reduce((a, b) => a + b, 0), bar = effectiveThreshold(data);
		const seats = resultOf(data, { tenths: 0, coattailing: false }).seats;
		for (const [p, v] of Object.entries(data.votes)) assert.equal(p in seats, v / total >= bar || p in data.won, p);
	});
}

// Except without coattailing, if a party won an electorate with even less of the party vote (United Future in 2014,
// 0.22%): then it doesn't qualify, and the page doesn't say that it's the same.
test('a threshold below the effective threshold (0.1 to 0.4%) is the same as none', () => {
	for (const election of elections) {
		const data = read(`../src/lib/data/${election}.json`);
		assert.equal((100 * effectiveThreshold(data)).toFixed(1), '0.4', election);
		for (const coattailing of [true, false]) for (const tenths of [1, 2, 3, 4]) {
			assert.ok(tenths / 1000 < effectiveThreshold(data));
			if (belowThreshold(data, { tenths, coattailing }).length) {
				assert.ok(election === '2014' && !coattailing && tenths >= 3, `${election}: ${tenths}`);
				continue;
			}
			assert.deepEqual(resultOf(data, { tenths, coattailing }).seats, resultOf(data, { tenths: 0, coattailing }).seats, `${election}: ${tenths}`);
		}
	}
});

test('electorates won below the threshold come out of the 120, and are not overhang', () => {
	const data = read('../src/lib/data/2023.json'), off = { tenths: 50, coattailing: false };
	assert.deepEqual(belowThreshold(data, off), [['te-pati-maori', 6]]);
	assert.deepEqual(belowThreshold(data, ACTUAL), []);
	const r = resultOf(data, off);
	assert.equal(r.house, 120);
	assert.deepEqual(r.overhang_by_party, {});
	assert.deepEqual(r.seats['te-pati-maori'], { electorate: 6, list: 0, total: 6 });
});

test('overhang that comes out of the 120 without coat-tailing, at 5%', () => {
	const at = (/** @type {string} */ e, coattailing = false) => absorbedOverhang(read(`../src/lib/data/${e}.json`), { tenths: 50, coattailing });
	const expected = {
		2008: [['te-pati-maori', 5, 2]], 2011: [['te-pati-maori', 3, 1]], 2014: [['united-future', 1, 1]], 2017: [], 2020: [],
		2023: [['te-pati-maori', 6, 2]], 2026: [['te-pati-maori', 5, 4]]
	};
	for (const [e, x] of Object.entries(expected)) {
		assert.deepEqual(at(e).map((a) => [a.party, a.seats, a.overhang]), x, e);
		assert.deepEqual(at(e, true), [], e);
	}
	// Above the threshold, Te Pāti Māori's overhang in 2026 is still overhang.
	assert.deepEqual(absorbedOverhang(read('../src/lib/data/2026.json'), { tenths: 5, coattailing: false }), []);
});

test('what the page says other parties lose to that overhang, and keep as their own, adds up at every threshold', () => {
	for (const e of elections) {
		const data = read(`../src/lib/data/${e}.json`);
		for (let tenths = 0; tenths <= MAX_TENTHS; tenths++) {
			const off = { tenths, coattailing: false }, [absorbed, ...more] = absorbedOverhang(data, off);
			if (!absorbed) continue;
			const kept = extraOverhang(data, off), label = `${e}, ${tenths / 10}%`;
			assert.ok(!more.length && kept.length <= 1, `${label}: the page's wording is for one party of each`);
			if (e !== '2026') assert.deepEqual(kept, [], label);
			const others = (/** @type {any} */ r) => r.house - r.seats[absorbed.party].total;
			const lost = others(resultOf(data, { tenths, coattailing: true })) - others(resultOf(data, off));
			assert.equal(lost, absorbed.overhang - (kept[0]?.extra ?? 0), label);
		}
	}
});

test('links', () => {
	const settings = { tenths: 35, coattailing: false };
	assert.equal(formatHash('2023', settings), '#election=2023&threshold=3.5&coattailing=off');
	assert.deepEqual(parseHash(formatHash('2023', settings), elections), { election: '2023', ...settings });
	assert.deepEqual(parseHash('#threshold=0', elections), { tenths: 0 });
	assert.deepEqual(parseHash('#threshold=99&election=1999&coattailing=maybe', elections), { tenths: MAX_TENTHS });
	assert.deepEqual(parseHash('', elections), {});
});
