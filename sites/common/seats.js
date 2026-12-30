// Seat allocation and the Gallagher indices, for sites that work out results in the browser. A copy of
// scripts/seats.py and outcome() and gallagher() in scripts/overhang-fixes/fixes.py; each site's `npm test`
// checks it against cases written by its Python script. Plain JavaScript with no imports, so that Node
// can run the tests without a build.

export const BASE = 120;
export const THRESHOLD = 0.05;
/** The Gallagher group for candidates with no party list (and the bloc for every party in none). */
export const OTHER = 'other';
export const BLOC_ORDER = ['left', 'right', 'unaligned', 'other'];

export class TieError extends Error {}

const sum = (/** @type {number[]} */ xs) => xs.reduce((a, b) => a + b, 0);

/**
 * The rules for which parties qualify for a share of the seats. The defaults are the actual ones.
 * threshold: the share (0–1) of the party vote that qualifies a party.
 * coattailing: whether winning an electorate qualifies a party too. If not, a party below the threshold
 * keeps the electorates it won, but they come out of the total seats, like an independent's.
 * @typedef {{threshold?: number, coattailing?: boolean}} Rules
 */

/**
 * Parties that qualify for list seats: by default, 5% of the party vote, or an electorate.
 * @param {Record<string, number>} votes
 * @param {Record<string, number>} won
 * @param {Rules} [rules]
 */
export function qualified(votes, won, { threshold = THRESHOLD, coattailing = true } = {}) {
	const total = sum(Object.values(votes));
	return Object.keys(votes).filter((p) => votes[p] >= threshold * total || (coattailing && (won[p] ?? 0) > 0)).sort();
}

/**
 * The Sainte-Laguë quotients of the parties that qualify, highest first, and how many of them get a seat.
 * @param {Record<string, number>} votes
 * @param {Record<string, number>} won
 * @param {number} other
 * @param {number} totalSeats
 * @param {Rules} [rules]
 */
export function quotientsOf(votes, won, other, totalSeats, rules = {}) {
	const parties = qualified(votes, won, rules);
	let toAllocate = totalSeats - other;
	if (rules.coattailing === false) for (const p of Object.keys(won)) if (!parties.includes(p)) toAllocate -= won[p];
	// The same order as seats.py: quotient, then party id, then seat number, all highest first.
	const quotients = [];
	for (const p of parties) {
		for (let s = 0; s < toAllocate; s++) quotients.push({ q: votes[p] / (2 * s + 1), p, s });
	}
	quotients.sort((a, b) => b.q - a.q || (a.p < b.p ? 1 : a.p > b.p ? -1 : 0) || b.s - a.s);
	return { quotients, toAllocate };
}

/**
 * Each party's Sainte-Laguë seats out of totalSeats, before overhang. Throws TieError on a tie for the
 * last seat (which the Act settles by lot).
 * @param {Record<string, number>} votes
 * @param {Record<string, number>} won
 * @param {number} other electorates won by candidates with no party list
 * @param {number} totalSeats
 * @param {Rules} [rules]
 * @returns {Record<string, number>}
 */
export function entitlements(votes, won, other, totalSeats, rules = {}) {
	const { quotients, toAllocate } = quotientsOf(votes, won, other, totalSeats, rules);
	if (quotients.length > toAllocate && quotients[toAllocate - 1].q === quotients[toAllocate].q)
		throw new TieError(`tie for the last seat (${totalSeats} seats)`);
	/** @type {Record<string, number>} */
	const ent = {};
	for (const { p } of quotients.slice(0, toAllocate)) ent[p] = (ent[p] ?? 0) + 1;
	return ent;
}

/**
 * Gallagher index and its working: sqrt(sum of (vote% − seat%)² / 2).
 * @param {Record<string, number>} votes
 * @param {Record<string, number>} seats can be fractional (weighted votes)
 * @param {string[]} [order] the groups in order, else by votes, highest first
 */
