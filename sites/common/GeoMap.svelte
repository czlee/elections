<script>
	// Map of the electorates (clipped to land by scripts/export_boundaries.py), on the 2025
	// boundaries unless the page passes others as `boundaries`, coloured by leading party, with insets for
	// the cities and, if `maori` is set, a separate map of the seven Māori
	// electorates, which overlap the general ones.
	//
	// The map doesn't know about the site's views: `leader(e)` says who's
	// leading an electorate in whatever the page is showing, and `describe`
	// gives the hover caption, so a page can have as many views as it likes.
	// Electorates with `omitted` set (no projection) are drawn faded, with the
	// preliminary leader's colour, and `flips` ones are hatched. A page where they're
	// omitted for another reason says so with `omittedText` (the caption) and
	// `omittedLabel` (the key), and leaves out `winner_party`.
	//
	// With `onselect`, an electorate is a button that calls it (instead of a link
	// to `href`), and `selected(e)` outlines the ones the page has chosen. A
	// `caption` snippet, if given, is the hover caption instead of `describe`'s
	// plain text, so a page can format it.
	import { geoIdentity, geoPath } from 'd3-geo';
	import { feature } from 'topojson-client';
	import topo2025 from './data/electorates-2025.topo.json';
	import { colour } from './parties.js';

	/** @typedef {{party: string | null, who: string, margin: number}} Leader */
	/**
	 * @type {{
	 *   electorates: any[],
	 *   names: Record<string, string>,
	 *   leader: (e: any) => Leader,
	 *   describe: (e: any, leader: Leader, party: string) => string,
	 *   href?: (e: any) => string,
	 *   flipLabel: string,
	 *   ariaLabel: string,
	 *   maori?: boolean,
	 *   onselect?: (e: any) => void,
	 *   selected?: (e: any) => boolean,
	 *   selectedLabel?: string,
	 *   hint?: string,
	 *   boundaries?: any,
	 *   omittedText?: string,
	 *   omittedLabel?: string,
	 *   caption?: import('svelte').Snippet<[any, Leader, string]>
	 * }}
	 */
	let {
		electorates, names, leader: siteLeader, describe, href, flipLabel, ariaLabel, maori: showMaori = false,
		onselect, selected, selectedLabel = '', hint = 'Hover over or tap an electorate.', caption,
		boundaries = topo2025, omittedText, omittedLabel = 'not projected'
	} = $props();

	// svelte-ignore state_referenced_locally (a map's boundaries don't change)
	const t = /** @type {any} */ (boundaries);
	const general = /** @type {any} */ (feature(t, t.objects.general)).features;
	const maori = /** @type {any} */ (feature(t, t.objects.maori)).features;

	// Inset areas in NZTM metres: [x0, y0, x1, y1].
	const INSETS = [
		{ name: 'Auckland', box: [1728000, 5888000, 1790000, 5950000] },
		{ name: 'Hamilton', box: [1783000, 5795000, 1817000, 5829000] },
		{ name: 'Wellington', box: [1733000, 5414000, 1785000, 5466000] },
		{ name: 'Christchurch', box: [1550000, 5160000, 1592000, 5202000] }
	];
	const boxFeature = (/** @type {number[]} */ [x0, y0, x1, y1]) => ({
		type: 'Feature', properties: {},
		geometry: { type: 'Polygon', coordinates: [[[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]] }
	});
	const projected = (/** @type {any} */ fit, w, h) => {
		const projection = /** @type {any} */ (geoIdentity().reflectY(true)).fitSize([w, h], fit);
		return { path: geoPath(projection), projection };
	};

	const MAIN_W = 300, MAIN_H = 420, INSET = 150, MAORI_W = 150, MAORI_H = 210;
	const main = projected({ type: 'FeatureCollection', features: general }, MAIN_W, MAIN_H);
	const insets = INSETS.map((i) => {
		const p = projected(boxFeature(i.box), INSET, INSET);
		const [[x0, y0], [x1, y1]] = main.path.bounds(boxFeature(i.box));
		const [bx0, by0, bx1, by1] = i.box;
		// Electorates whose bounding box (raw metres) overlaps the inset.
		const inBox = general.filter((/** @type {any} */ f) => {
			const [[fx0, fy0], [fx1, fy1]] = geoPath().bounds(f);
			return !(fx1 < bx0 || fx0 > bx1 || fy1 < by0 || fy0 > by1);
		});
		return { ...i, path: p.path, features: inBox, rect: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } };
	});
	const maoriMap = projected({ type: 'FeatureCollection', features: maori }, MAORI_W, MAORI_H);

	const byName = $derived(Object.fromEntries(electorates.map((e) => [e.name, e])));
	function leader(/** @type {any} */ e) {
		if (!e) return null;
		// An omitted electorate has no margin, and `describe` isn't called for it.
		if (e.omitted) return { party: e.winner_party, who: e.winner_label, margin: NaN };
		return siteLeader(e);
	}
	const fill = (/** @type {string} */ name) => colour(leader(byName[name])?.party);

	let hovered = $state(/** @type {string | null} */ (null));
	const hoveredInfo = $derived.by(() => {
		const e = hovered ? byName[hovered] : null;
		const l = leader(e);
		if (!e || !l) return null;
		const party = l.party ? names[l.party] ?? l.party : 'independent';
		if (e.omitted) return { name: e.name, text: ` ${omittedText ?? `not projected (preliminary leader ${party})`}` };
		return { name: e.name, text: ` ${describe(e, l, party)}`, e, l, party };
	});
	const parties = $derived(
		[...new Set(electorates.map((e) => leader(e)?.party))].filter((p) => p !== undefined)
			.map((p) => ({ id: p, n: electorates.filter((e) => leader(e)?.party === p).length }))
			.sort((a, b) => b.n - a.n)
	);
	const hover = (/** @type {string} */ name) => ({
		onmouseenter: () => (hovered = name), onmouseleave: () => (hovered = null),
		onfocus: () => (hovered = name), onblur: () => (hovered = null)
	});
	/** A link to the electorate's page, or with `onselect`, a button that calls it. */
	function target(/** @type {any} */ e) {
		if (!e) return {};
		if (!onselect) return { href: href?.(e) };
		if (e.omitted) return {};
		const select = () => onselect?.(e);
		return {
			role: 'button', tabindex: 0, 'aria-pressed': selected?.(e) ?? false,
			onclick: select,
			onkeydown: (/** @type {KeyboardEvent} */ ev) => {
				if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); select(); }
			}
		};
	}
	const isSelected = (/** @type {any} */ f) => !!selected?.(byName[f.properties.name]);
