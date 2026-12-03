// Social preview metadata (titles, descriptions) and the 1200×630 PNG cards
// that og:image points to. Each page's card is prerendered by an og.png
// endpoint next to it; the page's meta and its card come from the same
// cardData(), so the description and the image always agree, and the image
// URL carries a hash of that data and of the code that draws the card, so
// social platforms refetch it when the numbers or the design change.
// Adapted from the 2026-projection site's og.js.
import { createHash } from 'node:crypto';
import { Resvg } from '@resvg/resvg-js';
import { cardKit, COMMON_SOURCE } from '$common/og.js';
import { votes, points, candidateName } from '$common/format.js';
import { party as partyOf } from '$common/parties.js';
import { prose } from '$common/grammar.js';
import { national, summaries } from '#lib/server/data.js';
import appCss from '../../app.css?raw';
import ogSource from './og.js?raw';

export const SITE_NAME = 'The 2026 election if there were no Māori electorates';
/** Where the site is served; og:url and og:image must be absolute. */
export const SITE_ORIGIN = 'https://czlee.nz';
export const CARD = { width: 1200, height: 630 };

const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
const listing = (/** @type {string[]} */ xs) =>
	xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`;
const minus = (/** @type {number} */ n) => (n > 0 ? `+${n}` : `−${-n}`);
const cap = (/** @type {string} */ s) => s[0].toUpperCase() + s.slice(1);
const names = Object.fromEntries(national.parties.map((/** @type {any} */ p) => [p.id, p.short]));
const party = (/** @type {string | null} */ p) => (p ? names[p] ?? p : 'Independent');
/** A party's record (for grammar.js), with the name the cards show for it. */
const rec = (/** @type {string | null} */ p) => partyOf(p, party(p));

/** Everything the home card (and the home-ish pages' descriptions) shows. */
function homeData() {
	const n = national;
	const ids = n.parties.map((/** @type {any} */ p) => p.id).filter((/** @type {string} */ id) =>
		n.seats.counted[id]?.total || n.seats.none[id]?.total);
	const total = (/** @type {'counted' | 'none'} */ v, /** @type {string} */ id) => n.seats[v][id]?.total ?? 0;
	const changes = ids
		.map((/** @type {string} */ id) => ({ id, name: names[id], change: total('none', id) - total('counted', id) }))
		.filter((/** @type {any} */ c) => c.change)
		.sort((/** @type {any} */ a, /** @type {any} */ b) =>
			Number(b.change > 0) - Number(a.change > 0) || (a.change > 0 ? b.change - a.change : a.change - b.change));
	const flips = summaries().filter((e) => e.flips)
		.map((e) => ({ name: e.name, from: rec(e.prelim_winner_party), to: rec(e.winner_party) }));
	const seats = (/** @type {'counted' | 'none'} */ v) => Object.fromEntries(ids.map((/** @type {string} */ id) =>
		[id, { total: total(v, id), electorate: n.seats[v][id]?.electorate ?? 0 }]));
	return {
		kind: 'home', changes, flips, house: n.house, general: n.general_electorates,
		labourGain: (n.seats.none.labour?.electorate ?? 0) - (n.seats.counted.labour?.electorate ?? 0),
		names: Object.fromEntries(ids.map((/** @type {string} */ id) => [id, names[id]])),
		seats: seats('none'), compare: seats('counted')
	};
}

/** "7 of the 64 general electorates would flip from National to Labour…" plus the seat changes. */
function homeSummary(/** @type {ReturnType<typeof homeData>} */ d) {
	const gains = d.changes.filter((c) => c.change > 0), losses = d.changes.filter((c) => c.change < 0);
	const fmt = (/** @type {any[]} */ cs) => cs.map((c) => `${c.name} ${minus(c.change)}`).join(', ');
	const from = new Set(d.flips.map((f) => prose(f.from))), to = new Set(d.flips.map((f) => prose(f.to)));
	const dir = from.size === 1 && to.size === 1 ? ` from ${[...from][0]} to ${[...to][0]}` : '';
	const gain = d.labourGain > 0 ? `, for a net gain of ${d.labourGain} for Labour` : '';
	const seats = d.changes.length ? ` Overall seats: ${[fmt(gains), fmt(losses)].filter(Boolean).join('; ')}.` : '';
	return `${d.flips.length} of the ${d.general} general electorates would flip${dir}${gain}.${seats}`;
}

/** Everything an electorate card (and its page description) shows. */
function electorateData(/** @type {string} */ slug) {
	const e = summaries().find((x) => x.slug === slug);
	if (!e) return null;
	// party: the short name, for the panels; p: the record, for sentences.
	const who = (/** @type {string} */ name, /** @type {string | null} */ id) => ({ name: candidateName(name), party: party(id), p: rec(id), id });
	return {
		kind: 'electorate', name: e.name, flips: e.flips,
		counted: { leader: who(e.prelim_winner, e.prelim_winner_party), second: who(e.prelim_second, e.prelim_second_party),
			margin: e.prelim_margin, pct: e.prelim_margin_pct },
		none: { leader: who(e.winner, e.winner_party), second: who(e.second, e.second_party), margin: e.margin, pct: e.margin_pct }
	};
}

function electorateSummary(/** @type {NonNullable<ReturnType<typeof electorateData>>} */ d) {
	const { counted: a, none: b } = d;
	const lead = `${b.leader.name} would win by ${votes(b.margin)} votes (${points(b.pct)}) over ${b.second.name}`;
	return d.flips
		? `Would flip from ${prose(a.leader.p)} to ${prose(b.leader.p)} if there were no Māori electorates: ${lead}, after ${a.leader.name} led by ${votes(a.margin)} in the preliminary count.`
		: `${prose(b.leader.p, true)} would hold if there were no Māori electorates: ${lead}, against a lead of ${votes(a.margin)} in the preliminary count.`;
}

/** The card for a route: the home card for every page but an electorate's. */
export function cardData(/** @type {string | null} */ routeId, /** @type {string | undefined} */ slug) {
	return (routeId === '/electorate/[slug]' && slug && electorateData(slug)) || homeData();
}

/** Everything that draws a card, so a design change gives it a new URL too. */
const LAYOUT = ogSource + COMMON_SOURCE + appCss;

/** Title, description and image version for a page. */
export function pageMeta(/** @type {string | null} */ routeId, /** @type {string | undefined} */ slug) {
	const data = cardData(routeId, slug);
	const version = createHash('sha1').update(JSON.stringify(data)).update(LAYOUT).digest('hex').slice(0, 10);
	/** @type {{title: string, description: string}} */
	let m;
	if (data.kind === 'electorate') {
		const d = /** @type {NonNullable<ReturnType<typeof electorateData>>} */ (data);
		m = { title: `${d.name} · ${SITE_NAME}`, description: electorateSummary(d) };
	} else {
		const d = /** @type {ReturnType<typeof homeData>} */ (data);
		if (routeId === '/electorates') {
			const f = d.flips;
			m = {
				title: `Electorates · ${SITE_NAME}`,
				description: `All ${d.general} general electorates with the Māori-roll votes added. ${
					f.length ? `${cap(NUMBERS[f.length] ?? String(f.length))} would flip: ${listing(f.map((x) => x.name))}.` : 'None would flip.'}`
			};
		} else {
			m = { title: SITE_NAME, description: `${homeSummary(d)} Based on the 2026 preliminary count.` };
		}
	}
	return { ...m, version };
}

// ---------------------------------------------------------------------------
// Rendering

const { T, partyColour, text, textWidth, fitText, horseshoe: drawHorseshoe, frame, png } = cardKit({ css: appCss, Resvg });

/** "would win by 140 (0.34 pp)", for an electorate card panel. */
const margin = (/** @type {string} */ verb, /** @type {any} */ r) => `${verb} by ${votes(r.margin)} (${points(r.pct)})`;

/** The site's horseshoe chart, as drawn on a card. */
function horseshoe(/** @type {ReturnType<typeof homeData>} */ d) {
	const house = d.house.none;
	return drawHorseshoe({ seats: d.seats, names: d.names, compare: d.compare, majority: Math.floor(house / 2) + 1, overhang: house - 120 });
}

const kicker = (/** @type {string} */ s, y = 92) =>
	text(72, y, s.toUpperCase(), { size: 22, weight: 600, fill: T('text-3'), spacing: 2 });
const footer = () =>
	text(72, 572, 'czlee.nz/elections/maori-to-general', { size: 24, weight: 600, fill: T('text-2') }) +
	text(1128, 572, 'Preliminary count · not an official result', { size: 22, fill: T('text-3'), anchor: 'end' });

function homeSvg(/** @type {ReturnType<typeof homeData>} */ d) {
	const out = [kicker('New Zealand general election', 82)];
	out.push(text(72, 150, '2026 election if there', { size: 48, weight: 700 }));
	out.push(text(72, 208, 'were no Māori electorates', { size: 48, weight: 700 }));
	const headline = `${d.flips.length} of ${d.general} electorates would flip`;
	out.push(text(72, 296, headline, { size: fitText(headline, 44, 620, 700), weight: 700, fill: T('accent') }));
	const from = new Set(d.flips.map((f) => f.from.short)), to = new Set(d.flips.map((f) => f.to.short));
	let y = 296;
	if (from.size === 1 && to.size === 1) {
		y += 40;
		out.push(text(72, y, `${[...from][0]} to ${[...to][0]}`, { size: 28, fill: T('text-2') }));
	}
	y += 62;
	const changes = d.changes.slice(0, 4);
	changes.forEach((c, i) => {
		const cy = y + i * 42;
		out.push(`<circle cx="86" cy="${cy - 10}" r="10" fill="${partyColour(c.id)}"/>`);
		out.push(text(112, cy, c.name, { size: 32, weight: 600 }));
		out.push(text(420, cy, minus(c.change), { size: 32, weight: 700, anchor: 'end' }));
	});
	y += Math.max(0, changes.length - 1) * 42 + 52;
	if (d.house.counted !== d.house.none) {
		out.push(text(72, y, `House: ${d.house.counted} to ${d.house.none} seats`, { size: 26, fill: T('text-2') }));
	}
	out.push(`<svg class="hs" x="660" y="56" width="480" height="440">${horseshoe(d)}</svg>`);
	out.push(text(900, 530, 'Seats with no Māori electorates · filled: electorate, ring: list', { size: 20, fill: T('text-3'), anchor: 'middle' }));
	out.push(footer());
	return out.join('');
}

function electorateSvg(/** @type {NonNullable<ReturnType<typeof electorateData>>} */ d) {
	const out = [kicker('2026 election · if there were no Māori electorates · general electorate')];
	out.push(text(72, 180, d.name, { size: fitText(d.name, 80, 1056, 700), weight: 700 }));
	const { counted: a, none: b } = d;
	// The badge is a label, so short names ("Greens would hold"), as in the panels.
	const badge = d.flips ? `Would flip from ${a.leader.party} to ${b.leader.party}` : `${b.leader.party} would hold`;
	const bw = Math.ceil(textWidth(badge, 28, 600)) + 48;
	out.push(`<rect x="72" y="214" width="${bw}" height="50" rx="25" fill="${d.flips ? partyColour(b.leader.id) : T('surface-2')}"/>`);
	out.push(text(96, 248, badge, { size: 28, weight: 600, fill: d.flips ? '#ffffff' : T('text') }));
	const panel = (/** @type {number} */ x, /** @type {string} */ label, /** @type {any} */ r, /** @type {string} */ verb, strong = false) => [
		`<rect x="${x}" y="300" width="500" height="210" rx="14" fill="${strong ? '#ffffff' : T('surface-2')}" stroke="${T('border')}"/>`,
		`<rect x="${x}" y="300" width="10" height="210" rx="5" fill="${partyColour(r.leader.id)}"/>`,
		text(x + 36, 348, label.toUpperCase(), { size: fitText(label.toUpperCase(), 20, 440, 600, 1.5), weight: 600, fill: T('text-3'), spacing: 1.5 }),
		text(x + 36, 400, r.leader.name, { size: fitText(r.leader.name, 40, 440, 700), weight: 700 }),
		text(x + 36, 442, r.leader.party, { size: 28, weight: 600, fill: partyColour(r.leader.id) === T('party-other') ? T('text-2') : partyColour(r.leader.id) }),
		text(x + 36, 486, margin(verb, r), { size: fitText(margin(verb, r), 28, 440), fill: T('text-2') })
	].join('');
	out.push(panel(72, 'As counted', a, 'leads'));
	out.push(`<path d="M586 405h22m-9-10l10 10-10 10" fill="none" stroke="${T('text-3')}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`);
	out.push(panel(628, 'If there were no Māori electorates', b, 'would win', true));
	out.push(footer());
	return out.join('');
}

/** The card as SVG markup. */
export function cardSvg(/** @type {ReturnType<typeof cardData>} */ d) {
	const inner = d.kind === 'electorate' ? electorateSvg(/** @type {any} */ (d)) : homeSvg(/** @type {any} */ (d));
	return frame(CARD, inner);
}

/** The card as a PNG response. */
export function cardPng(/** @type {ReturnType<typeof cardData>} */ d) {
	return png(CARD, cardSvg(d));
}

/**
 * The GET handler for the og.png endpoint next to a page.
 * @param {string} pageRoute the page's route id
 */
export const ogGet = (pageRoute) =>
	(/** @type {{params: Record<string, string | undefined>}} */ { params }) =>
		cardPng(cardData(pageRoute, params.slug));
