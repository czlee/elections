// Social preview metadata (titles, descriptions) and the 1200×630 PNG cards
// that og:image points to. Each page's card is prerendered by an og.png
// endpoint next to it; the page's meta and its card come from the same
// cardData(), so the description and the image always agree, and the image
// URL carries a hash of that data and of the code that draws the card, so
// social platforms refetch it when the numbers or the design change.
// Adapted from the maori-to-general site's og.js.
import { createHash } from 'node:crypto';
import { error } from '@sveltejs/kit';
import { Resvg } from '@resvg/resvg-js';
import { cardKit, COMMON_SOURCE } from '$common/og.js';
import { votes, candidateName } from '$common/format.js';
import { party } from '$common/parties.js';
import { prose, possessive } from '$common/grammar.js';
import { DATA, ELECTIONS, blocsOf, partyKey, seatsOf } from '#lib/elections.js';
import appCss from '../../app.css?raw';
import ogSource from './og.js?raw';

export const SITE_NAME = 'New Zealand election margins';
/** Where the site is served; og:url and og:image must be absolute. */
export const SITE_ORIGIN = 'https://czlee.nz';
export const CARD = { width: 1200, height: 630 };

const SITE_DESCRIPTION =
	'How many party votes it would take for a party to gain or lose a seat, and the closest electorates, for New Zealand general elections.';

/** Seats by party key, with each party's change from `base` (the actual House) to `house`. */
const changedParties = (/** @type {any} */ base, /** @type {any} */ house) => {
	const was = seatsOf(base), now = seatsOf(house);
	return Object.keys(now).filter((id) => now[id].total !== (was[id]?.total ?? 0))
		.map((id) => ({ id, change: now[id].total - (was[id]?.total ?? 0) }));
};

/**
 * The party closest to gaining (`dir` 'gain') or losing ('lose') a seat: the
 * smallest number of party votes, more or fewer, that would do it.
 */
function closestParty(/** @type {any} */ d, /** @type {'gain' | 'lose'} */ dir) {
	/** @type {any} */
	let best = null;
	for (const p of d.parties) {
		const s = p[dir];
		if (s && (!best || s.votes < best.votes)) best = { p, dir, votes: s.votes, house: s.house };
	}
	if (!best) return null;
	// Who gets the seat a party loses, or loses the seat a party gains (the other side of the same swap).
	const other = changedParties(d.house, best.house).filter((c) => c.id !== partyKey(best.p) && c.change * (best.dir === 'gain' ? -1 : 1) > 0);
	const known = new Map([...d.parties, ...d.house.parties].map((/** @type {any} */ p) => [partyKey(p), p]));
	const o = other.length === 1 ? known.get(other[0].id) : undefined;
	return { id: partyKey(best.p), name: best.p.name, party: party(best.p.id, best.p.party, d.election),
		dir: /** @type {'gain' | 'lose'} */ (best.dir), votes: best.votes, other: o ? party(o.id, o.party, d.election) : null };
}

/** The closest loss and the closest gain (either may be missing). */
const closestBoth = (/** @type {any} */ d) => ({ lose: closestParty(d, 'lose'), gain: closestParty(d, 'gain') });

/** The closest electorate, if the data has any. */
function closestElectorate(/** @type {any} */ d) {
	const e = d.electorates?.[0];
	if (!e) return null;
	return { name: e.electorate, margin: e.margin, winner: e.winner_party_name ?? 'Independent',
		runnerUp: e.runner_up_party_name ?? 'Independent', winnerName: candidateName(e.winner) };
}

/** Everything an election's card (and its page's description) shows. */
function electionData(/** @type {string} */ id) {
	const e = ELECTIONS.find((x) => x.id === id);
	const d = DATA[id];
	if (!e || !d) return null;
	const names = Object.fromEntries([...d.parties, ...d.house.parties].map((/** @type {any} */ p) => [partyKey(p), p.name]));
	return {
		kind: 'election', year: e.year, prelim: e.prelim,
		closest: closestBoth(d), electorate: closestElectorate(d),
		seats: seatsOf(d.house), names: { independent: 'Independent', ...names },
		houseSize: /** @type {number} */ (d.house.house), totalSeats: /** @type {number} */ (d.total_seats)
	};
}

