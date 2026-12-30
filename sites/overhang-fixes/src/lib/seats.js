// Seat allocation and the Gallagher indices, for what the page works out as you use it: the House
// size slider and the single-vote electorate choices. A copy of scripts/seats.py and
// scripts/overhang-fixes/fixes.py (outcome(), single_vote(), gallagher()); `npm test` checks it
// against the cases fixes.py writes to tests/fixtures/. Plain JavaScript with no imports, so that
// Node can run the tests without a build.

export const BASE = 120;
export const THRESHOLD = 0.05;
/** The Gallagher group for candidates with no party list (and the bloc for every party in none). */
export const OTHER = 'other';
export const BLOC_ORDER = ['left', 'right', 'unaligned', 'other'];

export class TieError extends Error {}

const sum = (/** @type {number[]} */ xs) => xs.reduce((a, b) => a + b, 0);

/**
 * Parties that qualify for list seats: 5% of the party vote, or an electorate.
 * @param {Record<string, number>} votes
 * @param {Record<string, number>} won
 */
export function qualified(votes, won) {
	const total = sum(Object.values(votes));
	return Object.keys(votes).filter((p) => votes[p] >= THRESHOLD * total || (won[p] ?? 0) > 0).sort();
}

/**
 * Each party's Sainte-Laguë seats out of totalSeats, before overhang. Throws TieError on a tie for the
 * last seat (which the Act settles by lot).
 * @param {Record<string, number>} votes
 * @param {Record<string, number>} won
 * @param {number} other electorates won by candidates with no party list
 * @param {number} totalSeats
 * @returns {Record<string, number>}
 */
export function entitlements(votes, won, other, totalSeats) {
	const toAllocate = totalSeats - other;
	// The same order as seats.py: quotient, then party id, then seat number, all highest first.
	const quotients = [];
	for (const p of qualified(votes, won)) {
		for (let s = 0; s < toAllocate; s++) quotients.push({ q: votes[p] / (2 * s + 1), p, s });
	}
	quotients.sort((a, b) => b.q - a.q || (a.p < b.p ? 1 : a.p > b.p ? -1 : 0) || b.s - a.s);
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
 *   blocs: Record<string, string[]>, totalSeats?: number, otherVotes?: number}} args
 */
export function outcome({ votes, won, other, blocs, totalSeats = BASE, otherVotes = 0 }) {
	const ent = entitlements(votes, won, other, totalSeats);
	/** @type {Record<string, {electorate: number, list: number, total: number}>} */
	const seats = {};
	for (const p of [...new Set([...Object.keys(votes), ...Object.keys(won)])].sort()) {
		const e = won[p] ?? 0, total = Math.max(ent[p] ?? 0, e);
		if (total) seats[p] = { electorate: e, list: total - e, total };
	}
	/** @type {Record<string, number>} */
	const overhangBy = {};
	for (const p of Object.keys(won)) if (won[p] > (ent[p] ?? 0)) overhangBy[p] = won[p] - (ent[p] ?? 0);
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
		entitlement: ent, qualified: qualified(votes, won),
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

/** The electorates that elected someone: all but any whose election was cancelled. */
export const contested = (/** @type {any} */ data) => data.electorates.filter((/** @type {any} */ e) => !e.cancelled);

/** National party votes, electorates won by list parties, and electorates won by others. */
export function actualInputs(/** @type {any} */ data) {
	/** @type {Record<string, number>} */
	const votes = {};
	/** @type {Record<string, number>} */
	const won = {};
	let other = 0;
	for (const e of data.electorates) {
		for (const [p, v] of Object.entries(e.party)) votes[p] = (votes[p] ?? 0) + /** @type {number} */ (v);
		if (e.cancelled) continue;
		if (e.winner === null) other++;
		else won[e.winner] = (won[e.winner] ?? 0) + 1;
	}
	return { votes, won, other };
}

/**
 * Single-vote MMP: the electorates in `candidateMode` (ids) vote as they did in the electorate vote,
 * the rest as they did in the party vote. An electorate whose election was cancelled counts its party
 * votes, and elects no one. Throws TieError on a tie for an electorate or the last seat.
 * @param {any} data the site data for an election
 * @param {Iterable<number>} candidateMode
 */
export function singleVote(data, candidateMode) {
	const mode = new Set(candidateMode);
	/** @type {Record<string, number>} */
	const votes = {};
	/** @type {Record<string, number>} */
	const won = {};
	for (const e of data.electorates) for (const p of Object.keys(e.party)) votes[p] = 0;
	let other = 0, otherVotes = 0;
	const flips = [], winners = /** @type {Record<number, {party: string | null, margin: number}>} */ ({});
	for (const e of data.electorates) {
		/** @type {Map<string, number>} keyed by party, or "~name" for a candidate with no party list */
		const tally = new Map();
		if (mode.has(e.id)) {
			for (const c of e.candidates) {
				const key = c.party ?? '~' + c.name;
				tally.set(key, (tally.get(key) ?? 0) + c.votes);
				if (c.party) votes[c.party] += c.votes;
				else otherVotes += c.votes;
			}
		} else {
			for (const [p, v] of Object.entries(e.party)) {
				tally.set(p, /** @type {number} */ (v));
				votes[p] += /** @type {number} */ (v);
			}
		}
		if (e.cancelled) continue;
		const ranked = [...tally].sort((a, b) => b[1] - a[1]);
		if (ranked.length > 1 && ranked[0][1] === ranked[1][1]) throw new TieError(`${e.name}: tie for first`);
		const key = ranked[0][0];
		const winner = key.startsWith('~') ? null : key;
		if (winner === null) other++;
		else won[winner] = (won[winner] ?? 0) + 1;
		const margin = ranked.length > 1 ? ranked[0][1] - ranked[1][1] : ranked[0][1];
		winners[e.id] = { party: winner, margin };
		if (winner !== e.winner) {
			flips.push({
				id: e.id, name: e.name, from: e.winner, to: winner, margin,
				mode: mode.has(e.id) ? 'candidate' : 'party',
				no_candidate: winner !== null && !e.candidates.some((/** @type {any} */ c) => c.party === winner)
			});
		}
	}
	return { flips, winners, result: outcome({ votes, won, other, blocs: data.blocs, otherVotes }) };
}

/** The electorates (ids) in candidate mode for a single-vote preset, as in fixes.py. */
export function presetModes(/** @type {any} */ data, /** @type {string} */ preset) {
	const es = contested(data);
	if (preset === 'A') return es.map((/** @type {any} */ e) => e.id);
	if (preset === 'B') return es.filter((/** @type {any} */ e) => e.maori).map((/** @type {any} */ e) => e.id);
	if (preset === 'C') return es.filter((/** @type {any} */ e) => !data.major.includes(e.winner)).map((/** @type {any} */ e) => e.id);
	if (preset === 'D') return [];
	throw new Error(`no preset ${preset}`);
}
