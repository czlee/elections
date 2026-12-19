<script>
	import { colour } from './parties.js';
	import Term from './Term.svelte';
	import { LEFT, MIDDLE, RIGHT, P, R, placeSeats } from './horseshoe.js';

	/**
	 * Horseshoe chamber chart: two straight legs of benches joined by an arch,
	 * seats running continuously up the left leg, round the arch and down the
	 * right leg. Filled dots are electorate seats, rings are list seats.
	 *
	 * @type {{
	 *   seats: Record<string, {total: number, electorate: number}>,
	 *   names: Record<string, string>,
	 *   compare?: Record<string, {total: number, electorate: number}>,
	 *   mark?: Record<string, number>,
	 *   highlightLabel?: string,
	 *   majority: number,
	 *   overhang?: number,
	 *   weights?: Record<string, number>,
	 *   weightLabel?: string,
	 *   compact?: boolean,
	 *   svgBlocs?: boolean
	 * }}
	 * compare: the other view's seats. A party with n more seats here than
	 * there has n of its seats marked (electorate seats first if it has more
	 * electorates here, then list seats), so this works whatever the two
	 * House sizes.
	 * mark: how many of each party's electorate seats to mark, nearest the top centre (e.g. its
	 * overhang), with or without compare.
	 * weights: each party's vote per MP, if MPs' votes are weighted. Every seat is then a square:
	 * electorate seats filled, from the bottom up to their party's weight inside a thin grey outline (so
	 * a 0.2 vote is a fifth full, like a gauge); list seats thick rings filled with a tint of the
	 * party colour (so no square looks empty). Every seat with a weight
	 * below 1 is an electorate seat (a party only overhangs if it has no list seats), so the two
	 * never clash. weightLabel: the legend's word for a part-filled seat.
	 * compact: a thumbnail: only the seats, the majority line and the House size, large, inside
	 * the arch; no bloc totals, party list or legend.
	 * svgBlocs: draw the bloc totals as plain SVG text, for the social cards, which keep
	 * only the <svg>; on the page they're HTML laid over it, so the names can be tooltips.
	 */
	let {
		seats, names, compare = {}, mark = {}, highlightLabel = '', majority, overhang = 0, weights, weightLabel = 'less than a full vote',
		compact = false, svgBlocs = false
	} = $props();
	const S = 12.4; // a square seat's side (its area is close to a round seat's)
	const weightOf = (/** @type {string} */ p) => weights?.[p] ?? 1;
	const fraction = (/** @type {number} */ w) => (w === 1 ? 'a full vote' : `${+w.toFixed(2)} of a vote`);

	const placed = $derived(placeSeats(seats, { compare, mark }));
	const order = $derived(placed.order);
	const total = $derived(placed.total);
	const geometry = $derived(placed.geometry);
	const dots = $derived(placed.dots);
	// The inner arch's radius, and the labels inside it scaled to match (1 up to 250 seats; bigger
	// Houses get more lanes, and so a bigger arch).
	const R0 = $derived(geometry.r0);
	const s = $derived(geometry.scale);
	/** A label's font size: the stylesheet's, unless the chart is scaled. */
	const fontSize = (/** @type {number} */ px) => (s === 1 ? undefined : `${px * s}px`);
	const blocTotal = (/** @type {string[]} */ ps) => ps.reduce((a, p) => a + (seats[p]?.total ?? 0), 0);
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
</script>

