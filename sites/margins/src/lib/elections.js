import { shortName } from '$common/parties.js';

/** The data (margins.json from scripts/margins/margins.py) for every election, keyed by its directory name. */
const files = /** @type {Record<string, any>} */ (
	import.meta.glob('./data/*.json', { eager: true, import: 'default' })
);

/** @type {Record<string, any>} */
export const DATA = Object.fromEntries(
	Object.entries(files).map(([path, d]) => [path.replace(/^.*\/(.*)\.json$/, '$1'), withNames(d)])
);

/**
 * margins.json has party ids only (and "party", the official name); fill in the short names the pages
 * show, as the parties were called at that election, from sites/common/data/parties.json. An independent (null id) is shown by its "party".
 * @param {any} d
 */
function withNames(d) {
	const named = (/** @type {any} */ p) => { p.name = shortName(p.id, p.party, d.election); };
	const houses = [d.house, ...d.parties.flatMap((/** @type {any} */ p) => [p.gain, p.lose, p.threshold].map((s) => s?.house))];
	for (const h of houses) h?.parties.forEach(named);
	d.parties.forEach(named);
	d.ladder.forEach(named);
	for (const e of d.electorates) {
		e.winner_party_name = shortName(e.winner_party_id, e.winner_party, d.election);
		e.runner_up_party_name = shortName(e.runner_up_party_id, e.runner_up_party, d.election);
	}
	return d;
}

/** Election pages, oldest first. A "-prelim" directory is that election's preliminary count. */
export const ELECTIONS = Object.keys(DATA)
	.sort()
	.map((id) => {
		const year = id.slice(0, 4);
		const prelim = id.endsWith('-prelim');
		const official = `https://www.electionresults.govt.nz/electionresults_${year}${prelim ? '_preliminary' : ''}/`;
		return { id, year, prelim, label: prelim ? `${year} (preliminary)` : year, official };
	});

/** The Electoral Commission's page for an electorate (by its id), under an election's official results site. */
export const electorateUrl = (/** @type {string} */ official, /** @type {number} */ id) =>
	`${official}electorate-details-${String(id).padStart(2, '0')}.html`;

/** The election the home page shows (at `/`, so it has no page of its own at `/<id>/`). */
export const DEFAULT_ID = '2026';

/** The elections with a page at `/<id>/`: all but the default. */
export const OTHER_ELECTIONS = ELECTIONS.filter((e) => e.id !== DEFAULT_ID);

/** An election's page path. */
export const electionPath = (/** @type {string} */ id) => (id === DEFAULT_ID ? '/' : `/${id}/`);

/**
 * The parties in each bloc, for the Parliament chart, in elections where they weren't today's (undefined for the
 * rest). NZ First was unaligned in 2017. Keep these the same as BLOCS in scripts/overhang-fixes/fixes.py.
 */
export const blocsOf = (/** @type {string} */ election) =>
	/** @type {Record<string, {left: string[], right: string[]}>} */ ({
		2017: { left: ['labour', 'green'], right: ['national', 'act'] }
	})[election.slice(0, 4)];

/** A party's key for colours and seat charts: its party_id, or "independent" for no party. */
export const partyKey = (/** @type {{id?: string | null}} */ p) => p.id ?? 'independent';

/**
 * A House (from margins.json) as the Parliament chart takes it: seats by party key.
 * @param {{parties: any[], other_electorates: number}} house
 */
export function seatsOf(house) {
	/** @type {Record<string, {total: number, electorate: number}>} */
	const seats = {};
	for (const p of house.parties) seats[partyKey(p)] = { total: p.seats, electorate: p.electorates };
	if (house.other_electorates) seats.independent = { total: house.other_electorates, electorate: house.other_electorates };
	return seats;
}
