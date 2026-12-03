// Party names in running text. Each function takes a party record from party() in parties.js,
// so it knows whether the name is plural ("the Greens gain", "the Greens’ quotient") and what to
// call the party in a sentence (its prose name, else its short name) or before a noun (its
// adjective, else its short name). Tables, charts and legends
// use the short name as it is.

/** @typedef {import('./parties.js').Party} Party */

/**
 * The party's name in a sentence: its prose name ("the Greens") if it has one, else its short name.
 * @param {Party} p
 * @param {boolean} [start] capitalised, for the start of a sentence ("The Greens")
 */
export function prose(p, start = false) {
	const s = p.prose ?? p.short;
	return start ? s[0].toUpperCase() + s.slice(1) : s;
}

/**
 * The possessive of `text` (by default the party's prose name): "Labour’s", "the Greens’".
 * @param {Party} p
 * @param {string} [text]
 */
export const possessive = (p, text = prose(p)) => (p.plural ? `${text}’` : `${text}’s`);

/**
 * The form of a verb that agrees with the party's name: verb(p, 'gains', 'gain').
 * @param {Party} p
 * @param {string} singular
 * @param {string} plural
 */
export const verb = (p, singular, plural) => (p.plural ? plural : singular);

/** "it", or "they" for a plural name. @param {Party} p */
export const it = (p) => (p.plural ? 'they' : 'it');

/** "its", or "their" for a plural name. @param {Party} p */
export const its = (p) => (p.plural ? 'their' : 'its');

/** The party's name as an adjective ("a Green hold"): its adjective if it has one, else its short name. @param {Party} p */
export const adjective = (p) => p.adjective ?? p.short;
