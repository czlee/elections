<script>
	import { colour } from '$common/parties.js';
	import Term from '$common/Term.svelte';
	import { LEFT, MIDDLE, RIGHT, P, placeSeats } from '$common/horseshoe.js';
	import { majorityLine, placeSizedVariants as placeSized } from '#lib/designs/layout.js';

	/**
	 * Second-class: kept only for the weighted-votes chart designs page (/weighted-votes/designs/), not
	 * used by the site's own pages. Fix it only if that page breaks. The chosen design is
	 * src/lib/components/WeightedParliament.svelte.
	 *
	 * Versions 1 and 2 of the weighted-votes chart, with squares: $common/Parliament.svelte's chart, on
	 * the same seat layout ($common/horseshoe.js), but with each MP's vote weight drawn and counted.
	 *
	 * Every seat is a square: electorate seats filled, from the bottom up to their party's weight inside
	 * a thin grey outline (so a 0.2 vote is a fifth full, like a gauge); list seats thick rings filled
	 * with a tint of the party colour (so no square looks empty). Every seat with a weight below 1 is an
	 * electorate seat (a party only overhangs if it has no list seats), so the two never clash.
	 *
	 * Everything counts votes, not seats: the party list, the bloc totals and the House size in the
	 * middle (with the MPs under it). The majority line is where half the votes are on each side
	 * (src/lib/weighted.js), so it needn't be straight up.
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
	 *   sized?: boolean,
	 *   strips?: boolean,
	 *   focus?: string
	 * }}
	 * weights: each party's vote per MP, where it's below 1.
	 * mark: how many of each party's electorate seats to mark, nearest the top centre (e.g. its overhang).
	 * weightLabel: the legend's word for a part-filled seat.
	 * compact: a thumbnail: only the seats, the majority line and the votes in the House, large, inside
	 * the arch; no bloc totals, party list or legend.
	 * sized: (a prototype) space for votes, not MPs (placeSized() in src/lib/weighted.js): the chart is
	 * 120 slots, and each weighted MP is a rectangle its vote's share of one, in place of the
	 * part-filled squares; the majority line is then straight up again.
	 * strips: with sized, whether MPs that divide a slot exactly (Te Pāti Māori's five fifths) share it
	 * as upright strips (the default), or are slivers laid along the lane like other weighted MPs.
	 * focus: a party to crop the chart to (a close-up: no labels, list or legend).
	 */
	let {
		seats, names, weights, mark = {}, highlightLabel = '', majority, weightLabel = 'less than a full vote',
		compact = false, sized = false, strips = true, focus
	} = $props();
	const S = 12.4; // a square seat's side (its area is close to a round seat's)
	const weightOf = (/** @type {string} */ p) => weights[p] ?? 1;
	const fraction = (/** @type {number} */ w) => (w === 1 ? 'a full vote' : `${+w.toFixed(2)} of a vote`);

	const placed = $derived(placeSeats(seats, { mark }));
	const laid = $derived(sized ? placeSized(seats, weights, placeSeats, P, S, { mark, strips }) : null);
	const order = $derived(placed.order);
	/** MPs. */
	const total = $derived(placed.total);
	const geometry = $derived(laid ? laid.geometry : placed.geometry);
	const dots = $derived(laid ? laid.mps : placed.dots);
	// The inner arch's radius, and the labels inside it scaled to match (1 up to 250 seats; bigger
	// Houses get more lanes, and so a bigger arch).
	const R0 = $derived(geometry.r0);
	const s = $derived(geometry.scale);
	/** A label's font size: the stylesheet's, unless the chart is scaled. */
	const fontSize = (/** @type {number} */ px) => (s === 1 ? undefined : `${px * s}px`);
	/** A party's votes in the House. */
	const countOf = (/** @type {string} */ p) => (seats[p]?.total ?? 0) * weightOf(p);
	const fmtCount = (/** @type {number} */ n) => String(+n.toFixed(2));
	const blocTotal = (/** @type {string[]} */ ps) => fmtCount(ps.reduce((a, p) => a + countOf(p), 0));
	const votes = $derived(fmtCount(order.reduce((a, p) => a + countOf(p), 0)));
	const line = $derived(laid
		? { x1: geometry.cx, x2: geometry.cx, y1: geometry.cy - R0 - P * (geometry.lanes - 0.4), y2: geometry.cy - R0 + P * 1.6 * s }
		: majorityLine(placed.dots, weightOf, geometry, P));
	// Legend lines: left bloc, the middle, right bloc (largest party first).
	const others = $derived(Object.keys(seats).filter((p) => seats[p]?.total && ![...LEFT, ...MIDDLE, ...RIGHT].includes(p)));
	const blocs = $derived([
		{ key: 'left', parties: LEFT.filter((p) => seats[p]?.total), label: 'left bloc' },
		{ key: 'middle', parties: [...MIDDLE, ...others].filter((p) => seats[p]?.total), label: '' },
		{ key: 'right', parties: [...RIGHT].reverse().filter((p) => seats[p]?.total), label: 'right bloc' }
	]);
	/** "A, B and C" */
	const listJoin = (/** @type {string[]} */ xs) => xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`;
	const MAX_WIDTH = 304; // px, the chart's widest; also the font size's basis before it's measured
	let chamberWidth = $state(0);
	// Baseline of the first bloc line, two lines under "for majority".
	const blocsY = $derived(geometry.cy - R0 + P * 5.2 * s + 32 * s);
	/** The close-up's box: the focused party's seats and a seat's width round them. */
	const viewBox = $derived.by(() => {
		if (!focus) return `0 0 ${geometry.width} ${geometry.height}`;
		const ms = /** @type {{x: number, y: number, party: string}[]} */ (dots).filter((m) => m.party === focus);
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
			<line class="majority" x1={line.x1} y1={line.y1} x2={line.x2} y2={line.y2} />
			{#if focus}
				<!-- a close-up: no labels -->
			{:else if compact}
				<text class="maj" x={geometry.cx} y={geometry.cy - R0 + P * 3.4 * s} text-anchor="middle" style:font-size="{34 * s}px">{votes}</text>
				<text x={geometry.cx} y={geometry.cy - R0 + P * 4.6 * s} text-anchor="middle" style:font-size="{16 * s}px">votes</text>
			{:else}
				<text class="maj" x={geometry.cx} y={geometry.cy - R0 + P * 2.6 * s} text-anchor="middle" style:font-size={fontSize(11)}>{votes} votes</text>
				<text x={geometry.cx} y={geometry.cy - R0 + P * 3.6 * s} text-anchor="middle" style:font-size={fontSize(10)}>({total} MPs)</text>
				<text x={geometry.cx} y={geometry.cy - R0 + P * 5.2 * s} text-anchor="middle" style:font-size={fontSize(10)}>{majority} for<tspan x={geometry.cx} dy={12 * s}>majority</tspan></text>
			{/if}
			{#if laid}
				{#each laid.halos as h, i (i)}<path class="halo" d={h} />{/each}
				{#each laid.mps as m, i (i)}
					{@const w = weightOf(m.party)}
					<g transform="translate({m.x} {m.y}) rotate({m.rot})">
						{#if m.electorate}
							<!-- Strips of a slot are split by thin lines in the background colour. -->
							<rect x={-m.len / 2} y={-S / 2} width={m.len} height={S} fill={colour(m.party)}
								stroke={m.slot ? 'var(--surface)' : undefined} stroke-width={m.slot ? 0.5 : undefined}>
								<title>{names[m.party]}: electorate seat, {fraction(w)}</title>
							</rect>
						{:else}
							<rect x={-S / 2 + 1.6} y={-S / 2 + 1.6} width={S - 3.2} height={S - 3.2} fill="var(--surface)"
								stroke={colour(m.party)} stroke-width="3.2" />
							<rect x={-S / 2 + 3.2} y={-S / 2 + 3.2} width={S - 6.4} height={S - 6.4} fill={colour(m.party)}
								fill-opacity="0.35">
								<title>{names[m.party]}: list seat, {fraction(w)}</title>
							</rect>
						{/if}
					</g>
				{/each}
			{:else}
			{#each dots as d, i (i)}
				{@const w = weightOf(d.party)}
				{#if d.marked}
					<rect class="halo" x={d.x - S / 2 - 2.2} y={d.y - S / 2 - 2.2} width={S + 4.4} height={S + 4.4} />
				{/if}
				{#if d.electorate}
					<rect x={d.x - S / 2} y={d.y + S / 2 - S * w} width={S} height={S * w} fill={colour(d.party)}>
						<title>{names[d.party]}: electorate seat, {fraction(w)}</title>
					</rect>
					{#if w < 1}
						<rect class="whole" x={d.x - S / 2 + 0.3} y={d.y - S / 2 + 0.3} width={S - 0.6} height={S - 0.6} />
					{/if}
				{:else}
					<rect x={d.x - S / 2 + 1.6} y={d.y - S / 2 + 1.6} width={S - 3.2} height={S - 3.2} fill="var(--surface)"
						stroke={colour(d.party)} stroke-width="3.2" />
					<rect x={d.x - S / 2 + 3.2} y={d.y - S / 2 + 3.2} width={S - 6.4} height={S - 6.4} fill={colour(d.party)}
						fill-opacity="0.35">
						<title>{names[d.party]}: list seat, {fraction(w)}</title>
					</rect>
				{/if}
			{/each}
			{/if}
		</svg>
		{#if !plainFigure}
			<!-- HTML rather than SVG text so the bloc names can be tooltips; placed and sized to
			     match the SVG text above it (first baseline at blocsY). -->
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
							<span class="party"><span class="swatch" style:background={colour(p)}></span>{names[p]} <strong>{fmtCount(countOf(p))}</strong>{#if weightOf(p) < 1}<span class="mps small muted">{seats[p].total} MPs</span>{/if}</span>
						{/each}
					</p>
				{/if}
			{/each}
		</div>
		<ul class="legend small muted">
			<li><span class="key filled"></span>electorate</li>
			<li><span class="key ring"></span>list</li>{#if dots.some((d) => weightOf(d.party) < 1)}
				{#if sized}
					<li><span class="key split-key"></span>{weightLabel} (sized to its share)</li>
				{:else}
					<li><span class="key whole-key"><span></span></span>{weightLabel} (filled to its share)</li>
				{/if}
			{/if}
			{#if highlightLabel && dots.some((d) => d.marked)}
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
	.mps { margin-left: 0.3em; }
	.legend {
		list-style: none; padding: 0; margin: 0.3em 0 0; display: flex; flex-wrap: wrap;
		gap: 0.2em 1em; font-size: 0.9rem;
	}
	.legend.small { font-size: 0.8rem; }
	.key { display: inline-block; width: 0.8em; height: 0.8em; margin-right: 0.35em; vertical-align: -0.05em; }
	.key.filled { background: var(--text-2); }
	.key.ring { border: 2.5px solid var(--text-2); background: color-mix(in srgb, var(--text-2) 35%, transparent); }
	.key.halo-key { width: 1em; height: 1em; border: 1.25px solid var(--text); vertical-align: -0.15em; }
	.whole { fill: none; stroke: var(--text-3); stroke-width: 0.6; }
	.key.whole-key { border: 1px solid var(--text-3); position: relative; }
	.key.split-key { background: linear-gradient(90deg, var(--text-2) 0 40%, transparent 40% 60%, var(--text-2) 60%); }
	.key.whole-key span { position: absolute; left: 0; right: 0; bottom: 0; height: 40%; background: var(--text-2); }
</style>
