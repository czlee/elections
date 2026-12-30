import { shortName } from '$common/parties.js';

/** The data (from scripts/threshold/threshold.py) for every election, keyed by its directory name. */
const files = /** @type {Record<string, any>} */ (
	import.meta.glob('./data/*.json', { eager: true, import: 'default' })
);
export const DATA = Object.fromEntries(
	Object.entries(files).map(([path, d]) => [path.replace(/^.*\/(.*)\.json$/, '$1'), d])
);
/** Every election, newest first. */
export const ELECTIONS = Object.keys(DATA).sort().reverse();

/** A function giving a party's name for tables and charts, as it was called at the election. */
export const namer = (/** @type {string} */ election) => (/** @type {string} */ id) => shortName(id, undefined, election);

/** The blocs to show for a result, left to right: "unaligned" and "other" only if they have seats. */
export const blocsOf = (/** @type {any} */ result) =>
	['left', 'unaligned', 'right', 'other'].filter((b) => b === 'left' || b === 'right' || result.blocs[b].seats);

/** The bloc with a majority on its own: "left", "right" or null. */
export const majorityBloc = (/** @type {any} */ result) =>
	['left', 'right'].find((b) => result.blocs[b].seats >= result.majority) ?? null;

/** A result's seats, and names for them, as the Parliament chart takes them. */
export function chart(/** @type {any} */ result, /** @type {string} */ election) {
	const name = namer(election);
	return { seats: result.seats, names: Object.fromEntries(Object.keys(result.seats).map((p) => [p, name(p)])) };
}

/** "A, B and C" */
export const listJoin = (/** @type {string[]} */ xs) =>
	xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`;
