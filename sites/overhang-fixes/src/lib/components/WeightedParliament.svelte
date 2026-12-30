<script>
	import { colour } from '$common/parties.js';
	import Term from '$common/Term.svelte';
	import { LEFT, MIDDLE, RIGHT, P, R, placeSeats } from '$common/horseshoe.js';
	import { placeSized } from '#lib/weighted.js';
	import { cutFor, chipPath, chipPoints, wedgePath, hullOutline, pieOutline } from '#lib/circles.js';

	/**
	 * The horseshoe chamber chart for weighted MP votes, with space for votes, not MPs: the 120-slot
	 * horseshoe of placeSized() (src/lib/weighted.js), each party taking its votes in space, on the
	 * shared seat layout ($common/horseshoe.js). Here rather than in $common because only this fix
	 * weights MPs' votes. (The designs tried before this one, and its other options, are in
	 * src/lib/designs/, for the designs page only.)
	 *
	 * A weighted MP is a circle with a slice cut off, so what's left is its share of a vote: the cut
	 * across the lane, facing the top of the chart. They're packed closer than full circles, so they fit
	 * in the party's slots: every one the same size, the spacing differing from lane to lane. MPs that
	 * divide a slot exactly (Te Pāti Māori's five fifths) share a circle, as a pie, its slices split by
	 * thin lines. Everything counts votes, not seats: the party list, the bloc totals and the House size
	 * in the middle (with the MPs under it). The majority line is straight up, as half the votes are
	 * on each side of the top.
	 *
	 * @type {{
	 *   seats: Record<string, {total: number, electorate: number}>,
	 *   names: Record<string, string>,
	 *   weights: Record<string, number>,
	 *   mark?: Record<string, number>,
	 *   highlightLabel?: string,
	 *   majority: number,
	 *   weightLabel?: string,
	 *   compact?: boolean,
	 *   focus?: string,
	 *   svgBlocs?: boolean
	 * }}
	 * weights: each party's vote per MP, where it's below 1.
	 * mark: how many of each party's MPs to mark, nearest the top centre (e.g. its overhang).
	 * weightLabel: the legend's word for a cut-down seat.
	 * compact: a thumbnail: only the seats, the majority line and the votes in the House, large, inside
	 * the arch; no bloc totals, party list or legend.
	 * focus: a party to crop the chart to (a close-up: no labels, list or legend).
	 * svgBlocs: draw the bloc totals as plain SVG text, for the social cards (as in $common/Parliament.svelte).
	 */
	let {
		seats, names, weights, mark = {}, highlightLabel = '', majority, weightLabel = 'less than a full vote',
		compact = false, focus, svgBlocs = false
	} = $props();
	const PAD = 2.2; // a halo's distance outside what it marks
	const weightOf = (/** @type {string} */ p) => weights[p] ?? 1;
	const fraction = (/** @type {number} */ w) => (w === 1 ? 'a full vote' : `${+w.toFixed(2)} of a vote`);

	const laid = $derived(placeSized(seats, weights, placeSeats, P, { mark, R }));
	const order = $derived(laid.order);
	const total = $derived(Object.values(seats).reduce((a, s) => a + s.total, 0));
	const geometry = $derived(laid.geometry);
	const R0 = $derived(geometry.r0);
	const s = $derived(geometry.scale);
	const fontSize = (/** @type {number} */ px) => (s === 1 ? undefined : `${px * s}px`);
	const countOf = (/** @type {string} */ p) => (seats[p]?.total ?? 0) * weightOf(p);
	const fmtCount = (/** @type {number} */ n) => String(+n.toFixed(2));
	const blocTotal = (/** @type {string[]} */ ps) => fmtCount(ps.reduce((a, p) => a + countOf(p), 0));
	const votes = $derived(fmtCount(order.reduce((a, p) => a + countOf(p), 0)));
	/** The top of the chart, in the middle: what "nearest the top centre" is nearest to. */
	const top = $derived({ x: geometry.cx, y: geometry.cy - R0 - P * geometry.lanes });

	/** A shape's points, from its own frame (rotated by rot degrees, then moved to x, y) to the chart's. */
	const place = (/** @type {number[][]} */ pts, /** @type {number} */ x, /** @type {number} */ y, rot = 0) => {
		const a = (rot * Math.PI) / 180, c = Math.cos(a), sn = Math.sin(a);
		return pts.map(([px, py]) => [x + px * c - py * sn, y + px * sn + py * c]);
	};

	/** The seats as drawn: unweighted circles, chipped circles, and divided circles' pieces. */
	const drawn = $derived.by(() => {
		const plain = [], chips = [], halos = [];
		/** @type {Map<object, any[]>} */
		const slots = new Map();
		for (const m of laid.mps) {
			if (m.slot) { slots.set(m.slot, [...(slots.get(m.slot) ?? []), m]); continue; }
			if (weightOf(m.party) === 1) {
				plain.push(m);
				if (m.marked) halos.push(`M${m.x - R - PAD} ${m.y}a${R + PAD} ${R + PAD} 0 1 0 ${2 * (R + PAD)} 0a${R + PAD} ${R + PAD} 0 1 0 ${-2 * (R + PAD)} 0`);
				continue;
			}
			// Cut on the side facing the top centre, along the track.
			const dir = m.u < (Math.PI * (R0 + m.lane * P)) / 2 ? 1 : -1;
			const c = cutFor(R, weightOf(m.party));
			const chip = { ...m, d: chipPath(R, c, dir), pts: place(chipPoints(R, c, dir), m.x, m.y, m.rot) };
			chips.push(chip);
			// A halo each, following the cut, as on the usual chart: packed closer, neighbours' halos
			// overlap a little more than its do.
			if (m.marked) halos.push(hullOutline(chip.pts, PAD));
		}
		// Divided circles: n slices, the k nearest the top centre marked, one halo round those (along the
		// cuts where it meets an unmarked slice).
		const pieces = [];
		for (const [slot, group] of slots) {
			const { x, y } = /** @type {any} */ (slot), party = group[0].party, n = group.length;
			const k = group.filter((m) => m.marked).length;
			const parts = [];
			{
				// A pie: piece 0 points away from the top centre; the others go round anticlockwise.
				const away = Math.atan2(-(y - top.y), x - top.x);
				for (let i = 0; i < n; i++) {
					const a0 = away - Math.PI / n + (2 * Math.PI * i) / n;
					parts.push({ d: wedgePath(R, a0, a0 + (2 * Math.PI) / n), mid: a0 + Math.PI / n, a0 });
				}
				// Nearest the top: furthest round from piece 0 (pieces 1 and n − 1 next, and so on).
				const rank = (/** @type {number} */ i) => -Math.min(i, n - i) * n + i;
				const marked = [...parts.keys()].sort((a, b) => rank(a) - rank(b)).slice(0, k).sort((a, b) => a - b);
				for (const i of marked) /** @type {any} */ (parts[i]).marked = true;
				if (k === n) halos.push(hullOutline(place(chipPoints(R, R), x, y), PAD));
				else if (k) {
					const lo = parts[marked[0]].a0, hi = parts[marked[marked.length - 1]].a0 + (2 * Math.PI) / n;
					halos.push(pieOutline(R, lo, hi, PAD, x, y));
				}
			}
			pieces.push({ x, y, party, parts, w: weightOf(party) });
		}
		return { plain, chips, pieces, halos };
	});

	// Legend lines: left bloc, the middle, right bloc (largest party first).
	const others = $derived(Object.keys(seats).filter((p) => seats[p]?.total && ![...LEFT, ...MIDDLE, ...RIGHT].includes(p)));
	const blocs = $derived([
		{ key: 'left', parties: LEFT.filter((p) => seats[p]?.total), label: 'left bloc' },
		{ key: 'middle', parties: [...MIDDLE, ...others].filter((p) => seats[p]?.total), label: '' },
		{ key: 'right', parties: [...RIGHT].reverse().filter((p) => seats[p]?.total), label: 'right bloc' }
	]);
	const listJoin = (/** @type {string[]} */ xs) => xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`;
	const MAX_WIDTH = 304;
	let chamberWidth = $state(0);
	const blocsY = $derived(geometry.cy - R0 + P * 5.2 * s + 32 * s);
	/** The close-up's box: the focused party's seats and a seat's width round them. */
	const viewBox = $derived.by(() => {
		if (!focus) return `0 0 ${geometry.width} ${geometry.height}`;
		const ms = laid.mps.filter((m) => m.party === focus);
		const xs = ms.map((m) => m.x), ys = ms.map((m) => m.y), m = P * 1.1;
		const x0 = Math.min(...xs) - m, y0 = Math.min(...ys) - m;
		return `${x0} ${y0} ${Math.max(...xs) + m - x0} ${Math.max(...ys) + m - y0}`;
	});
	const plainFigure = $derived(compact || !!focus);
</script>

<figure>
	<div class="chamber" class:focus bind:clientWidth={chamberWidth}>
		<svg {viewBox} role="img"
			aria-label="{votes} votes from {total} MPs: {order.map((p) => `${names[p]} ${fmtCount(countOf(p))}`).join(', ')}">
			<line class="majority" x1={geometry.cx} x2={geometry.cx} y1={geometry.cy - R0 - P * (geometry.lanes - 0.4)} y2={geometry.cy - R0 + P * 1.6 * s} />
			{#if focus}
				<!-- a close-up: no labels -->
			{:else if compact}
				<text class="maj" x={geometry.cx} y={geometry.cy - R0 + P * 3.4 * s} text-anchor="middle" style:font-size="{34 * s}px">{votes}</text>
				<text x={geometry.cx} y={geometry.cy - R0 + P * 4.75 * s} text-anchor="middle" style:font-size="{19 * s}px">votes</text>
			{:else}
				<text class="maj" x={geometry.cx} y={geometry.cy - R0 + P * 2.6 * s} text-anchor="middle" style:font-size={fontSize(11)}>{votes} votes</text>
				<text x={geometry.cx} y={geometry.cy - R0 + P * 3.6 * s} text-anchor="middle" style:font-size={fontSize(10)}>({total} MPs)</text>
				<text x={geometry.cx} y={geometry.cy - R0 + P * 5.2 * s} text-anchor="middle" style:font-size={fontSize(10)}>{majority} for<tspan x={geometry.cx} dy={12 * s}>majority</tspan></text>
				{#if svgBlocs}
					{#each blocs.filter((b) => b.label) as b, i (b.key)}
						<text x={geometry.cx} y={blocsY + 12 * s * i} text-anchor="middle" style:font-size={fontSize(10)}>{b.label} {blocTotal(b.parties)}</text>
					{/each}
				{/if}
			{/if}
			{#each drawn.halos as h, i (i)}<path class="halo" d={h} />{/each}
			{#each drawn.plain as d, i (i)}
				{#if d.electorate}
					<circle cx={d.x} cy={d.y} r={R} fill={colour(d.party)}><title>{names[d.party]}: electorate seat</title></circle>
				{:else}
					<circle cx={d.x} cy={d.y} r={R - 1.6} fill="var(--surface)" stroke={colour(d.party)} stroke-width="3.2">
						<title>{names[d.party]}: list seat</title>
					</circle>
				{/if}
			{/each}
			{#each drawn.chips as m, i (i)}
				<path d={m.d} transform="translate({m.x} {m.y}) rotate({m.rot})" fill={colour(m.party)}>
					<title>{names[m.party]}: electorate seat, {fraction(weightOf(m.party))}</title>
				</path>
			{/each}
			{#each drawn.pieces as c, i (i)}
				<g transform="translate({c.x} {c.y})">
					{#each c.parts as q, j (j)}
						<!-- The pieces are split by thin lines in the background colour. -->
						<path d={q.d} fill={colour(c.party)} stroke="var(--surface)" stroke-width="0.5" stroke-linejoin="round">
							<title>{names[c.party]}: electorate seat, {fraction(c.w)}</title>
						</path>
					{/each}
				</g>
			{/each}
		</svg>
		{#if !plainFigure && !svgBlocs}
			<div class="bloc-totals" style:top="{((blocsY - 9.5 * s) / geometry.height) * 100}%"
				style:font-size="{(10 * s * (chamberWidth || MAX_WIDTH)) / geometry.width}px">
				{#each blocs.filter((b) => b.label) as b (b.key)}
					<div><Term tip={b.parties.length ? listJoin(b.parties.map((p) => names[p])) : 'No parties with seats'}>{b.label}</Term> {blocTotal(b.parties)}</div>
				{/each}
			</div>
		{/if}
	</div>
	{#if !plainFigure}
		<div class="blocs">
			{#each blocs as b (b.key)}
				{#if b.parties.length}
					<p>
						{#each b.parties as p (p)}
							<span class="party"><span class="swatch" style:background={colour(p)}></span>{names[p]} <strong>{fmtCount(countOf(p))}</strong>{#if weightOf(p) < 1}<span class="mps small muted">({seats[p].total} MPs)</span>{/if}</span>
						{/each}
					</p>
				{/if}
			{/each}
		</div>
		<ul class="legend small muted">
			<li><span class="key filled"></span>electorate</li>
			<li><span class="key ring"></span>list</li>
			{#if drawn.chips.length || drawn.pieces.length}
				<li><span class="key chip"></span>{weightLabel} (cut to its share)</li>
			{/if}
			{#if highlightLabel && drawn.halos.length}
				<li><span class="key halo-key"></span>{highlightLabel}</li>
			{/if}
		</ul>
	{/if}
</figure>

<style>
	figure { margin: 0; }
	.chamber { position: relative; max-width: 304px; margin: 0 auto; }
	.chamber.focus { max-width: none; }
	svg { width: 100%; display: block; }
	.bloc-totals {
		position: absolute; left: 0; right: 0; text-align: center; line-height: 1.2;
		color: var(--text-2); pointer-events: none;
	}
	.bloc-totals :global(.term) { pointer-events: auto; }
	.halo { fill: none; stroke: var(--text); stroke-width: 1.3; }
	.majority { stroke: var(--text-3); stroke-dasharray: 3 3; }
	svg text { font-size: 10px; }
	.maj { font-size: 11px; }
	.maj { fill: var(--text); font-weight: 600; }
	.blocs { margin-top: 0.5em; font-size: 0.9rem; }
	.blocs p { margin: 0.15em 0; display: flex; flex-wrap: wrap; gap: 0.1em 1em; }
	.mps { margin-left: 0.25em; font-size: 0.85em; }
	.legend {
		list-style: none; padding: 0; margin: 0.3em 0 0; display: flex; flex-wrap: wrap;
		gap: 0.2em 1em; font-size: 0.9rem;
	}
	.legend.small { font-size: 0.8rem; }
	.key { display: inline-block; width: 0.8em; height: 0.8em; border-radius: 50%; margin-right: 0.35em; vertical-align: -0.05em; }
	.key.filled { background: var(--text-2); }
	.key.ring { border: 2.5px solid var(--text-2); }
	/* A circle with a fifth of its width cut off the right. */
	.key.chip { background: var(--text-2); clip-path: inset(0 21% 0 0); }
	.key.halo-key { width: 1em; height: 1em; border: 1.25px solid var(--text); vertical-align: -0.15em; }
</style>