/** The home card's data when there's no 2026 final result to feature: static, with no results on it. */
const homeData = () => ({ kind: /** @type {const} */ ('home') });

/**
 * The card for a page: an election's, or for the home page the 2026 final results' card (the
 * static home card if there's no 2026 final). Platforms cache a card by its page's URL, so
 * the home URL needs a rescrape (Facebook Sharing Debugger, LinkedIn Post Inspector) when this changes.
 */
export function cardData(/** @type {string | undefined} */ election) {
	return (election ? electionData(election) : electionData('2026')) || homeData();
}

// Card images use short names ("give Greens a seat"); the page description uses prose names ("the Greens").
const sentence = (/** @type {NonNullable<ReturnType<typeof closestParty>>} */ c) =>
	c.dir === 'gain'
		? `${votes(c.votes)} more party votes would give ${prose(c.party)} an extra seat${c.other ? `, taking one from ${prose(c.other)}` : ''}`
		: `${votes(c.votes)} fewer party votes would cost ${prose(c.party)} a seat${c.other ? `, which would go to ${prose(c.other)}` : ''}`;

/** Everything that draws a card, so a design change gives it a new URL too. */
const LAYOUT = ogSource + COMMON_SOURCE + appCss;

/** Title, description and image version for a page. */
export function pageMeta(/** @type {string | undefined} */ election) {
	const data = cardData(election);
	const version = createHash('sha1').update(JSON.stringify(data)).update(LAYOUT).digest('hex').slice(0, 10);
	if (data.kind === 'election') {
		const d = /** @type {NonNullable<ReturnType<typeof electionData>>} */ (data);
		const parts = [d.closest.lose && `${sentence(d.closest.lose)}.`, d.closest.gain && `${sentence(d.closest.gain)}.`,
			d.electorate && `Closest electorate: ${d.electorate.name}, by ${votes(d.electorate.margin)} ${d.electorate.margin === 1 ? 'vote' : 'votes'}.`,
			d.prelim ? 'Based on the preliminary count.' : ''].filter(Boolean);
		return {
			title: `${d.year} ${SITE_NAME}${d.prelim ? ' (preliminary)' : ''}`,
			description: parts.join(' ') ||
				`How many party votes it would take for each party to gain or lose a seat at the ${d.year} New Zealand general election, and the closest electorates.`,
			version
		};
	}
	return { title: SITE_NAME, description: SITE_DESCRIPTION, version };
}

// ---------------------------------------------------------------------------
// Rendering

const { T, partyColour, text, fitText, wrap, horseshoe: drawHorseshoe, frame, png } = cardKit({ css: appCss, Resvg });

/** The site's horseshoe chart, as drawn on a card. */
function horseshoe(/** @type {NonNullable<ReturnType<typeof electionData>>} */ d) {
	return drawHorseshoe({ seats: d.seats, names: d.names, blocs: blocsOf(d.year), majority: Math.floor(d.houseSize / 2) + 1, overhang: Math.max(0, d.houseSize - d.totalSeats) });
}

const kicker = (/** @type {string} */ s, y = 92) =>
	text(72, y, s.toUpperCase(), { size: 22, weight: 600, fill: T('text-3'), spacing: 2 });
const footer = (/** @type {string} */ note) =>
	text(72, 572, 'czlee.nz/elections/margins', { size: 24, weight: 600, fill: T('text-2') }) +
	text(1128, 572, note, { size: 22, fill: T('text-3'), anchor: 'end' });

/** A dot in a party's colour with its name, for a card row. */
const partyDot = (/** @type {string} */ id, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ r = 10) =>
	`<circle cx="${x}" cy="${y}" r="${r}" fill="${partyColour(id)}"/>`;

