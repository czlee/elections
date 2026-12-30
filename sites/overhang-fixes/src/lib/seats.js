// Results for what the page works out as you use it: the House size slider and the single-vote electorate
// choices. The seat allocation itself is in $common/seats.js; single_vote() here is a copy of
// scripts/overhang-fixes/fixes.py's. `npm test` checks both against the cases fixes.py writes to
// tests/fixtures/. Plain JavaScript with a relative import, so that Node can run the tests without a build.
import { outcome, TieError } from '../../../common/seats.js';

export * from '../../../common/seats.js';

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
