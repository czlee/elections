// Checks the browser's Overhang Transfer (src/lib/transfer.js) against fixes.py. Run with `npm test`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { transferEntitlements } from '../src/lib/transfer.js';

const DATA = new URL('../src/lib/data/', import.meta.url);

for (const file of readdirSync(DATA)) {
	const data = JSON.parse(readFileSync(new URL(file, DATA), 'utf-8'));
	const t = data.fixes.transfer;
	const r = t.result;

	for (const x of t.transfers.filter((/** @type {any} */ x) => x.covered)) {
		const S = Object.values(x.split).reduce((a, b) => a + /** @type {number} */ (b), 0);
		const ent = (/** @type {number} */ f) => transferEntitlements(t.transfers, r.votes, r.qualified, r.other_seats, x.party, f);

		test(`${data.election}: at f, ${x.party} gets the seats fixes.py found`, () => {
			assert.deepEqual(ent(x.f), r.entitlement);
		});

		test(`${data.election}: a vote less, ${x.party} is a seat short`, () => {
			assert.equal(ent(x.f - 1 / S)[x.party], x.electorates - 1);
		});
	}
}
