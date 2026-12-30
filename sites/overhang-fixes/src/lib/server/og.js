// Page titles and descriptions, and the 1200×630 PNG cards that og:image points to. Each page's
// card is prerendered by an og.png endpoint next to it. The image URL carries a hash of the card's
// data and of the code that draws it, so social platforms refetch it when either changes.
// Adapted from the maori-to-general site's og.js.
import { createHash } from 'node:crypto';
import { Resvg } from '@resvg/resvg-js';
import { cardKit, COMMON_SOURCE } from '$common/og.js';
import WeightedParliament from '#lib/components/WeightedParliament.svelte';
import { DRAFT } from '#lib/config.js';
import { DATA, DEFAULT_ID, chart, electionPath, FIXES } from '#lib/site.js';
import appCss from '../../app.css?raw';
import ogSource from './og.js?raw';
import weightedSource from '#lib/components/WeightedParliament.svelte?raw';
import weightedLayoutSource from '#lib/weighted.js?raw';
import circlesSource from '#lib/circles.js?raw';

export const SITE_NAME = 'Overhang fixes';
/** Where the site is served; og:url and og:image must be absolute. */
export const SITE_ORIGIN = 'https://czlee.nz';
export const CARD = { width: 1200, height: 630 };

/** "124 seats, 4 overhang", in two parts. */
const sizeOf = (/** @type {any} */ r, weighted = false) => weighted
	? [`${r.house} MPs`, `${+r.votes_in_house.toFixed(2)} votes`]
	: [`${r.house} seats`, `${r.overhang || 'no'} overhang`];

/** What the chart components take, for a result. */
function chartProps(/** @type {any} */ r, /** @type {any} */ data) {
	return {
		...chart(r, data.election), blocs: data.blocs, majority: r.majority, mark: r.overhang_by_party,
		weights: Object.fromEntries(Object.entries(r.seats)
			.filter(([, s]) => /** @type {any} */ (s).weight !== undefined).map(([p, s]) => [p, /** @type {any} */ (s).weight]))
	};
}

/** What an election's pages and cards say. */
function electionMeta(/** @type {any} */ data) {
	const f = data.fixes;
	const year = data.election;
	const actual = f.actual.result;
	/** The House size on the Bigger House card: the one its page opens on. */
	const SIZE = Object.keys(f.enlarge.presets)[0];

	const HOME = {
		title: `Overhang fixes: the ${year} election under different rules`,
		description: `What New Zealand’s ${year} Parliament would have looked like under the fixes proposed for overhang.`
	};

	const AS_THEY_DID = `Assumes everyone votes as they did in ${year}`;

	/**
	 * What each fix's page and card say, by the page's slug.
	 * description: the page's. how: how the fix works, on the card. assumes: the card's small print.
	 * invite: what else the page lets you do, on the card above the site's address.
	 * @type {Record<string, {description: string, how: string, assumes: string, result: any, weighted?: boolean, invite?: string}>}
	 */
	const PAGES = {
		'bigger-house': {
			description: `New Zealand’s ${year} election with more list seats in the House.`,
			how: `Provide more buffer before overhang by increasing Parliament’s size to ${SIZE}`,
			assumes: AS_THEY_DID, result: f.enlarge.presets[SIZE].result,
			invite: 'Try other House sizes on the site'
		},
		'balancing-seats': {
			description: `New Zealand’s ${year} election with balancing seats (Ausgleichsmandate).`,
			how: 'Keep adding list seats until every party’s share covers the electorates it won',
			assumes: AS_THEY_DID, result: f.balancing.result
		},
		'party-vote-coverage': {
			description: `New Zealand’s ${year} election with party vote coverage (Zweitstimmendeckung).`,
			how: 'Electorate winners only take their seats if their party’s party vote covers them',
			assumes: AS_THEY_DID, result: f.coverage.result
		},
		'weighted-votes': {
			description: `New Zealand’s ${year} election with the votes of overhang parties’ MPs weighted down.`,
			how: 'Votes of MPs in overhang parties are scaled down to match the party vote',
			assumes: AS_THEY_DID, result: f.weighted.result, weighted: true
		},
		'single-vote': {
			description: `New Zealand’s ${year} election if each voter had one vote, for both their electorate and the party vote.`,
			how: 'Each voter casts one vote, which both elects their local MP and counts as their party vote',
			assumes: 'Assumes electorate vote in Māori electorates, party vote elsewhere',
			result: f.single_vote.presets.B.result,
			invite: 'Try other assumptions on the site'
		},
		'overhang-transfer': {
			description: `New Zealand’s ${year} election under the Overhang Transfer, which counts some split votes for the party in overhang.`,
			how: 'An overhang party is transferred some party votes from ballots that elected its MPs',
			assumes: AS_THEY_DID + (f.transfer.rates_from ? `,\nsplit votes estimated from ${f.transfer.rates_from} data` : ''), result: f.transfer.result
		}
	};

	/** Everything a fix's card shows. */
	function fixData(/** @type {string} */ slug) {
		const { how, assumes, result, weighted = false, invite } = PAGES[slug];
		const { title, nav } = /** @type {typeof FIXES[number]} */ (FIXES.find((x) => x.slug === slug));
		return {
			slug, title, nav, how, assumes, invite, weighted, year, draft: DRAFT,
			size: sizeOf(result, weighted), actual: sizeOf(actual), overhang: weighted ? 0 : result.overhang, chart: chartProps(result, data)
		};
	}

	/** Everything the home card shows: the current rules and every fix, small. */
	const homeData = () => ({
		year, draft: DRAFT, actual: sizeOf(actual),
		current: { chart: chartProps(actual, data), weighted: false, overhang: actual.overhang },
		fixes: FIXES.map((x) => fixData(x.slug))
	});
	return { HOME, PAGES, fixData, homeData };
}
const META = Object.fromEntries(Object.entries(DATA).map(([id, data]) => [id, electionMeta(data)]));

