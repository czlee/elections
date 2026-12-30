// Party colours, validated with the dataviz palette validator in the order
// they sit next to each other round the horseshoe chart (Labour, Green, TPM,
// TOP, NZ First, ACT, National). NZ First is charcoal (light grey in dark
// mode): a neutral, so it fails the lightness band and chroma floor by design
// and is always labelled; in dark mode it's in the CVD warning band against
// TOP. ACT is pink. Colours are CSS variables (see parties.css) so that dark mode
// gets its own steps.
//
// The parties with colours are those that, in some election the sites cover, entered Parliament or would have had at
// least two seats with no threshold (see the threshold site); every other party is a light grey (dark, in dark mode).
// The Conservatives' is a lighter sky blue than their own, which is too close to TOP's (and, in dark mode, National's)
// to tell apart. Mana's own dark red is too close to Te Pāti Māori's, which it's next to in 2011, so it's moved round to
// rust; Internet Mana shares it. United Future's purple is lighter than their own, to stand out from NZ First's
// charcoal. The Progressives' own colour was grey, so theirs is a grey midway between NZ First's and the other parties'.
//
// Party names come from data/parties.json, which scripts/parties.py writes from
// scripts/party_names.toml (every site export rewrites it). The sites' data has
// party ids only, and each site's data loader fills in names from here. A renamed party has its
// current name unless you ask for an election's (see party()).
import table from './data/parties.json';

/** Parties in horseshoe order, left to right. */
export const HOUSE_ORDER = ['labour', 'green', 'te-pati-maori', 'top', 'nz-first', 'act', 'national'];
/** The parties with a colour in parties.css. The rest share --party-other. */
export const COLOURED = [...HOUSE_ORDER, 'conservative', 'mana', 'internet-mana', 'united-future', 'progressive'];

/** @param {string | null | undefined} party */
export const colour = (party) =>
	party && COLOURED.includes(party) ? `var(--party-${party})` : 'var(--party-other)';

/**
 * @typedef {{id: string | null, short: string, plural?: boolean, prose?: string, adjective?: string}} Party
 * short: the name in tables, charts and legends ("Green"). plural: whether short is a plural noun.
 * prose: the name in running text, if not short. adjective: the name before a noun, if not short.
 */

/**
 * A party's display record, by id. A party that isn't in party_names.toml gets `fallback` (or its
 * id) as its name, as does a null id (an independent: pass the name to show).
 * @param {string | null | undefined} id
 * @param {string} [fallback]
 * @param {string} [election] e.g. "2017": the party's name at that election, if it's been renamed since
 * @returns {Party}
 */
export function party(id, fallback, election) {
	const entry = id ? /** @type {Record<string, Omit<Party, 'id'> & {former?: (Omit<Party, 'id'> & {years: string[]})[]}>} */ (table)[id] : undefined;
	if (!entry) return { id: id ?? null, short: fallback ?? id ?? 'Independent' };
	const year = election?.slice(0, 4);
	const { short, plural, prose, adjective } = entry.former?.find((f) => year && f.years.includes(year)) ?? entry;
	return { id: id ?? null, short, plural, prose, adjective };
}

/**
 * A party's short name, by id (see party()).
 * @param {string | null | undefined} id
 * @param {string} [fallback]
 * @param {string} [election]
 */
export const shortName = (id, fallback, election) => party(id, fallback, election).short;
