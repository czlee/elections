// The Overhang Transfer in the browser, for the share slider on its page: the votes after the transfers,
// with one party's share set by hand, and the Sainte-Laguë seats they give. fixes.py is the authority.
import { entitlements, BASE } from './seats.js';

/**
 * The votes after the transfers, with party P's share of split votes set to f (and all the votes for
 * parties not in Parliament moved to it); every other party's transfer as fixes.py found it.
 * @param {any[]} transfers fixes.transfer.transfers
 * @param {Record<string, number>} votes party votes as cast
 * @param {string[]} qualified parties in Parliament (settled before anything moves)
 * @param {string} P @param {number} f
 * @returns {Record<string, number>} votes for the qualifying parties
 */
export function transferVotes(transfers, votes, qualified, P, f) {
	/** @type {Record<string, number>} */
	const v = Object.fromEntries(qualified.map((p) => [p, votes[p] ?? 0]));
	for (const x of transfers) {
		const split = /** @type {Record<string, number>} */ (x.split);
		const mine = x.party === P;
		const moved = mine ? Object.fromEntries(Object.entries(split).map(([q, n]) => [q, f * n])) : x.moved;
		const total = mine ? x.wasted + Object.values(moved).reduce((a, b) => a + /** @type {number} */ (b), 0) : x.total;
		v[x.party] += total;
		for (const [q, n] of Object.entries(moved)) v[q] -= /** @type {number} */ (n);
	}
	return v;
}

/**
 * Each qualifying party's Sainte-Laguë share of the House after the transfers, with P's share set to f.
 * Everyone qualifying stays in, whatever their vote after the transfer.
 * @param {any[]} transfers @param {Record<string, number>} votes @param {string[]} qualified
 * @param {number} other electorates won by candidates with no party list
 * @param {string} P @param {number} f
 */
export function transferEntitlements(transfers, votes, qualified, other, P, f) {
	const all = Object.fromEntries(qualified.map((p) => [p, 1]));
	return entitlements(transferVotes(transfers, votes, qualified, P, f), all, other, BASE);
}