/** The fix a route is about, if any (the weighted votes designs page counts as weighted votes). */
const slugOf = (/** @type {string | null} */ routeId) => FIXES.find((x) => routeId?.split('/').includes(x.slug))?.slug;

/** Everything that draws a card, so a design change gives it a new URL too. */
const LAYOUT = ogSource + COMMON_SOURCE + appCss + weightedSource + weightedLayoutSource + circlesSource;

/** Title, description, and card (its path, version and alt text) for a page. */
export function pageMeta(/** @type {string | null} */ routeId, election = DEFAULT_ID) {
	const { HOME, PAGES, fixData, homeData } = META[election];
	const slug = slugOf(routeId);
	const card = slug ? fixData(slug) : homeData();
	const version = createHash('sha1').update(JSON.stringify(card)).update(LAYOUT).digest('hex').slice(0, 10);
	if (!slug) {
		return {
			...HOME, version, imagePath: electionPath(election, '/og.png'),
			imageAlt: `The ${election} Parliament under each fix: ${homeData().fixes.map((x) => `${x.nav}, ${x.size.join(', ')}`).join('; ')}.`
		};
	}
	const d = fixData(slug);
	return {
		title: routeId === '/weighted-votes/designs' ? 'Weighted MP votes: chart designs' : `${d.title}: overhang fixes, ${election}`,
		description: PAGES[slug].description, version, imagePath: electionPath(election, `/${slug}/og.png`),
		imageAlt: `${d.title}: ${d.size.join(', ')}. Under current rules: ${d.actual.join(', ')}. ${d.assumes.replace('\n', ' ')}.`
	};
}

// ---------------------------------------------------------------------------
// Rendering

/** @typedef {ReturnType<ReturnType<typeof electionMeta>['fixData']>} FixData */

const { T, text, textWidth, fitText, wrap, horseshoe: drawHorseshoe, frame, png } = cardKit({ css: appCss, Resvg });

/** A result's chart in a box; compact, with only the House size inside it, for the home card. */
function horseshoe(/** @type {Pick<FixData, 'chart' | 'weighted' | 'overhang'>} */ d, /** @type {number[]} */ [x, y, width, height], compact = false) {
	const { weights, ...props } = d.chart;
	const svg = d.weighted
		? drawHorseshoe({ ...props, weights, compact }, WeightedParliament)
		: drawHorseshoe({ ...props, compact, overhang: d.overhang });
	return `<svg class="hs" x="${x}" y="${y}" width="${width}" height="${height}">${svg}</svg>`;
}

/** The small line at the top, with the DRAFT tag (the site's, in the layout) after it while it's a draft. */
function kicker(/** @type {string} */ s, /** @type {boolean} */ draft) {
	const label = s.toUpperCase();
	const out = text(72, 82, label, { size: 22, weight: 600, fill: T('text-3'), spacing: 2 });
	if (!draft) return out;
	const x = 72 + Math.ceil(textWidth(label, 22, 600, 2)) + 20;
	return out + `<rect x="${x}" y="59" width="88" height="31" rx="5" fill="#fab219"/>` +
		text(x + 44, 82, 'DRAFT', { size: 21, weight: 700, fill: '#1a1a19', anchor: 'middle', spacing: 1 });
}
const footer = () =>
	text(72, 588, 'czlee.nz/elections/overhang-fixes', { size: 24, weight: 600, fill: T('text-2') }) +
	text(1128, 588, 'Not an official result', { size: 22, fill: T('text-3'), anchor: 'end' });

/** Lines of text, broken at newlines and wrapped; and the baseline of the last. */
function paragraph(/** @type {string} */ s, /** @type {number} */ y, /** @type {number} */ width, /** @type {number} */ leading,
	/** @type {{size: number, weight?: number, fill?: string}} */ style) {
	const lines = s.split('\n').flatMap((l) => wrap(l, style.size, width, style.weight));
	return { svg: lines.map((l, i) => text(72, y + i * leading, l, style)).join(''), end: y + (lines.length - 1) * leading };
}

