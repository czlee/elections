// Snapshot tests for the horseshoe's geometry (horseshoe.js): every House size from 56 to 250, and
// real seat sets (with overhang marked, and compared with another result). Each case's seats,
// positions rounded to 1e-6, are reduced to a digest; a change to any seat anywhere fails the test
// and names the case.
//
//     node --test sites/common/tests/
//     UPDATE_SNAPSHOTS=1 node --test sites/common/tests/   rewrites the digests, keeping the inputs
//
// After a deliberate change, update and check that only the cases you meant to change did (git
// diff on the snapshot file).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { placeSeats } from '../horseshoe.js';

const SNAPSHOT = new URL('./horseshoe.snap.json', import.meta.url);
const snap = JSON.parse(fs.readFileSync(SNAPSHOT, 'utf8'));

/** n seats over eight parties (one not in any bloc), about half of them electorate seats. */
function synthetic(/** @type {number} */ n) {
	const shares = { labour: 0.3, green: 0.12, 'te-pati-maori': 0.03, top: 0.05, 'other-x': 0.02, 'nz-first': 0.08, act: 0.1, national: 0.3 };
	/** @type {Record<string, {total: number, electorate: number}>} */
	const seats = {};
	let left = n;
	Object.entries(shares).forEach(([p, share], i, all) => {
		const t = i === all.length - 1 ? left : Math.round(n * share);
		left -= t;
		seats[p] = { total: t, electorate: Math.floor(t * (p === 'te-pati-maori' ? 1 : 0.45)) };
	});
	return { seats };
}

const round = (/** @type {number} */ x) => Math.round(x * 1e6) / 1e6;

/** What the case draws, rounded, and a digest of it. */
function describe(/** @type {any} */ input) {
	const { total, geometry: g, dots } = placeSeats(input.seats, { compare: input.compare, mark: input.mark });
	const drawn = {
		total, width: round(g.width), height: round(g.height), cx: round(g.cx), cy: round(g.cy), leg: g.leg,
		dots: dots.map((d) => [round(d.x), round(d.y), d.party, d.electorate ? 1 : 0, d.marked ? 1 : 0])
	};
	return {
		digest: createHash('sha256').update(JSON.stringify(drawn)).digest('hex').slice(0, 16),
		summary: `${total} seats, ${round(g.width)} x ${round(g.height)}, ${dots.filter((d) => d.electorate).length} electorate, ${dots.filter((d) => d.marked).length} marked`
	};
}

const cases = {
	...Object.fromEntries(Array.from({ length: 250 - 56 + 1 }, (_, i) => [`size-${56 + i}`, synthetic(56 + i)])),
	...Object.fromEntries(Object.entries(snap.real).map(([k, v]) => [k, v.input]))
};

test('horseshoe geometry matches the snapshot', () => {
	const now = Object.fromEntries(Object.entries(cases).map(([k, input]) => [k, describe(input)]));
	if (process.env.UPDATE_SNAPSHOTS) {
		const out = {
			sizes: Object.fromEntries(Object.keys(cases).filter((k) => k.startsWith('size-')).map((k) => [k, now[k]])),
			real: Object.fromEntries(Object.entries(snap.real).map(([k, v]) => [k, { ...now[k], input: v.input }]))
		};
		// One case per line, so a git diff shows which cases changed.
		const section = (/** @type {Record<string, any>} */ o) =>
			`{\n${Object.entries(o).map(([k, v]) => `\t\t${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n')}\n\t}`;
		fs.writeFileSync(SNAPSHOT, `{\n\t"sizes": ${section(out.sizes)},\n\t"real": ${section(out.real)}\n}\n`);
		return;
	}
	const expected = { ...snap.sizes, ...snap.real };
	const differ = Object.keys(cases).filter((k) => expected[k]?.digest !== now[k].digest)
		.map((k) => `${k}: was ${expected[k]?.summary ?? 'missing'}, now ${now[k].summary}`);
	assert.deepEqual(differ, [], `${differ.length} cases differ from the snapshot`);
});
