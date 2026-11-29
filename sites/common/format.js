// Number and name formatting shared by every site.

const int = new Intl.NumberFormat('en-NZ', { maximumFractionDigits: 0 });
const sign = (/** @type {number} */ d) => (d > 0 ? '+' : d < 0 ? '−' : '±');

/** Whole votes, e.g. 1,234. */
export const votes = (/** @type {number} */ v) => int.format(Math.round(v));
/** Signed whole votes, e.g. +1,234 or −56. */
export const signed = (/** @type {number} */ v) => sign(Math.round(v)) + int.format(Math.abs(Math.round(v)));
/** A signed seat change, e.g. +1 or −2. */
export const delta = (/** @type {number} */ d) => (d > 0 ? '+' : '−') + Math.abs(d);
/** A share (0–1) as a percentage, e.g. 29.37%. */
export const pct = (/** @type {number} */ s, digits = 2) => (100 * s).toFixed(digits) + '%';
/** A margin between two shares (0–1) in percentage points, e.g. 12.34 pp. */
export const points = (/** @type {number} */ d, digits = 2) => (100 * d).toFixed(digits) + ' pp';
/** A change in share (0–1) in percentage points, e.g. +0.62 pp. */
export const pp = (/** @type {number} */ d, digits = 2) => sign(d) + Math.abs(100 * d).toFixed(digits) + ' pp';
/** A multiplier, e.g. 0.884. */
export const mult = (/** @type {number} */ m) => m.toFixed(3);

/**
 * "SURNAME, Given" → "Given Surname". Surnames come in capitals, so this re-cases them: a capital
 * after each space, apostrophe or hyphen, and after a leading "Mc" (McAnulty). "Mac" is left alone,
 * since MacDonald and Mackay can't be told apart.
 */
export function candidateName(/** @type {string} */ c) {
	const i = c.indexOf(',');
	if (i < 0) return c;
	const surname = c
		.slice(0, i)
		.trim()
		.toLowerCase()
		.replace(/(^|[\s'’-])(\p{L})/gu, (_, sep, ch) => sep + ch.toUpperCase())
		.replace(/^(Mc)(\p{L})/u, (_, mc, ch) => mc + ch.toUpperCase());
	return c.slice(i + 1).trim() + ' ' + surname;
}