/** The chart's symbols, in grey, centred on (0, 0) and 7 in radius. */
const SYMBOLS = /** @type {Record<string, string>} */ ({
	electorate: `<circle r="7" fill="${T('text-2')}"/>`,
	list: `<circle r="5.75" fill="none" stroke="${T('text-2')}" stroke-width="2.5"/>`,
	// A circle with about a fifth of its height cut off the top.
	cut: `<path d="M-5.7 -4.06A7 7 0 1 0 5.7 -4.06Z" fill="${T('text-2')}"/>`,
	overhang: `<circle r="6" fill="${T('text-2')}"/><circle r="8.5" fill="none" stroke="${T('text')}" stroke-width="1.3"/>`
});

/** A row of symbols (keys of SYMBOLS) and what they mean, centred on x, with its baseline at y. */
function legend(/** @type {string[][]} */ items, /** @type {number} */ x, /** @type {number} */ y) {
	const SIZE = 16, SYMBOL = 23, GAP = 20;
	const widths = items.map(([, label]) => SYMBOL + textWidth(label, SIZE, 400));
	let left = x - (widths.reduce((a, w) => a + w, 0) + GAP * (items.length - 1)) / 2;
	return items.map(([symbol, label], i) => {
		const at = left;
		left += widths[i] + GAP;
		return `<g transform="translate(${at + 8} ${y - 5.5})">${SYMBOLS[symbol]}</g>` + text(at + SYMBOL, y, label, { size: SIZE, fill: T('text-3') });
	}).join('');
}

function fixSvg(/** @type {FixData} */ d) {
	const WIDTH = 580;
	const out = [kicker(`Overhang fixes · ${d.year} election`, d.draft)];
	out.push(text(72, 152, d.title, { size: fitText(d.title, 56, WIDTH, 700), weight: 700 }));
	const how = paragraph(d.how, 202, WIDTH, 36, { size: 28 });
	out.push(how.svg);
	const y = how.end + 48;
	out.push(text(72, y, 'With this fix:', { size: 26, weight: 600, fill: T('text-2') }));
	out.push(text(72, y + 68, `${d.size[0]},`, { size: 64, weight: 700, fill: T('accent') }));
	out.push(text(72, y + 132, d.size[1], { size: 64, weight: 700, fill: T('accent') }));
	// Its lines are broken by hand, and shrunk a little if they'd reach the chart.
	const small = Math.min(...d.assumes.split('\n').map((l) => fitText(l, 22, 640)));
	const assumes = paragraph(d.assumes, y + 178, 640, 28, { size: small, fill: T('text-3') });
	out.push(assumes.svg);
	out.push(text(72, assumes.end + 42, `Under current rules: ${d.actual.join(', ')}`, { size: 24, fill: T('text-2') }));
	if (d.invite) out.push(text(72, 554, d.invite, { size: 22, weight: 600, fill: T('accent') }));
	out.push(horseshoe(d, [660, 56, 480, 440]));
	out.push(legend([
		['electorate', 'electorate'], ['list', 'list'], ...(d.weighted ? [['cut', 'less than a full vote']] : []),
		...(Object.values(d.chart.mark).some(Boolean) ? [['overhang', 'overhang']] : [])
	], 900, 526));
	out.push(footer());
	return out.join('');
}

function homeSvg(/** @type {ReturnType<ReturnType<typeof electionMeta>['homeData']>} */ d) {
	const out = [kicker('New Zealand election', d.draft)];
	out.push(text(72, 160, 'Overhang fixes', { size: fitText('Overhang fixes', 60, 410, 700), weight: 700 }));
	const sub = paragraph(`What the ${d.year} Parliament would have looked like under different rules`, 220, 390, 40, { size: 32, weight: 600, fill: T('accent') });
	out.push(sub.svg);
	out.push(horseshoe(d.current, [39, 350, 196, 186], true));
	out.push(text(228, 427, 'Under current rules:', { size: 21, fill: T('text-2') }));
	out.push(text(228, 456, `${d.actual[0]},`, { size: 21, weight: 600, fill: T('text-2') }));
	out.push(text(228, 484, d.actual[1], { size: 21, weight: 600, fill: T('text-2') }));
	d.fixes.forEach((x, i) => {
		const left = 500 + (i % 3) * 216, top = 48 + Math.floor(i / 3) * 252;
		out.push(horseshoe(x, [left, top, 196, 186], true));
		out.push(text(left + 98, top + 216, x.nav, { size: 22, weight: 600, anchor: 'middle' }));
	});
	out.push(footer());
	return out.join('');
}

/**
 * The GET handler for the og.png endpoint next to a page.
 * @param {string} [slug] the page's fix, or the home page without one
 */
export const ogGet = (slug) => (/** @type {{params: {election?: string}}} */ { params }) => {
	const { fixData, homeData } = META[params.election ?? DEFAULT_ID];
	return png(CARD, frame(CARD, slug ? fixSvg(fixData(slug)) : homeSvg(homeData())));
};
