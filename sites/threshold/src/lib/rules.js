// What the page's two controls do to an election: the threshold, in tenths of a percentage point (so that
// it's a whole number), and coattailing. `npm test` checks this against scripts/threshold/threshold.py, for every
// setting. Plain JavaScript with a relative import, so that Node can run the tests without a build.
import { BASE, outcome, qualified, quotientsOf } from '../../../common/seats.js';

/** The highest threshold on the slider: 10%. */
export const MAX_TENTHS = 100;
/** The actual rules. */
export const ACTUAL = { tenths: 50, coattailing: true };

/**
 * @param {any} data an election's data file
 * @param {{tenths: number, coattailing: boolean}} settings
 */
export const resultOf = (data, { tenths, coattailing }) =>
	outcome({ ...data, rules: { threshold: tenths / 1000, coattailing } });

/** Total party votes. */
export const totalVotes = (/** @type {any} */ data) =>
	/** @type {number[]} */ (Object.values(data.votes)).reduce((a, b) => a + b, 0);

/** The effective threshold: the share of the party vote (0–1) that it takes to win a seat with no threshold. */
export function effectiveThreshold(/** @type {any} */ data) {
	const { quotients, toAllocate } = quotientsOf(data.votes, data.won, data.other, BASE, { threshold: 0 });
	return quotients[toAllocate - 1].q / totalVotes(data);
}

/** The parties that won electorates but don't qualify, with how many they won. (Only without coattailing.) */
export function belowThreshold(/** @type {any} */ data, /** @type {{tenths: number, coattailing: boolean}} */ { tenths, coattailing }) {
	const q = qualified(data.votes, data.won, { threshold: tenths / 1000, coattailing });
	return /** @type {[string, number][]} */ (Object.entries(data.won)).filter(([p]) => !q.includes(p));
}

/**
 * The parties that have as many seats as in the election's result, but some of those were overhang then, and now
 * all of them come out of the 120: they're below the threshold, without coat-tailing. With their seats, and how
 * many were overhang.
 * @param {any} data
 * @param {{tenths: number, coattailing: boolean}} settings
 */
export function absorbedOverhang(data, settings) {
	const actual = resultOf(data, ACTUAL);
	return belowThreshold(data, settings)
		.map(([party, seats]) => ({ party, seats, overhang: actual.overhang_by_party[party] ?? 0 }))
		.filter((x) => x.overhang && x.seats === actual.seats[x.party].total);
}

/**
 * The parties with more overhang without coat-tailing than with it, at the same threshold, and how many more seats:
 * fewer seats are left to allocate, so their share of them shrinks, but they keep their electorates.
 * @param {any} data
 * @param {{tenths: number, coattailing: boolean}} settings
 */
export function extraOverhang(data, settings) {
	const before = resultOf(data, { ...settings, coattailing: true }).overhang_by_party;
	return Object.entries(resultOf(data, settings).overhang_by_party)
		.map(([party, n]) => ({ party, extra: n - (before[party] ?? 0) }))
		.filter((x) => x.extra > 0);
}

/**
 * The settings and election in a link's hash, e.g. "#election=2023&threshold=3.5&coattailing=off". Whatever's
 * missing or invalid is left out of what this returns.
 * @param {string} hash
 * @param {string[]} elections
 */
export function parseHash(hash, elections) {
	const params = new URLSearchParams(hash.replace(/^#/, ''));
	/** @type {{election?: string, tenths?: number, coattailing?: boolean}} */
	const out = {};
	const election = params.get('election');
	if (election && elections.includes(election)) out.election = election;
	const threshold = params.get('threshold');
	if (threshold && /^\d+(\.\d+)?$/.test(threshold)) out.tenths = Math.min(MAX_TENTHS, Math.round(10 * Number(threshold)));
	const coattailing = params.get('coattailing');
	if (coattailing === 'on' || coattailing === 'off') out.coattailing = coattailing === 'on';
	return out;
}

/** The hash for a link to these settings. */
export const formatHash = (/** @type {string} */ election, /** @type {{tenths: number, coattailing: boolean}} */ { tenths, coattailing }) =>
	`#election=${election}&threshold=${tenths / 10}&coattailing=${coattailing ? 'on' : 'off'}`;