<figure>
	<div class="chamber" bind:clientWidth={chamberWidth}>
		<svg viewBox="0 0 {geometry.width} {geometry.height}" role="img"
			aria-label="{total} seats: {order.map((p) => `${names[p]} ${seats[p].total}`).join(', ')}">
			<line class="majority" x1={geometry.cx} x2={geometry.cx} y1={geometry.cy - R0 - P * (geometry.lanes - 0.4)} y2={geometry.cy - R0 + P * 1.6 * s} />
			{#if compact}
				<text class="maj" x={geometry.cx} y={geometry.cy - R0 + P * 3.4 * s} text-anchor="middle" style:font-size="{34 * s}px">{total}</text>
				<text x={geometry.cx} y={geometry.cy - R0 + P * 4.6 * s} text-anchor="middle" style:font-size="{16 * s}px">seats</text>
			{:else}
			<text class="maj" x={geometry.cx} y={geometry.cy - R0 + P * 2.6 * s} text-anchor="middle" style:font-size={fontSize(11)}>{total} seats</text>
			{#if overhang}
				<text x={geometry.cx} y={geometry.cy - R0 + P * 3.6 * s} text-anchor="middle" style:font-size={fontSize(10)}>({overhang} overhang)</text>
			{/if}
			<text x={geometry.cx} y={geometry.cy - R0 + P * 5.2 * s} text-anchor="middle" style:font-size={fontSize(10)}>{majority} for<tspan x={geometry.cx} dy={12 * s}>majority</tspan></text>
			{#if svgBlocs}
				{#each blocs.filter((b) => b.label) as b, i (b.key)}
					<text x={geometry.cx} y={blocsY + 12 * s * i} text-anchor="middle" style:font-size={fontSize(10)}>{b.label} {blocTotal(b.parties)}</text>
				{/each}
			{/if}
			{/if}
			{#each dots as d, i (i)}
				{#if weights}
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
				{:else}
				{#if d.marked}
					<circle class="halo" cx={d.x} cy={d.y} r={R + 2.2} />
				{/if}
				{#if d.electorate}
					<circle cx={d.x} cy={d.y} r={R} fill={colour(d.party)}>
						<title>{names[d.party]}: electorate seat</title>
					</circle>
				{:else}
					<circle cx={d.x} cy={d.y} r={R - 1.6} fill="var(--surface)" stroke={colour(d.party)} stroke-width="3.2">
						<title>{names[d.party]}: list seat</title>
					</circle>
				{/if}
				{/if}
			{/each}
		</svg>
		{#if !svgBlocs && !compact}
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
	{#if !compact}
	<div class="blocs">
		{#each blocs as b (b.key)}
			{#if b.parties.length}
				<p>
					{#each b.parties as p (p)}
						<span class="party"><span class="swatch" style:background={colour(p)}></span>{names[p]} <strong>{seats[p].total}</strong></span>
					{/each}
				</p>
			{/if}
		{/each}
	</div>
	<ul class="legend small muted">
		<li><span class="key filled" class:square={weights}></span>electorate</li>
		<li><span class="key ring" class:square={weights}></span>list</li>{#if weights && dots.some((d) => weightOf(d.party) < 1)}
			<li><span class="key whole-key"><span></span></span>{weightLabel} (filled to its share)</li>
		{/if}
		{#if highlightLabel && dots.some((d) => d.marked)}
			<li><span class="key halo-key" class:square={weights}></span>{highlightLabel}</li>
		{/if}
	</ul>
	{/if}
</figure>

<style>
	figure { margin: 0; }
	.chamber { position: relative; max-width: 304px; margin: 0 auto; }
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
	.legend {
		list-style: none; padding: 0; margin: 0.3em 0 0; display: flex; flex-wrap: wrap;
		gap: 0.2em 1em; font-size: 0.9rem;
	}
	.legend.small { font-size: 0.8rem; }
	.key { display: inline-block; width: 0.8em; height: 0.8em; border-radius: 50%; margin-right: 0.35em; vertical-align: -0.05em; }
	.key.filled { background: var(--text-2); }
	.key.ring { border: 2.5px solid var(--text-2); }
	.key.halo-key { width: 1em; height: 1em; border: 1.25px solid var(--text); vertical-align: -0.15em; }
	.key.square { border-radius: 0; }
	.key.ring.square { background: color-mix(in srgb, var(--text-2) 35%, transparent); }
	.whole { fill: none; stroke: var(--text-3); stroke-width: 0.6; }
	.key.whole-key { border-radius: 0; border: 1px solid var(--text-3); position: relative; }
	.key.whole-key span { position: absolute; left: 0; right: 0; bottom: 0; height: 40%; background: var(--text-2); }
</style>
