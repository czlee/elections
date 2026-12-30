// Where the weighted-votes chart (WeightedParliament.svelte) puts each MP. Plain JavaScript that only
// imports the same (placeSeats is passed in), so that `npm test` can run it.
import { cutFor } from './circles.js';

/**
 * The weighted chart with space for votes, not MPs: the horseshoe of a House of as many seats as
 * there are votes (120), each party's block as many slots as its votes, and a weighted party's MPs
 * fitted into its block. So Te Pāti Māori's 5 MPs at 0.2 of a vote share one slot, and National's 40
 * MPs at 0.85 fill 34.
 *
 * MPs that divide a slot exactly (a fifth of a vote each, say) share slots, as many to a slot as
 * divide it: they're pieces of it. Any other weighted party's MPs go along the lanes: each lane of
 * the horseshoe is a track (up the left leg, round the arch and down the right leg), and the party's
 * MPs are shared out among the lanes in proportion to its slots in each (largest remainders), then
 * spaced evenly along its stretch of each lane. So MPs in neighbouring lanes needn't line up.
 * On a stretch of only one or two slots (2023's Te Pāti Māori: 6 MPs at ⅔ of a vote, in 4 slots),
 * it's the gaps between the cut-down circles that are even, including those to the seats either side:
 * a cut circle isn't centred on its circle's centre, which shows when there are so few.
 * Unweighted parties' seats are placeSeats()'s, unchanged.
 *
 * Every party's votes must be a whole number, as they are in this fix (a party with overhang gets
 * its share of 120 seats in votes). It isn't made for every case: a very small weight that doesn't
 * divide a slot would leave its MPs too little room, and a weight of 0 no room at all.
 *
 * @param {Record<string, {total: number, electorate: number}>} seats MPs
 * @param {Record<string, number>} weights each party's vote per MP, where it's below 1
 * @param {(seats: any, options: any) => any} placeSeats $common/horseshoe.js's
 * @param {number} P the seat pitch
 * @param {{mark?: Record<string, number>, R?: number}} [options] mark: how many of each party's MPs to
 *   mark, nearest the top centre. R: the seats' radius, for the spacing on short stretches (without it,
 *   they're spaced as on long ones).
 */