function electionSvg(/** @type {NonNullable<ReturnType<typeof electionData>>} */ d) {
	const out = [kicker(`New Zealand general election${d.prelim ? ' · preliminary count' : ''}`, 82)];
	out.push(text(72, 150, `${d.year} election margins`, { size: 56, weight: 700 }));
	let y = 206;
	for (const c of [d.closest.lose, d.closest.gain]) {
		if (!c) continue;
		out.push(text(72, y, (c.dir === 'gain' ? 'Closest to gaining a seat' : 'Closest to losing a seat').toUpperCase(),
			{ size: 20, weight: 600, fill: T('text-3'), spacing: 1.5 }));
		out.push(partyDot(c.id, 86, y + 38, 12));
		const head = `${c.name}: ${votes(c.votes)} votes`;
		out.push(text(110, y + 52, head, { size: fitText(head, 46, 480, 700), weight: 700, fill: T('text') }));
		const rest = c.dir === 'gain'
			? `more party votes would give ${c.party.short} an extra seat${c.other ? `, at ${possessive(c.other, c.other.short)} expense` : ''}`
			: `fewer party votes would cost ${c.party.short} a seat${c.other ? `, which would go to ${c.other.short}` : ''}`;
		const lines = wrap(rest, 26, 560);
		lines.forEach((l, i) => out.push(text(72, y + 90 + i * 32, l, { size: 26, fill: T('text-2') })));
		y += 90 + lines.length * 32 + 36;
	}
	out.push(`<svg class="hs" x="660" y="56" width="480" height="440">${horseshoe(d)}</svg>`);
	out.push(text(900, 530, 'The House · filled: electorate, ring: list', { size: 20, fill: T('text-3'), anchor: 'middle' }));
	out.push(footer(d.prelim ? 'Preliminary count · not an official result' : 'Not an official result'));
	return out.join('');
}

function homeSvg() {
	const out = [kicker('New Zealand general elections', 82)];
	out.push(text(72, 160, 'Election margins', { size: 72, weight: 700 }));
	out.push(text(72, 226, 'How many party votes it takes to gain or lose a seat', { size: 32, fill: T('text-2') }));
	const rows = [
		['Closest to losing a seat', 'how many fewer party votes would cost a party a seat'],
		['Closest to gaining a seat', 'how many more party votes would win one'],
		['Closest electorates', 'the narrowest margins between the winner and runner-up']
	];
	rows.forEach(([head, rest], i) => {
		const y = 320 + i * 84;
		out.push(`<rect x="72" y="${y - 34}" width="8" height="64" rx="4" fill="${T('accent')}"/>`);
		out.push(text(100, y - 2, head, { size: 34, weight: 700 }));
		out.push(text(100, y + 28, rest, { size: 26, fill: T('text-2') }));
	});
	out.push(footer('Not an official result'));
	return out.join('');
}

/** The card as SVG markup. */
export function cardSvg(/** @type {ReturnType<typeof cardData>} */ d) {
	const inner = d.kind === 'election' ? electionSvg(/** @type {any} */ (d)) : homeSvg();
	return frame(CARD, inner);
}

/** The card as a PNG response. */
export function cardPng(/** @type {ReturnType<typeof cardData>} */ d) {
	return png(CARD, cardSvg(d));
}

/** The GET handler for the og.png endpoint next to a page. */
export const ogGet = () =>
	(/** @type {{params: Record<string, string | undefined>}} */ { params }) => {
		if (params.election && !electionData(params.election)) error(404, 'No such election');
		return cardPng(cardData(params.election));
	};

// ---------------------------------------------------------------------------
// A square card (1080×1080), for posting where a link preview isn't what's shown

export const SQUARE = { width: 1080, height: 1080 };

function squareElectionSvg(/** @type {NonNullable<ReturnType<typeof electionData>>} */ d) {
	const out = [kicker(`New Zealand general election${d.prelim ? ' · preliminary count' : ''}`, 88)];
	out.push(text(72, 164, `${d.year} election margins`, { size: 72, weight: 700 }));
	let y = 234;
	for (const c of [d.closest.lose, d.closest.gain]) {
		if (!c) continue;
		out.push(text(72, y, (c.dir === 'gain' ? 'Closest to gaining a seat' : 'Closest to losing a seat').toUpperCase(),
			{ size: 22, weight: 600, fill: T('text-3'), spacing: 1.5 }));
		out.push(partyDot(c.id, 88, y + 46, 14));
		const head = `${c.name}: ${votes(c.votes)} votes`;
		out.push(text(116, y + 62, head, { size: fitText(head, 54, 880, 700), weight: 700, fill: T('text') }));
		const rest = c.dir === 'gain'
			? `more party votes would give ${c.party.short} an extra seat${c.other ? `, at ${possessive(c.other, c.other.short)} expense` : ''}`
			: `fewer party votes would cost ${c.party.short} a seat${c.other ? `, which would go to ${c.other.short}` : ''}`;
		const lines = wrap(rest, 26, 936);
		lines.forEach((l, i) => out.push(text(72, y + 102 + i * 32, l, { size: 26, fill: T('text-2') })));
		y += 102 + lines.length * 32 + 30;
	}
	const top = y, bottom = 980, size = bottom - top;
	// The chart is taller than wide; give it the whole box and it fits by height, centred.
	out.push(`<svg class="hs" x="${(SQUARE.width - size) / 2}" y="${top}" width="${size}" height="${size}">${horseshoe(d)}</svg>`);
	out.push(text(72, 1022, 'czlee.nz/elections/margins', { size: 26, weight: 600, fill: T('text-2') }));
	out.push(text(1008, 1022, d.prelim ? 'Preliminary count · not an official result' : 'Not an official result',
		{ size: 22, fill: T('text-3'), anchor: 'end' }));
	return out.join('');
}

