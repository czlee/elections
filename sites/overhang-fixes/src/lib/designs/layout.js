// Second-class: kept only for the weighted-votes chart designs page (/weighted-votes/designs/), not
// used by the site's own pages. Fix it only if that page breaks. Layouts for the designs not chosen:
// version 1's leaning majority line (majorityLine), and a copy of src/lib/weighted.js's placeSized
// with the options versions 2 and 3 tried (placeSizedVariants: squares' lengths and outlines, an even
// share of MPs among the lanes, and slivers along the lane in place of a slot's pieces).
//
// Where WeightedParliament.svelte draws its majority line: at the point round the horseshoe where half
// the votes in the House are on each side, counting each seat as its MP's vote weight. With every
// weight 1, that's where $common/Parliament.svelte draws it, straight up through the top of the arch.
// Plain JavaScript with no imports, so that `npm test` can run it.

/**
 * The majority line's ends. In the arch, it runs out from the arch's centre, at an angle that
 * splits the votes in half: seats are in order of angle round the arch (across all its lanes), so
 * every seat before the line is on one side of it and every seat after on the other. A seat the
 * line falls inside (its vote is split) has the line through it, in proportion. In a leg it's a
 * line across the leg, at the nearest row boundary.
 * @param {{x: number, y: number, party: string}[]} dots in order round the horseshoe (placeSeats)
 * @param {(party: string) => number} weightOf each party's vote per MP
 * @param {{cx: number, cy: number, r0: number, lanes: number, leg: number, scale: number}} geometry
 * @param {number} P the seat pitch
 */
export function majorityLine(dots, weightOf, geometry, P) {
	const { cx, cy, r0, lanes, leg, scale } = geometry;
	const n = dots.length;
	const ws = dots.map((d) => weightOf(d.party));
	const half = ws.reduce((a, b) => a + b, 0) / 2;
	// The seat the halfway point falls in, and how far through it: t is the line's place in seat
	// numbers, where the boundary between seats k and k + 1 is k + 0.5.
	let k = 0, before = 0;
	while (k < n - 1 && before + ws[k] < half - 1e-9) before += ws[k++];
	const t = k - 0.5 + (half - before) / ws[k];

	// The radii the line runs between: the same as $common/Parliament.svelte's.
	const inner = r0 - P * 1.6 * scale, outer = r0 + P * (lanes - 0.4);
	const lo = Math.floor(t), hi = lo + 1;
	if (lo >= leg && hi < n - leg) {
		const angle = (/** @type {number} */ i) => Math.atan2(cy - dots[i].y, dots[i].x - cx);
		const a = angle(lo) + (t - lo) * (angle(hi) - angle(lo));
		const at = (/** @type {number} */ r) => [cx + r * Math.cos(a), cy - r * Math.sin(a)];
		const [x1, y1] = at(outer), [x2, y2] = at(inner);
		return { x1, y1, x2, y2 };
	}
	// In a leg: across it, at the row boundary nearest the halfway point (rows count up from the
	// bottom, and the left leg's seats come first).
	const left = lo < leg;
	const rows = Math.round((left ? t + 0.5 : n - (t + 0.5)) / lanes);
	const y = cy + (leg / lanes - rows) * P;
	const sign = left ? -1 : 1;
	return { x1: cx + sign * (outer + P * 0.5), y1: y, x2: cx + sign * (r0 - P * 0.5), y2: y };
}

/**
 * The weighted chart with space for votes, not MPs: the horseshoe of a House of as many seats as
 * there are votes (120), each party's block as many slots as its votes, and a weighted party's MPs
 * shrunk to fit its block, each its vote's share of a slot. So Te Pāti Māori's 5 MPs at 0.2 of a vote
 * share one slot, and National's 40 MPs at 0.85 fill 34.
 *
 * Each lane of the horseshoe is a track: up the left leg, round the arch and down the right leg. A
 * weighted party's MPs are shared out among the lanes in proportion to its slots in each (largest
 * remainders), and spaced evenly along its stretch of each lane, so an MP's length along the track is
 * close to its weight (not exactly, where the shares don't divide evenly), and MPs in neighbouring
 * lanes needn't line up. Unweighted parties' seats are placeSeats()'s, unchanged.
 *
 * Every party's votes must be a whole number, as they are in this fix (a party with overhang gets
 * its share of 120 seats in votes).
 *
 * @param {Record<string, {total: number, electorate: number}>} seats MPs
 * @param {Record<string, number>} weights each party's vote per MP, where it's below 1
 * @param {(seats: any, options: any) => any} placeSeats $common/horseshoe.js's
 * @param {number} P the seat pitch
 * @param {number} S a seat's side
 * @param {{mark?: Record<string, number>, spread?: 'proportional' | 'even', strips?: boolean}} [options]
 *   mark: how many of each party's MPs to mark, nearest the top centre.
 *   spread: how a weighted party's MPs are shared among the lanes: in proportion to its slots in each
 *   (the default), or as evenly as possible (the lanes with most slots taking any left over), so
 *   that, in a leg, the n-th MP from the end in each lane is level-ish.
 *   strips: whether MPs that divide a slot exactly share it as strips side by side, upright (the
 *   default), or are laid along the lane like any other weighted MPs.
 */