export function placeSized(seats, weights, placeSeats, P, { mark = {}, R = 0 } = {}) {
	const weightOf = (/** @type {string} */ p) => weights[p] ?? 1;
	/** @type {Record<string, {total: number, electorate: number}>} */
	const slots = {};
	for (const [p, s] of Object.entries(seats)) {
		if (weightOf(p) === 1) { slots[p] = s; continue; }
		const v = s.total * weightOf(p);
		if (Math.abs(v - Math.round(v)) > 1e-6) throw new Error(`${p}'s ${v} votes aren't a whole number`);
		if (s.electorate !== s.total) throw new Error(`${p} is weighted but has list seats`);
		slots[p] = { total: Math.round(v), electorate: Math.round(v) };
	}
	const plain = Object.fromEntries(Object.entries(mark).filter(([p]) => weightOf(p) === 1));
	const { order, total, geometry, dots } = placeSeats(slots, { mark: plain });
	const { cx, cy, r0 } = geometry;

	const radius = (/** @type {number} */ lane) => r0 + lane * P;
	const inArch = (/** @type {{y: number}} */ d) => d.y <= cy;
	const laneOf = (/** @type {{x: number, y: number}} */ d) =>
		Math.round(((inArch(d) ? Math.hypot(d.x - cx, cy - d.y) : Math.abs(d.x - cx)) - r0) / P);
	/** Seats in each lane of the arch. */
	const archSeats = /** @type {number[]} */ ([]);
	for (const d of dots) if (inArch(d)) archSeats[laneOf(d)] = (archSeats[laneOf(d)] ?? 0) + 1;
	/** How far along its lane's track a seat is: 0 where the left leg meets the arch. */
	const track = (/** @type {{x: number, y: number}} */ d, /** @type {number} */ lane) => {
		const r = radius(lane);
		if (inArch(d)) return (Math.PI - Math.atan2(cy - d.y, d.x - cx)) * r;
		return d.x < cx ? cy - d.y : Math.PI * r + (d.y - cy);
	};
	const pitch = (/** @type {{y: number}} */ d, /** @type {number} */ lane) =>
		inArch(d) ? (Math.PI * radius(lane)) / archSeats[lane] : P;
	/** The point at u along a lane's track, and the track's direction there in degrees (0 is left to right, 90 down the legs). */
	const at = (/** @type {number} */ u, /** @type {number} */ lane) => {
		const r = radius(lane);
		if (u < 0) return { x: cx - r, y: cy - u, rot: 90 };
		if (u > Math.PI * r) return { x: cx + r, y: cy + (u - Math.PI * r), rot: 90 };
		const a = Math.PI - u / r;
		return { x: cx + r * Math.cos(a), y: cy - r * Math.sin(a), rot: 90 - (a * 180) / Math.PI };
	};
	/** How far an MP is from the top centre, as an angle round the arch (legs carry on past it). */
	const fromTop = (/** @type {{u: number, lane: number}} */ m) => Math.abs(m.u / radius(m.lane) - Math.PI / 2);

	/**
	 * @typedef {{x: number, y: number, rot: number, party: string, electorate: boolean, marked: boolean,
	 *   lane: number, u: number, slot?: object, piece?: number}} Mp
	 * x, y: its centre (for a piece, its slot's); rot: the track's direction (0 for an upright seat);
	 * slot and piece: for MPs that divide a slot exactly, the slot they share and which piece this is.
	 */
	/** @type {Mp[]} */
	const mps = [];
	for (const p of order) {
		const own = dots.filter((/** @type {any} */ d) => d.party === p);
		if (weightOf(p) === 1) {
			for (const d of own) mps.push({ ...d, rot: 0, lane: laneOf(d), u: track(d, laneOf(d)) });
			continue;
		}
		/** @type {Mp[]} */
		const block = [];
		const perSlot = 1 / weightOf(p);
		if (Math.abs(perSlot - Math.round(perSlot)) < 1e-9) {
			// Pieces of slots.
			for (const d of own) {
				const lane = laneOf(d), u = track(d, lane);
				for (let j = 0; j < Math.round(perSlot); j++) {
					block.push({ x: d.x, y: d.y, rot: 0, party: p, electorate: true, marked: false, lane, u, slot: d, piece: j });
				}
			}
		} else {
			// Along the lanes: this party's stretch of each lane, and MPs per lane in proportion to its
			// slots, by largest remainders.
			/** @type {Map<number, {from: number, to: number, slots: number}>} */
			const lanes = new Map();
			for (const d of own) {
				const lane = laneOf(d), u = track(d, lane), h = pitch(d, lane) / 2;
				const l = lanes.get(lane) ?? { from: Infinity, to: -Infinity, slots: 0 };
				lanes.set(lane, { from: Math.min(l.from, u - h), to: Math.max(l.to, u + h), slots: l.slots + 1 });
			}
			const n = seats[p].total, w = weightOf(p);
			const quotas = [...lanes].map(([lane, l]) => {
				const k = Math.floor(l.slots / w + 1e-9);
				return { lane, l, k, q: l.slots / w - k };
			});
			let left = n - quotas.reduce((a, x) => a + x.k, 0);
			for (const x of [...quotas].sort((a, b) => b.q - a.q || a.lane - b.lane)) if (left-- > 0) x.k++;
			for (const { lane, l, k } of quotas) {
				const step = (l.to - l.from) / k;
				const us = Array.from({ length: k }, (_, j) => l.from + (j + 0.5) * step);
				if (R && l.slots <= 2) {
					// How far each reaches back and ahead: R, but only to its cut on the side facing the top.
					const c = cutFor(R, w), before = (/** @type {number} */ u) => u < (Math.PI * radius(lane)) / 2;
					const back = us.map((u) => (before(u) ? R : c)), ahead = us.map((u) => (before(u) ? c : R));
					// The room between the edges of the seats either side, less what the MPs take.
					const spare = (l.to - l.from) / l.slots - 2 * R, length = back.reduce((a, b) => a + b, 0) + ahead.reduce((a, b) => a + b, 0);
					const gap = (l.to - l.from + spare - length) / (k + 1);
					let edge = l.from - spare / 2;
					for (let j = 0; j < k; j++) {
						us[j] = edge + gap + back[j];
						edge = us[j] + ahead[j];
					}
				}
				for (const u of us) {
					block.push({ ...at(u, lane), party: p, electorate: true, marked: false, lane, u });
				}
			}
		}
		// Mark the ones nearest the top centre (a slot's pieces are all as near; the chart picks which).
		for (const m of [...block].sort((a, b) => fromTop(a) - fromTop(b)).slice(0, mark[p] ?? 0)) m.marked = true;
		mps.push(...block);
	}
	return { order, total, geometry, mps };
}
