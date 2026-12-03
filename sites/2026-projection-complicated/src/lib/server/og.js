// Social preview metadata (titles, descriptions) and the 1200×630 PNG cards
// that og:image points to. Each page's card is prerendered by an og.png
// endpoint next to it; the page's meta and its card come from the same
// cardData(), so the description and the image always agree, and the image
// URL carries a hash of that data and of the code that draws the card, so
// social platforms refetch it when the numbers or the design change.
import { createHash } from 'node:crypto';
import { Resvg } from '@resvg/resvg-js';
import { cardKit, COMMON_SOURCE } from '$common/og.js';
import { DEFAULT_BASE, baseOf } from '#lib/bases.js';
import { votes, points, candidateName } from '$common/format.js';
import { party as partyOf } from '$common/parties.js';
import { prose, adjective } from '$common/grammar.js';
import { national, electorates } from '#lib/server/data.js';
import appCss from '../../app.css?raw';
import ogSource from './og.js?raw';

export const SITE_NAME = '2026 special votes projection';
/** Where the site is served; og:url and og:image must be absolute. */
export const SITE_ORIGIN = 'https://czlee.nz';
export const CARD = { width: 1200, height: 630 };

const R = '/[[base=base]]';
const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
const listing = (/** @type {string[]} */ xs) =>
	xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`;
const minus = (/** @type {number} */ n) => (n > 0 ? `+${n}` : `−${-n}`);

/** Party short names, for a base year's national.json. */
const partyNames = (/** @type {any} */ n) =>
	Object.fromEntries([...n.parties, ...(n.base_parties ?? [])].map((/** @type {any} */ p) => [p.id, p.short]));

/** Everything the home card (and the home-ish pages' descriptions) shows. */
function homeData(/** @type {string} */ base) {
	const n = national(base);
	const names = partyNames(n);
	const ids = n.parties.map((/** @type {any} */ p) => p.id).filter((/** @type {string} */ id) =>
		n.seats.prelim[id]?.total || n.seats.projected[id]?.total);
	const changes = ids
		.map((/** @type {string} */ id) => ({ id, name: names[id], change: n.seats.projected[id].total - n.seats.prelim[id].total }))
		.filter((/** @type {any} */ c) => c.change)
		.sort((/** @type {any} */ a, /** @type {any} */ b) => b.change - a.change);
	const inProse = (/** @type {string | null} */ p) => (p ? prose(partyOf(p, names[p] ?? p)) : 'independent');
	const flips = electorates(base).filter((e) => e.flips).map((e) => {
		const rows = Object.fromEntries(e.candidate.rows.map((/** @type {any} */ r) => [r.key, r]));
		return { name: e.name, from: inProse(rows[e.prelim_winner].party), to: inProse(rows[e.winner].party) };
	});
	const seats = (/** @type {'prelim' | 'projected'} */ v) => Object.fromEntries(ids.map((/** @type {string} */ id) =>
		[id, { total: n.seats[v][id].total, electorate: n.seats[v][id].electorate }]));
	return {
		kind: 'home', base, hasElectorates: n.has_electorates, changes, flips, house: n.house,
		names: Object.fromEntries(ids.map((/** @type {string} */ id) => [id, names[id]])),
		seats: seats('projected'), compare: seats('prelim'), electorateCount: electorates(base).length
	};
}

/** "Green +1, Opportunity +1; Labour −1, NZ First −1." plus flips and House size. */
function homeSummary(/** @type {ReturnType<typeof homeData>} */ d) {
	const gains = d.changes.filter((c) => c.change > 0), losses = d.changes.filter((c) => c.change < 0);
	const fmt = (/** @type {any[]} */ cs) => cs.map((c) => `${c.name} ${minus(c.change)}`).join(', ');
	const parts = [];
	parts.push(d.changes.length ? `${[fmt(gains), fmt(losses)].filter(Boolean).join('; ')}.` : 'no seat changes.');
	if (d.flips.length === 1) parts.push(`${d.flips[0].name} flips from ${d.flips[0].from} to ${d.flips[0].to}.`);
	else if (d.flips.length) parts.push(`${cap(NUMBERS[d.flips.length] ?? String(d.flips.length))} electorates flip: ${listing(d.flips.map((f) => f.name))}.`);
	if (d.house.prelim !== d.house.projected) parts.push(`The House goes from ${d.house.prelim} to ${d.house.projected} seats.`);
	return parts.join(' ');
}
const cap = (/** @type {string} */ s) => s[0].toUpperCase() + s.slice(1);

/**
 * Everything an electorate card (and its page description) shows.
 * @returns {any} (omitted electorates have only a leader)
 */
function electorateData(/** @type {string} */ base, /** @type {string} */ slug) {
	const e = electorates(base).find((x) => x.slug === slug);
	if (!e) return null;
	const names = partyNames(national(base));
	// party: the short name, for "(Labour)"; p: the record, for sentences.
	const party = (/** @type {string | null} */ p) => partyOf(p, p ? names[p] ?? p : 'Independent');
	const common = { kind: 'electorate', base, name: e.name, roll: e.roll };
	if (e.omitted) {
		const label = e.winner_label.replace(/ \(.*\)$/, '');
		const p = party(e.winner_party);
		return { ...common, omitted: true, leader: { name: candidateName(label), party: p.short, p, id: e.winner_party } };
	}
	const rows = Object.fromEntries(e.candidate.rows.map((/** @type {any} */ r) => [r.key, r]));
	const who = (/** @type {string} */ key) => {
		const r = rows[key];
		const p = party(r.party);
		return { name: r.candidate ? candidateName(r.candidate) : r.label, party: p.short, p, id: r.party };
	};
	return {
		...common, omitted: false, flips: e.flips,
		prelim: { leader: who(e.prelim_winner), second: who(e.prelim_second), margin: e.prelim_margin, pct: e.prelim_margin_pct },
		projected: { leader: who(e.winner), second: who(e.second), margin: e.margin, pct: e.margin_pct }
	};
}

function electorateSummary(/** @type {NonNullable<ReturnType<typeof electorateData>>} */ d) {
	if (d.omitted) {
		return `Not projected: there was no ${d.base} electorate vote to project from. Held at the preliminary leader, ${d.leader.name} (${d.leader.party}).`;
	}
	const { prelim: a, projected: b } = /** @type {any} */ (d);
	const lead = `${b.leader.name} leads ${b.second.name} by ${votes(b.margin)} votes (${points(b.pct)})`;
	if (d.flips) {
		return `Projected to flip from ${prose(a.leader.p)} to ${prose(b.leader.p)}: ${lead}, after ${a.leader.name} led by ${votes(a.margin)} in the preliminary count.`;
	}
	const dir = Math.round(b.margin) > a.margin ? 'up from' : Math.round(b.margin) < a.margin ? 'down from' : 'the same as';
	return `Projected hold for ${prose(b.leader.p)}: ${lead}, ${dir} ${votes(a.margin)} in the preliminary count.`;
}

/**
 * The card for a route: the home card for every page but an electorate's.
 * @param {string | null} routeId @param {string} base @param {string | undefined} slug
 */
export function cardData(routeId, base, slug) {
	return (routeId === `${R}/electorate/[slug]` && slug && electorateData(base, slug)) || homeData(base);
}

/** Everything that draws a card, so a design change gives it a new URL too. */
const LAYOUT = ogSource + COMMON_SOURCE + appCss;

/**
 * Title, description and image version for a page.
 * @param {string | null} routeId @param {string} base @param {string | undefined} slug
 */
export function pageMeta(routeId, base, slug) {
	const from = base === DEFAULT_BASE ? '' : ` from ${base}`;
	const using = `using ${base}’s special votes`;
	const data = cardData(routeId, base, slug);
	const version = createHash('sha1').update(JSON.stringify(data)).update(LAYOUT).digest('hex').slice(0, 10);
	/** @type {{title: string, description: string}} */
	let m;
	if (data.kind === 'electorate') {
		const d = /** @type {NonNullable<ReturnType<typeof electorateData>>} */ (data);
		m = { title: `${d.name} · ${SITE_NAME}${from}`, description: electorateSummary(d) };
	} else {
		const d = /** @type {ReturnType<typeof homeData>} */ (data);
		if (routeId === `${R}/party-vote`) {
			m = {
				title: `Party vote projection · 2026 special votes${from}`,
				description: `How the 2026 preliminary party vote changes once ${base}’s special votes are applied, step by step, through to seats: ${homeSummary({ ...d, flips: [] })}`
			};
		} else if (routeId === `${R}/electorates`) {
			const f = d.flips;
			m = {
				title: `Electorates · 2026 special votes${from}`,
				description: `Projected final electorate results for all ${d.electorateCount} electorates, ${using}. ${
					f.length ? `${cap(NUMBERS[f.length] ?? String(f.length))} ${f.length === 1 ? 'flips' : 'flip'}: ${listing(f.map((x) => x.name))}.` : 'None flip.'}`
			};
		} else {
			m = {
				title: `${SITE_NAME}${from}`,
				description: `Projected final result from the preliminary count, ${using}: ${homeSummary(d)}`
			};
		}
	}
	return { ...m, version };
}

// ---------------------------------------------------------------------------
// Rendering

const { T, partyColour, text, textWidth, fitText, horseshoe: drawHorseshoe, frame, png } = cardKit({ css: appCss, Resvg });

/** "leads by 140 (0.34 pp)", for an electorate card panel. */
const margin = (/** @type {string} */ verb, /** @type {any} */ r) => `${verb} by ${votes(r.margin)} (${points(r.pct)})`;

/** The site's horseshoe chart, as drawn on a card. */
function horseshoe(/** @type {ReturnType<typeof homeData>} */ d) {
	const house = d.house.projected;
	return drawHorseshoe({ seats: d.seats, names: d.names, compare: d.compare, majority: Math.floor(house / 2) + 1, overhang: house - 120 });
}

const kicker = (/** @type {string} */ s, y = 92) =>
	text(72, y, s.toUpperCase(), { size: 22, weight: 600, fill: T('text-3'), spacing: 2 });
const footer = () =>
	text(72, 572, 'czlee.nz/elections/2026-projection-complicated', { size: 24, weight: 600, fill: T('text-2') }) +
	text(1128, 572, 'Not an official result', { size: 22, fill: T('text-3'), anchor: 'end' });
/** "Using 2023’s special votes", in the accent colour, so it's clear what the projection comes from. */
const usingLine = (/** @type {number} */ x, /** @type {number} */ y, /** @type {string} */ base, size = 34) =>
	text(x, y, `Using ${base}’s special votes`, { size: fitText(`Using ${base}’s special votes`, size, 1128 - x, 700), weight: 700, fill: T('accent') });

function homeSvg(/** @type {ReturnType<typeof homeData>} */ d) {
	const out = [kicker('New Zealand general election', 82)];
	out.push(text(72, 152, '2026 special votes', { size: 64, weight: 700 }));
	out.push(text(72, 222, 'projection', { size: 64, weight: 700 }));
	out.push(usingLine(72, 276, d.base));
	let y = 342;
	// Up to four rows fit at full size; more get squeezed.
	const changes = d.changes.slice(0, 6);
	const [step, size] = changes.length > 4 ? [30, 24] : [44, 34];
	if (!changes.length) out.push(text(72, y, 'No seat changes', { size: 36, weight: 600 }));
	changes.forEach((c, i) => {
		const cy = y + i * step;
		out.push(`<circle cx="86" cy="${cy - size / 3}" r="${size / 3}" fill="${partyColour(c.id)}"/>`);
		out.push(text(112, cy, c.name, { size, weight: 600 }));
		out.push(text(400, cy, minus(c.change), { size, weight: 700, anchor: 'end' }));
	});
	y += (Math.max(1, changes.length) - 1) * step;
	// Figtree has no → glyph, so these are in words.
	const notes = [];
	if (d.flips.length === 1) notes.push(`${d.flips[0].name} flips to ${d.flips[0].to}`);
	else if (d.flips.length) notes.push(`${d.flips.length} electorates flip`);
	if (d.house.prelim !== d.house.projected) notes.push(`${d.house.projected}-seat House`);
	if (!d.hasElectorates) notes.push('Party vote only');
	if (notes.length) out.push(text(72, y + 50, notes.join(' · '), { size: 28, fill: T('text-2') }));
	// The chart, on the right, as tall as the space allows.
	out.push(`<svg class="hs" x="660" y="56" width="480" height="440">${horseshoe(d)}</svg>`);
	out.push(text(900, 530, 'Projected seats · ringed: gained with specials', { size: 20, fill: T('text-3'), anchor: 'middle' }));
	out.push(footer());
	return out.join('');
}

function electorateSvg(/** @type {NonNullable<ReturnType<typeof electorateData>>} */ d) {
	const out = [kicker(`${SITE_NAME} · ${d.roll === 'maori' ? 'Māori' : 'general'} electorate`)];
	out.push(text(72, 180, d.name, { size: fitText(d.name, 80, 1056, 700), weight: 700 }));
	if (d.omitted) {
		out.push(text(72, 270, 'Not projected', { size: 40, weight: 600 }));
		out.push(text(72, 322, `No ${d.base} electorate vote to project from (by-election).`, { size: 30, fill: T('text-2') }));
		out.push(text(72, 372, `Held at the preliminary leader, ${d.leader.name} (${d.leader.party}).`, { size: 30, fill: T('text-2') }));
	} else {
		const { prelim: a, projected: b } = /** @type {any} */ (d);
		// The badge is a label, so short names ("Labour to Greens"), as in the panels.
		const badge = d.flips ? `Projected to flip from ${a.leader.party} to ${b.leader.party}` : `Projected ${adjective(b.leader.p)} hold`;
		const bw = Math.ceil(textWidth(badge, 28, 600)) + 48;
		out.push(`<rect x="72" y="214" width="${bw}" height="50" rx="25" fill="${d.flips ? partyColour(b.leader.id) : T('surface-2')}"/>`);
		out.push(text(96, 248, badge, { size: 28, weight: 600, fill: d.flips ? '#ffffff' : T('text') }));
		out.push(usingLine(72 + bw + 28, 249, d.base, 28));
		const panel = (/** @type {number} */ x, /** @type {string} */ label, /** @type {any} */ r, strong = false) => [
			`<rect x="${x}" y="300" width="500" height="210" rx="14" fill="${strong ? '#ffffff' : T('surface-2')}" stroke="${T('border')}"/>`,
			`<rect x="${x}" y="300" width="10" height="210" rx="5" fill="${partyColour(r.leader.id)}"/>`,
			text(x + 36, 348, label.toUpperCase(), { size: 20, weight: 600, fill: T('text-3'), spacing: 1.5 }),
			text(x + 36, 400, r.leader.name, { size: fitText(r.leader.name, 40, 440, 700), weight: 700 }),
			text(x + 36, 442, r.leader.party, { size: 28, weight: 600, fill: partyColour(r.leader.id) === T('party-other') ? T('text-2') : partyColour(r.leader.id) }),
			text(x + 36, 486, margin(strong ? 'projected to win' : 'leads', r), { size: fitText(margin(strong ? 'projected to win' : 'leads', r), 28, 440), fill: T('text-2') })
		].join('');
		out.push(panel(72, 'Preliminary count', a));
		out.push(`<path d="M586 405h22m-9-10l10 10-10 10" fill="none" stroke="${T('text-3')}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`);
		out.push(panel(628, 'Projected final', b, true));
	}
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
		cardPng(cardData(pageRoute, baseOf(params.base), params.slug));
