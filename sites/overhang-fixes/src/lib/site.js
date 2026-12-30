import { shortName } from '$common/parties.js';

/** The data (from scripts/overhang-fixes/fixes.py) for every election, keyed by its directory name. */
const files = /** @type {Record<string, any>} */ (
	import.meta.glob('./data/*.json', { eager: true, import: 'default' })
);
export const DATA = Object.fromEntries(
	Object.entries(files).map(([path, d]) => [path.replace(/^.*\/(.*)\.json$/, '$1'), d])
);

/** The election shown at `/`. */
export const DEFAULT_ID = '2026';
/** Every election, oldest first. */
export const ELECTIONS = Object.keys(DATA).sort();
/** The elections with pages under `/<id>/`: all but the default. */
export const OTHER_ELECTIONS = ELECTIONS.filter((id) => id !== DEFAULT_ID);
/** The path of an election's page: `path` is its path for the default election, e.g. "/bigger-house/". */
export const electionPath = (/** @type {string} */ id, /** @type {string} */ path) => (id === DEFAULT_ID ? path : `/${id}${path}`);

/** The fixes, in menu order. `slug` is the page's path. */
export const FIXES = [
	{ slug: 'bigger-house', title: 'A bigger House', nav: 'Bigger House' },
	{ slug: 'balancing-seats', title: 'Balancing seats', nav: 'Balancing seats' },
	{ slug: 'party-vote-coverage', title: 'Party vote coverage', nav: 'Party vote coverage' },
	{ slug: 'weighted-votes', title: 'Weighted MP votes', nav: 'Weighted votes' },
	{ slug: 'single-vote', title: 'Single-vote MMP', nav: 'Single vote' },
	{ slug: 'overhang-transfer', title: 'Overhang transfer', nav: 'Overhang transfer' }
];

/** The fixes that change something even in an election with no overhang. */
const ALWAYS = ['bigger-house', 'single-vote'];
/**
 * The fixes with a page for an election: all of them if it had overhang. Without any, the others would leave the
 * result exactly as it was, so the home page shows them with no link.
 */
export const fixesOf = (/** @type {string} */ id) =>
	FIXES.filter((f) => DATA[id].fixes.actual.result.overhang > 0 || ALWAYS.includes(f.slug));
/** The elections with a page for a fix, as an og.png endpoint's entries() returns them. */
export const entriesFor = (/** @type {string} */ slug) =>
	ELECTIONS.filter((id) => fixesOf(id).some((f) => f.slug === slug))
		.map((id) => ({ election: id === DEFAULT_ID ? undefined : id }));

export const PRESETS = /** @type {const} */ (['A', 'B', 'C', 'D']);
/** What each single-vote preset assumes: in a few words, and in full (a line for each group of electorates). */
export const PRESET_TEXT = {
	A: { short: 'Electorate vote everywhere', long: ['Voters in all electorates vote as they did in the electorate vote.'] },
	B: {
		short: 'Electorate vote in Māori electorates',
		long: [
			'Voters in Māori electorates vote as they did in the electorate vote.',
			'Voters in general electorates vote as they did in the party vote.'
		]
	},
	C: {
		short: 'Electorate vote where a minor party won',
		long: [
			'Voters in electorates won by a minor party vote as they did in the electorate vote.',
			'Voters in electorates won by National or Labour vote as they did in the party vote.'
		]
	},
	D: { short: 'Party vote everywhere', long: ['Voters in all electorates vote as they did in the party vote.'] }
};

/**
 * Whether single-vote presets A and D get a warning that they're unrealistic. Not in 2017: hardly anything
 * changes under either (only ACT's one seat, under D), so there's no misleading result to warn about.
 */
export const warnsUnrealistic = (/** @type {string} */ id) => id !== '2017';

/**
 * A function giving a party's name for tables and charts, as it was called at the election ("Māori Party" in 2017);
 * "Other" for the group of candidates with no party list.
 */
export const namer = (/** @type {string} */ election) => (/** @type {string | null} */ id) =>
	id === null || id === 'other' ? 'Other' : shortName(id, undefined, election);

/** An election's blocs in the House's order, left to right: not every election has an unaligned one. */
export const blocsOf = (/** @type {any} */ data) => ['left', 'unaligned', 'right'].filter((b) => data.blocs[b]);

/** Bloc names, for tables. */
export const BLOC_NAMES = /** @type {Record<string, string>} */ ({
	left: 'Left bloc', right: 'Right bloc', unaligned: 'Unaligned', other: 'Other'
});

/**
 * A result's seats as the Parliament chart takes them, and the names it shows.
 * @param {any} result
 * @param {string} election
 */
export function chart(result, election) {
	const name = namer(election);
	/** @type {Record<string, {total: number, electorate: number}>} */
	const seats = {};
	for (const [p, s] of Object.entries(result.seats)) seats[p] = { total: s.total, electorate: s.electorate };
	if (result.other_seats) seats.independent = { total: result.other_seats, electorate: result.other_seats };
	const names = Object.fromEntries(Object.keys(seats).map((p) => [p, p === 'independent' ? 'Independent' : name(p)]));
	return { seats, names };
}

/** The parties a page lists: those with seats in either result, or 1% of the vote, largest actual vote first. */
export function partiesOf(/** @type {any} */ result, /** @type {any} */ actual) {
	const ids = new Set();
	for (const r of [result, actual]) {
		const total = Object.values(r.votes).reduce((a, b) => a + /** @type {number} */ (b), 0) + r.other_votes;
		for (const p of Object.keys(r.seats)) ids.add(p);
		for (const [p, v] of Object.entries(r.votes)) if (/** @type {number} */ (v) >= 0.01 * total) ids.add(p);
	}
	return [...ids].sort((a, b) => (actual.votes[b] ?? 0) - (actual.votes[a] ?? 0));
}

/** "A, B and C" */
export const listJoin = (/** @type {string[]} */ xs) =>
	xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`;