</script>

{#snippet shapes(/** @type {any[]} */ features, /** @type {any} */ path)}
	{#each features as f (f.properties.name)}
		{@const e = byName[f.properties.name]}
		<a {...target(e)} aria-label={f.properties.name} {...hover(f.properties.name)}>
			<path d={path(f)} fill={fill(f.properties.name)} class:omitted={e?.omitted}>
				<title>{f.properties.name}</title>
			</path>
			{#if e?.flips}
				<!-- Hatched overlay: light stripes over the party colour. -->
				<path d={path(f)} class="hatch" fill="url(#flip-hatch)" />
			{/if}
		</a>
	{/each}
	<!-- The outlines are drawn last, on top of every shape: SVG paints in
	     document order, so neighbours drawn later would otherwise cover the
	     outer half of their strokes. -->
	{#if selected}
		{#each features.filter(isSelected) as f (f.properties.name)}<path d={path(f)} class="selected-outline" />{/each}
	{/if}
	{@const h = hovered && features.find((/** @type {any} */ f) => f.properties.name === hovered)}
	{#if h}
		<!-- A selected electorate's outline goes back on top of a wider hover outline, so the
		     selection stays visible (and a click visibly changes it) while it's hovered. -->
		{@const under = isSelected(h)}
		<path d={path(h)} class="hover-outline" class:under />
		{#if under}<path d={path(h)} class="selected-outline" />{/if}
	{/if}
{/snippet}

<figure>
	<p class="caption" class:idle={!hoveredInfo} aria-live="polite">{#if hoveredInfo}<span><strong>{hoveredInfo.name}:</strong>{#if caption && hoveredInfo.e && hoveredInfo.l}{' '}{@render caption(hoveredInfo.e, hoveredInfo.l, hoveredInfo.party)}{:else}{hoveredInfo.text}{/if}</span>{:else}{hint}{/if}</p>
	<div class="maps" class:with-maori={showMaori}>
		<div class="main">
			<svg viewBox="0 0 {MAIN_W} {MAIN_H}" role="img" aria-label={ariaLabel}>
				<defs>
					<pattern id="flip-hatch" patternUnits="userSpaceOnUse" width="3.5" height="3.5" patternTransform="rotate(45)">
						<rect width="1.6" height="3.5" class="hatch-stripe" />
					</pattern>
				</defs>
				{@render shapes(general, main.path)}
				{#each insets as i (i.name)}
					<rect class="inset-box" x={i.rect.x} y={i.rect.y} width={i.rect.w} height={i.rect.h} />
				{/each}
			</svg>
		</div>
		<div class="side">
			{#each insets as i, k (i.name)}
				<div class="inset">
					<svg viewBox="0 0 {INSET} {INSET}" role="img" aria-label="{i.name} electorates">
						<clipPath id="clip-{k}"><rect width={INSET} height={INSET} /></clipPath>
						<g clip-path="url(#clip-{k})">{@render shapes(i.features, i.path)}</g>
						<rect class="frame" width={INSET} height={INSET} />
					</svg>
					<span class="label small">{i.name}</span>
				</div>
			{/each}
		</div>
		{#if showMaori}
			<div class="maori">
				<svg viewBox="0 0 {MAORI_W} {MAORI_H}" role="img" aria-label="Māori electorates">
					{@render shapes(maori, maoriMap.path)}
				</svg>
				<span class="label small">Māori electorates</span>
			</div>
		{/if}
	</div>
	<ul class="legend small">
		{#each parties as p (p.id)}
			<li><span class="swatch" style:background={colour(p.id)}></span>{p.id ? names[p.id] ?? p.id : 'Other'} {p.n}</li>
		{/each}
		<li><span class="flip-key"></span>{flipLabel}</li>
		{#if selectedLabel && electorates.some((e) => selected?.(e))}<li><span class="selected-key"></span>{selectedLabel}</li>{/if}
		{#if electorates.some((e) => e.omitted)}<li><span class="omit-key"></span>{omittedLabel}</li>{/if}
	</ul>
</figure>

<style>
	figure { margin: 0; }
	.maps {
		display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.1fr);
		grid-template-areas: 'main side'; gap: 0.8em; align-items: start;
	}
	.maps.with-maori {
		grid-template-columns: minmax(0, 1fr) minmax(0, 1.1fr) minmax(0, 0.55fr);
		grid-template-areas: 'main side maori';
	}
	.main { grid-area: main; }
	.side { grid-area: side; }
	.maori { grid-area: maori; }
	@media (max-width: 700px) {
		.maps { grid-template-columns: minmax(0, 1fr); grid-template-areas: 'main' 'side'; }
		.maps.with-maori { grid-template-columns: minmax(0, 1fr) minmax(0, 0.55fr); grid-template-areas: 'main maori' 'side side'; }
	}
	.side { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.5em; }
	.inset { position: relative; }
	svg { width: 100%; display: block; height: auto; }
	path { stroke: var(--surface); stroke-width: 0.6; stroke-linejoin: round; vector-effect: non-scaling-stroke; }
	path.hover-outline { fill: none; stroke: var(--highlight); stroke-width: 2; pointer-events: none; }
	path.selected-outline { fill: none; stroke: var(--text); stroke-width: 1.4; pointer-events: none; }
	path.hover-outline.under { stroke-width: 4.2; }
	a[role='button'] { cursor: pointer; }
	a[role='button']:focus-visible { outline: none; }
	path.omitted { opacity: 0.45; }
	path.hatch { stroke: none; pointer-events: none; }
	.hatch-stripe { fill: var(--surface); opacity: 0.6; }
	.inset-box { fill: none; stroke: var(--text-3); stroke-width: 0.8; vector-effect: non-scaling-stroke; }
	.frame { fill: none; stroke: var(--border); vector-effect: non-scaling-stroke; }
	.label { color: var(--text-2); }
	.caption {
		max-width: none; min-height: 2.6em; margin: 0.4em 0 0.8em; padding: 0.5em 0.8em;
		background: var(--surface-2); border: 1px solid var(--border); border-radius: 6px; color: var(--text);
		display: flex; align-items: center;
	}
	.caption.idle { color: var(--text-2); }
	/* The caption's text fills the box, so a page's caption snippet can put something at its right-hand end. */
	.caption > span { flex: 1; min-width: 0; }
	.caption strong { color: var(--text-2); }
	.legend { list-style: none; padding: 0; margin: 0; display: flex; flex-wrap: wrap; gap: 0.15em 0.9em; }
	.flip-key, .omit-key {
		display: inline-block; width: 0.8em; height: 0.8em; margin-right: 0.35em; vertical-align: -0.05em;
		background: var(--text-3); border-radius: 2px;
	}
	.flip-key {
		background: repeating-linear-gradient(-45deg, var(--text-3) 0 2px, color-mix(in srgb, var(--text-3) 40%, var(--surface)) 2px 4px);
	}
	.omit-key { opacity: 0.45; }
	.selected-key {
		display: inline-block; width: 0.8em; height: 0.8em; margin-right: 0.35em; vertical-align: -0.05em;
		border: 1.5px solid var(--text); border-radius: 2px;
	}
</style>
