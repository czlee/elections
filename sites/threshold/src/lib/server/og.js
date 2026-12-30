// The page's title and description, and the 1200×630 PNG card that og:image points to: every election with no
// threshold. The card is prerendered by the og.png endpoint. Its URL carries a hash of the card's data and of the
// code that draws it, so social platforms refetch it when either changes. The page's settings are in its address's
// hash, which platforms don't send, so every link to the page has this one card.
// Adapted from the overhang-fixes site's og.js.
import { createHash } from 'node:crypto';
import { Resvg } from '@resvg/resvg-js';
import { cardKit, COMMON_SOURCE } from '$common/og.js';
import { DRAFT } from '#lib/config.js';
import { ACTUAL, resultOf } from '#lib/rules.js';
import { DATA, ELECTIONS, chart } from '#lib/site.js';
import appCss from '../../app.css?raw';
import ogSource from './og.js?raw';

export const SITE_NAME = 'New Zealand election threshold';
/** Where the site is served; og:url and og:image must be absolute. */
export const SITE_ORIGIN = 'https://czlee.nz';
export const CARD = { width: 1200, height: 630 };

const TITLE = 'What if the threshold were different?';
const DESCRIPTION =
	'What New Zealand’s Parliaments since 2008 would have looked like with a different party vote threshold, or without coat-tailing.';

/** Everything an election's chart shows: its House with no threshold, and the parties that adds. */
function electionData(/** @type {string} */ id) {
	const actual = resultOf(DATA[id], ACTUAL);
	const result = resultOf(DATA[id], { tenths: 0, coattailing: true });
	/** @type {string[]} */
	const added = Object.keys(result.seats).filter((p) => result.seats[p].total && !actual.seats[p]?.total);
	return { id, ...chart(result, id), majority: result.majority, compare: actual.seats, added: added.length };
}
/** Oldest first, to read in order along the card's rows. */
const cardData = () => ({ draft: DRAFT, elections: ELECTIONS.toReversed().map(electionData) });

const addedText = (/** @type {number} */ n) => (n ? `${n} more ${n === 1 ? 'party' : 'parties'}` : 'No change');

/** Title, description, and the card's version and alt text. */
export function pageMeta() {
	const d = cardData();
	return {
		title: TITLE, description: DESCRIPTION,
		version: createHash('sha1').update(JSON.stringify(d)).update(ogSource + COMMON_SOURCE + appCss).digest('hex').slice(0, 10),
		imageAlt: `Parliaments since ${d.elections[0].id} with no threshold, assuming everyone votes as they did. ${
			d.elections.map((e) => `${e.id}: ${addedText(e.added).toLowerCase()}`).join('; ')}.`
	};
}

// ---------------------------------------------------------------------------
// Rendering

const { T, text, textWidth, wrap, horseshoe, frame, png } = cardKit({ css: appCss, Resvg });

/** The small line at the top, with the DRAFT tag (the site's, in the layout) after it while it's a draft. */
function kicker(/** @type {string} */ s, /** @type {boolean} */ draft) {
	const label = s.toUpperCase();
	const out = text(72, 82, label, { size: 22, weight: 600, fill: T('text-3'), spacing: 2 });
	if (!draft) return out;
	const x = 72 + Math.ceil(textWidth(label, 22, 600, 2)) + 20;
	return out + `<rect x="${x}" y="59" width="88" height="31" rx="5" fill="#fab219"/>` +
		text(x + 44, 82, 'DRAFT', { size: 21, weight: 700, fill: '#1a1a19', anchor: 'middle', spacing: 1 });
}

/** Lines of text, wrapped to a width, the first with its baseline at y. */
const paragraph = (/** @type {string} */ s, /** @type {number} */ y, /** @type {number} */ width, /** @type {number} */ leading,
	/** @type {{size: number, weight?: number, fill?: string}} */ style) =>
	wrap(s, style.size, width, style.weight).map((l, i) => text(72, y + i * leading, l, style)).join('');

function cardSvg(/** @type {ReturnType<typeof cardData>} */ d) {
	const out = [kicker('New Zealand elections', d.draft)];
	out.push(paragraph(TITLE, 148, 400, 56, { size: 52, weight: 700 }));
	out.push(paragraph(`Parliaments since ${d.elections[0].id} if there were no threshold`, 316, 190, 34, { size: 27, weight: 600, fill: T('accent') }));
	// What the ringed seats are.
	out.push(`<g transform="translate(81 455)"><circle r="6" fill="${T('text-2')}"/><circle r="8.5" fill="none" stroke="${T('text')}" stroke-width="1.3"/></g>`);
	out.push(text(98, 462, 'new parties', { size: 21, fill: T('text-2') }));
	out.push(paragraph('Assumes everyone votes as they did', 502, 190, 27, { size: 21, fill: T('text-3') }));
	// Four columns, the last chart ending at the right margin: the title takes the first cell's place, and the rest fill two rows.
	const COLUMN = 215, WIDTH = 194, HEIGHT = 184;
	d.elections.forEach((e, i) => {
		const cell = i + 1;
		const left = 1166 - (4 - (cell % 4)) * COLUMN + (COLUMN - WIDTH) / 2, top = 40 + Math.floor(cell / 4) * 254;
		const { seats, names, majority, compare } = e;
		out.push(`<svg class="hs" x="${left}" y="${top}" width="${WIDTH}" height="${HEIGHT}">${horseshoe({ seats, names, majority, compare, compact: true })}</svg>`);
		out.push(text(left + WIDTH / 2, top + HEIGHT + 26, e.id, { size: 24, weight: 700, anchor: 'middle' }));
		out.push(text(left + WIDTH / 2, top + HEIGHT + 51, addedText(e.added), { size: 20, fill: T(e.added ? 'text-2' : 'text-3'), anchor: 'middle' }));
	});
	out.push(text(72, 588, 'czlee.nz/elections/threshold', { size: 24, weight: 600, fill: T('text-2') }));
	out.push(text(1128, 588, 'Not an official result', { size: 22, fill: T('text-3'), anchor: 'end' }));
	return out.join('');
}

/** The GET handler for the og.png endpoint. */
export const ogGet = () => png(CARD, frame(CARD, cardSvg(cardData())));
