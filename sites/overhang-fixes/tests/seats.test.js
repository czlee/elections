// Checks src/lib/seats.js against scripts/overhang-fixes/fixes.py: every House size on the slider,
// random single-vote electorate choices, and the presets. The fixtures and the site data come from
// fixes.py; rerun it (and this) after changing either side. Run with `npm test`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { outcome, singleVote, presetModes, actualInputs } from '../src/lib/seats.js';

const read = (/** @type {string} */ path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf-8'));
const elections = readdirSync(new URL('fixtures/', import.meta.url)).map((f) => f.replace(/\.json$/, ''));

/** Python rounds what it writes; compare to that many places. */
const close = (/** @type {number} */ a, /** @type {number} */ b, digits = 4) =>
	Math.abs(a - b) <= 0.5 * 10 ** -digits + 1e-9;

function same(/** @type {any} */ js, /** @type {any} */ py, /** @type {string} */ label) {
	for (const key of ['house', 'extra', 'overhang', 'overhang_by_party', 'seats', 'other_seats', 'entitlement',
		'qualified', 'votes', 'other_votes', 'majority']) {
		assert.deepEqual(js[key], py[key], `${label}: ${key}`);
	}
	for (const b of Object.keys(py.blocs)) {
		assert.equal(js.blocs[b].votes, py.blocs[b].votes, `${label}: ${b} bloc votes`);
		assert.ok(close(js.blocs[b].seats, py.blocs[b].seats, 6), `${label}: ${b} bloc seats`);
	}
	assert.ok(close(js.gallagher, py.gallagher), `${label}: Gallagher ${js.gallagher} vs ${py.gallagher}`);
	assert.ok(close(js.bloc_gallagher, py.bloc_gallagher), `${label}: bloc Gallagher ${js.bloc_gallagher} vs ${py.bloc_gallagher}`);
}

for (const election of elections) {
	const fixtures = read(`fixtures/${election}.json`);
	const data = read(`../src/lib/data/${election}.json`);

	test(`${election}: actual inputs`, () => {
		assert.deepEqual(actualInputs(data), fixtures.inputs);
	});

	test(`${election}: every House size on the slider`, () => {
		const { votes, won, other } = fixtures.inputs;
		for (const [n, py] of Object.entries(fixtures.sizes)) {
			same(outcome({ votes, won, other, blocs: data.blocs, totalSeats: Number(n) }), py, `${n} seats`);
		}
	});

	test(`${election}: random single-vote choices`, () => {
		for (const [i, py] of fixtures.single_vote.entries()) {
			same(singleVote(data, py.candidate_mode).result, py, `case ${i}`);
		}
	});

	test(`${election}: single-vote presets`, () => {
		for (const [k, py] of Object.entries(data.fixes.single_vote.presets)) {
			const modes = presetModes(data, k);
			assert.deepEqual([...modes].sort((a, b) => a - b), py.candidate_mode, `${k}: electorates`);
			const js = singleVote(data, modes);
			same(js.result, py.result, `preset ${k}`);
			assert.deepEqual(js.flips, py.flips, `preset ${k}: flips`);
		}
	});
}