/** An SVG card of `size` (inner markup `inner`, on the standard background with the accent bar) as a PNG response. */
function sizedPng(/** @type {{width: number, height: number}} */ size, /** @type {string} */ inner) {
	return png(size, frame(size, inner));
}

/** The square card for an election as a PNG response, or a 404 if there's no such election. */
export function squarePng(/** @type {string} */ id) {
	const d = electionData(id);
	if (!d) error(404, 'No such election');
	return sizedPng(SQUARE, squareElectionSvg(d));
}

// ---------------------------------------------------------------------------
// A 9:16 card (1080×1920), for Instagram stories. Stories cover roughly the top 250px and
// bottom 250px with the app's own UI, so nothing important goes there.

export const STORY = { width: 1080, height: 1920 };

function storyElectionSvg(/** @type {NonNullable<ReturnType<typeof electionData>>} */ d) {
	const out = [kicker(`New Zealand general election${d.prelim ? ' · preliminary count' : ''}`, 300)];
	out.push(text(72, 384, `${d.year} election margins`, { size: 80, weight: 700 }));
	const sub = wrap('How many more or fewer party votes would it have taken for a party to gain or lose a seat?', 34, 936, 700);
	sub.forEach((l, i) => out.push(text(72, 438 + i * 44, l, { size: 34, weight: 700, fill: T('accent') })));
	let y = 438 + (sub.length - 1) * 44 + 84;
	for (const c of [d.closest.lose, d.closest.gain]) {
		if (!c) continue;
		out.push(text(72, y, (c.dir === 'gain' ? 'Closest to gaining a seat' : 'Closest to losing a seat').toUpperCase(),
			{ size: 24, weight: 600, fill: T('text-3'), spacing: 1.5 }));
		out.push(partyDot(c.id, 88, y + 52, 15));
		const head = `${c.name}: ${votes(c.votes)} votes`;
		out.push(text(118, y + 70, head, { size: fitText(head, 60, 880, 700), weight: 700, fill: T('text') }));
		const rest = c.dir === 'gain'
			? `more party votes would give ${c.party.short} an extra seat${c.other ? `, at ${possessive(c.other, c.other.short)} expense` : ''}`
			: `fewer party votes would cost ${c.party.short} a seat${c.other ? `, which would go to ${c.other.short}` : ''}`;
		const lines = wrap(rest, 30, 936);
		lines.forEach((l, i) => out.push(text(72, y + 116 + i * 38, l, { size: 30, fill: T('text-2') })));
		y += 116 + lines.length * 38 + 40;
	}
	const top = y, bottom = 1640, size = Math.min(bottom - top, 1080);
	out.push(`<svg class="hs" x="${(STORY.width - size) / 2}" y="${top}" width="${size}" height="${size}">${horseshoe(d)}</svg>`);
	out.push(text(72, 1692, 'czlee.nz/elections/margins', { size: 28, weight: 600, fill: T('text-2') }));
	out.push(text(1008, 1692, d.prelim ? 'Preliminary count · not an official result' : 'Not an official result',
		{ size: 22, fill: T('text-3'), anchor: 'end' }));
	return out.join('');
}

/** The 9:16 card for an election as a PNG response, or a 404 if there's no such election. */
export function storyPng(/** @type {string} */ id) {
	const d = electionData(id);
	if (!d) error(404, 'No such election');
	return sizedPng(STORY, storyElectionSvg(d));
}