export function placeSizedVariants(seats, weights, placeSeats, P, S, { mark = {}, spread = 'proportional', strips: inStrips = true } = {}) {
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
	/**
	 * The point `across` out from the track at u in a lane (outwards is positive), and the track's
	 * direction there in degrees (0 is left to right, 90 down the legs).
	 */
	const at = (/** @type {number} */ u, /** @type {number} */ lane, across = 0) => {
		const r = radius(lane);
		if (u < 0) return { x: cx - r - across, y: cy - u, rot: 90 };
		if (u > Math.PI * r) return { x: cx + r + across, y: cy + (u - Math.PI * r), rot: 90 };
		const a = Math.PI - u / r;
		return { x: cx + (r + across) * Math.cos(a), y: cy - (r + across) * Math.sin(a), rot: 90 - (a * 180) / Math.PI };
	};

	/**
	 * @typedef {{x: number, y: number, rot: number, len: number, party: string, electorate: boolean,
	 *   marked: boolean, lane: number, u: number, slot?: object}} Mp
	 * len: its length along the track, or across its slot for a strip; rot: the track's direction (0
	 * for an upright seat or strip); slot: a strip's slot, for MPs that divide one exactly.
	 */
	/** @type {Mp[]} */
	const mps = [];
	for (const p of order) {
		const own = dots.filter((/** @type {any} */ d) => d.party === p);
		if (weightOf(p) === 1) {
			for (const d of own) mps.push({ ...d, rot: 0, len: S, lane: laneOf(d), u: track(d, laneOf(d)) });
			continue;
		}
		// MPs that divide a slot exactly (a fifth of a vote each, say): each slot an upright square like
		// the others, in strips side by side, the ones nearest the top centre marked.
		const perSlot = 1 / weightOf(p);
		if (inStrips && Math.abs(perSlot - Math.round(perSlot)) < 1e-9) {
			const k = Math.round(perSlot), strips = [];
			for (const d of own) {
				const lane = laneOf(d), u = track(d, lane);
				for (let j = 0; j < k; j++) {
					strips.push({ x: d.x - S / 2 + ((j + 0.5) * S) / k, y: d.y, rot: 0, len: S / k, party: p, electorate: true,
						marked: false, lane, u, slot: d });
				}
			}
			const key = (/** @type {any} */ m) => Math.abs(m.u / radius(m.lane) - Math.PI / 2) * 1000 + Math.abs(m.x - cx);
			for (const m of [...strips].sort((a, b) => key(a) - key(b)).slice(0, mark[p] ?? 0)) m.marked = true;
			mps.push(...strips);
			continue;
		}
		// Otherwise, this party's stretch of each lane.
		/** @type {Map<number, {from: number, to: number, slots: number}>} */
		const lanes = new Map();
		for (const d of own) {
			const lane = laneOf(d), u = track(d, lane), h = pitch(d, lane) / 2;
			const l = lanes.get(lane) ?? { from: Infinity, to: -Infinity, slots: 0 };
			lanes.set(lane, { from: Math.min(l.from, u - h), to: Math.max(l.to, u + h), slots: l.slots + 1 });
		}
		// MPs per lane: in proportion to its slots, by largest remainders, or evenly.
		const n = seats[p].total, w = weightOf(p);
		const quotas = [...lanes].map(([lane, l]) => spread === 'even'
			? { lane, l, q: l.slots, k: Math.floor(n / lanes.size) }
			: { lane, l, q: l.slots / w - Math.floor(l.slots / w + 1e-9), k: Math.floor(l.slots / w + 1e-9) });
		let left = n - quotas.reduce((a, x) => a + x.k, 0);
		for (const x of [...quotas].sort((a, b) => b.q - a.q || a.lane - b.lane)) if (left-- > 0) x.k++;
		const before = mps.length;
		for (const { lane, l, k } of quotas) {
			// Each MP a k-th of the stretch, drawn as its share of the slots' squares (so 5 MPs in one
			// slot are a square in five).
			const step = (l.to - l.from) / k;
			for (let j = 0; j < k; j++) {
				const u = l.from + (j + 0.5) * step;
				mps.push({ ...at(u, lane), len: (S * l.slots) / k, party: p, electorate: true, marked: false, lane, u });
			}
		}
		// Mark the ones nearest the top centre.
		const block = mps.slice(before);
		const fromTop = (/** @type {Mp} */ m) => Math.abs(m.u / radius(m.lane) - Math.PI / 2);
		for (const m of [...block].sort((a, b) => fromTop(a) - fromTop(b)).slice(0, mark[p] ?? 0)) m.marked = true;
	}

	/**
	 * Outlines round the marked MPs, as SVG paths, following the track's curve: one round each marked
	 * MP, as on the usual chart (packed closer, neighbours' outlines overlap a little more than its
	 * do). But MPs that divide a slot exactly share one outline: round the marked strips in a slot,
	 * or round each run of marked slivers next to each other in a lane, as they're pieces of one
	 * seat's space, too thin for an outline each. Next to an unmarked piece, that outline runs along
	 * the cut between them, not outside, so the unmarked piece is plainly left out.
	 */
	const halos = [];
	const pad = 2.2;
	const outline = (/** @type {number} */ from, /** @type {number} */ to, /** @type {number} */ lane) => {
		const steps = Math.max(1, Math.ceil((to - from) / 4));
		const edge = (/** @type {number} */ across) =>
			Array.from({ length: steps + 1 }, (_, i) => at(from + ((to - from) * i) / steps, lane, across));
		const pts = [...edge(S / 2 + pad), ...edge(-S / 2 - pad).reverse()];
		return 'M' + pts.map((q) => `${q.x.toFixed(2)} ${q.y.toFixed(2)}`).join('L') + 'Z';
	};
	/** @type {Map<string, Mp[]>} slivers (MPs that divide a slot exactly) in each lane, along it */
	const byLane = new Map();
	/** @type {Map<object, Mp[]>} */
	const bySlot = new Map();
	for (const m of mps) {
		if (m.slot) {
			if (m.marked) bySlot.set(m.slot, [...(bySlot.get(m.slot) ?? []), m]);
			continue;
		}
		if (weightOf(m.party) === 1) {
			if (m.marked) halos.push(`M${m.x - S / 2 - pad} ${m.y - S / 2 - pad}h${S + 2 * pad}v${S + 2 * pad}h${-S - 2 * pad}Z`);
			continue;
		}
		const perSlot = 1 / weightOf(m.party);
		if (Math.abs(perSlot - Math.round(perSlot)) < 1e-9) {
			const key = `${m.party} ${m.lane}`;
			byLane.set(key, [...(byLane.get(key) ?? []), m]);
		} else if (m.marked) halos.push(outline(m.u - m.len / 2 - pad, m.u + m.len / 2 + pad, m.lane));
	}
	for (const lane of byLane.values()) {
		lane.sort((a, b) => a.u - b.u);
		// Runs of marked MPs, split where an unmarked one comes between. Next to an unmarked one, the
		// outline ends halfway across the gap between them (where a cut would be).
		const mid = (/** @type {Mp} */ a, /** @type {Mp} */ b) => (a.u + a.len / 2 + b.u - b.len / 2) / 2;
		for (let i = 0; i < lane.length; i++) {
			if (!lane[i].marked) continue;
			let j = i;
			while (j + 1 < lane.length && lane[j + 1].marked) j++;
			const from = i > 0 ? mid(lane[i - 1], lane[i]) : lane[i].u - lane[i].len / 2 - pad;
			const to = j + 1 < lane.length ? mid(lane[j], lane[j + 1]) : lane[j].u + lane[j].len / 2 + pad;
			halos.push(outline(from, to, lane[i].lane));
			i = j;
		}
	}
	for (const [slot, strips] of bySlot) {
		// Out by pad, but along the cut on a side where an unmarked strip is.
		const a = Math.min(...strips.map((m) => m.x - m.len / 2)), b = Math.max(...strips.map((m) => m.x + m.len / 2));
		const { x: sx, y } = /** @type {{x: number, y: number}} */ (slot);
		const x0 = a > sx - S / 2 + 1e-9 ? a : a - pad, x1 = b < sx + S / 2 - 1e-9 ? b : b + pad;
		halos.push(`M${x0} ${y - S / 2 - pad}H${x1}V${y + S / 2 + pad}H${x0}Z`);
	}
	return { order, total, geometry, mps, halos };
}
