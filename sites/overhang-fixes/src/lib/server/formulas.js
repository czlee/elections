// The site's formulas, as HTML rendered by KaTeX while the pages are prerendered: the browser gets
// the HTML (with a hidden MathML copy for screen readers) and KaTeX's stylesheet and fonts, but not
// KaTeX itself. The root layout's load passes them to every page as data.formulas.
import katex from 'katex';
import { data } from '#lib/site.js';

const display = (/** @type {string} */ tex) => katex.renderToString(tex, { displayMode: true, throwOnError: true });
const inline = (/** @type {string} */ tex) => katex.renderToString(tex, { throwOnError: true });

const weighted = data.fixes.weighted.result;
const tpm = 'te-pati-maori';

export const FORMULAS = {
	gallagher: display(String.raw`G = \sqrt{\frac{1}{2} \sum_i \left( V_i - S_i \right)^2}`),
	V_i: inline('V_i'),
	S_i: inline('S_i'),
	i: inline('i'),
	S_i_zero: inline('S_i = 0'),
	/** Each Te Pāti Māori MP's vote, under weighted MP votes. */
	tpm_weight: inline(String.raw`\frac{${weighted.entitlement[tpm]}}{${weighted.seats[tpm].electorate}}`)
};
