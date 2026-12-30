// Build-time data access, for server load functions only, so each
// prerendered page gets just the data it needs.
import nationalData from '../data/national.json';
import electorateData from '../data/electorates.json';
import { shortName } from '$common/parties.js';

/**
 * The data has party ids only; names come from sites/common/data/parties.json, or for the parties
 * that aren't in it (small ones, and Tākuta Ferris), from the data's extra_names.
 * @type {any}
 */
export const national = {
	...nationalData,
	parties: nationalData.parties.map((/** @type {string} */ id) => ({
		id,
		short: shortName(id, /** @type {Record<string, string>} */ (nationalData.extra_names)[id])
	}))
};
/** @type {any[]} */
export const electorates = electorateData;

/** One row per general electorate, for the landing page's map and the list. */
export function summaries() {
	return electorates.map((e) => {
		const byParty = (/** @type {string | null} */ p) => e.candidates.find((/** @type {any} */ c) => c.party === p);
		const top = e.candidates; // sorted by new total
		const countedSorted = e.candidates.toSorted((/** @type {any} */ a, /** @type {any} */ b) => b.counted - a.counted);
		return {
			slug: e.slug, name: e.name, flips: e.flips,
			counted_winner: countedSorted[0].candidate, counted_winner_party: countedSorted[0].party,
			counted_second: countedSorted[1].candidate, counted_second_party: countedSorted[1].party,
			counted_margin: e.margin_counted, counted_margin_pct: e.margin_counted_pct,
			winner: top[0].candidate, winner_party: top[0].party,
			second: top[1].candidate, second_party: top[1].party,
			margin: e.margin_new, margin_pct: e.margin_new_pct,
			added_total: e.added_total, tpm_votes: e.tpm_votes, breakeven: e.labour_breakeven,
			labour: byParty('labour')?.candidate ?? null
		};
	});
}