export function gallagher(votes, seats, order) {
	const V = sum(Object.values(votes)), S = sum(Object.values(seats));
	const groups = order ?? [...new Set([...Object.keys(votes), ...Object.keys(seats)])]
		.sort((a, b) => (votes[b] ?? 0) - (votes[a] ?? 0) || (a < b ? -1 : a > b ? 1 : 0));
	const rows = [];
	let total = 0;
	for (const group of groups) {
		const v = (100 * (votes[group] ?? 0)) / V, s = (100 * (seats[group] ?? 0)) / S;
		if (v === 0 && s === 0) continue;
		total += (v - s) ** 2;
		rows.push({ group, vote_pct: v, seat_pct: s, diff: s - v, squared: (v - s) ** 2 });
	}
	return { index: Math.sqrt(total / 2), rows };
}

/**
 * A result as the pages show it (the same shape as fixes.py's outcome(), without its rounding).
 * @param {{votes: Record<string, number>, won: Record<string, number>, other: number,
 *   blocs: Record<string, string[]>, totalSeats?: number, otherVotes?: number, rules?: Rules}} args
 */
export function outcome({ votes, won, other, blocs, totalSeats = BASE, otherVotes = 0, rules = {} }) {
	const ent = entitlements(votes, won, other, totalSeats, rules);
	const parties = qualified(votes, won, rules);
	/** @type {Record<string, {electorate: number, list: number, total: number}>} */
	const seats = {};
	for (const p of [...new Set([...Object.keys(votes), ...Object.keys(won)])].sort()) {
		const e = won[p] ?? 0, total = Math.max(ent[p] ?? 0, e);
		if (total) seats[p] = { electorate: e, list: total - e, total };
	}
	/** @type {Record<string, number>} */
	const overhangBy = {};
	for (const p of Object.keys(won)) {
		// Without coattailing, electorates won below the threshold came out of the total, so they aren't overhang.
		if (rules.coattailing === false && !parties.includes(p)) continue;
		if (won[p] > (ent[p] ?? 0)) overhangBy[p] = won[p] - (ent[p] ?? 0);
	}
	const house = sum(Object.values(seats).map((s) => s.total)) + other;

	/** @type {Record<string, number>} */
	const effective = Object.fromEntries(Object.entries(seats).map(([p, s]) => [p, s.total]));
	if (other) effective[OTHER] = other;
	const allVotes = { ...votes };
	if (otherVotes) allVotes[OTHER] = otherVotes;
	const g = gallagher(allVotes, effective);
	const bloc = blocOf(blocs);
	/** @type {Record<string, number>} */
	const blocVotes = {};
	/** @type {Record<string, number>} */
	const blocSeats = {};
	for (const [p, v] of Object.entries(allVotes)) blocVotes[bloc(p)] = (blocVotes[bloc(p)] ?? 0) + v;
	for (const [p, s] of Object.entries(effective)) blocSeats[bloc(p)] = (blocSeats[bloc(p)] ?? 0) + s;
	const bg = gallagher(blocVotes, blocSeats, BLOC_ORDER);
	return {
		house, votes_in_house: house, majority: Math.floor(house / 2) + 1, extra: house - BASE,
		overhang: sum(Object.values(overhangBy)), overhang_by_party: overhangBy, seats, other_seats: other,
		entitlement: ent, qualified: parties,
		votes: Object.fromEntries(Object.entries(votes).filter(([, v]) => v).sort(([a], [b]) => (a < b ? -1 : 1))),
		other_votes: otherVotes,
		blocs: Object.fromEntries(BLOC_ORDER.map((b) => [b, { votes: blocVotes[b] ?? 0, seats: blocSeats[b] ?? 0 }])),
		gallagher: g.index, bloc_gallagher: bg.index, gallagher_rows: g.rows, bloc_gallagher_rows: bg.rows
	};
}

/** A function from party id to bloc ("other" for a party in no bloc, and for OTHER). */
export function blocOf(/** @type {Record<string, string[]>} */ blocs) {
	return (/** @type {string} */ p) => Object.keys(blocs).find((b) => blocs[b].includes(p)) ?? 'other';
}
