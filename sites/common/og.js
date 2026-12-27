// Drawing for the social preview cards, shared by every site: colour tokens read from
// the CSS, Figtree loaded for resvg, text helpers, the horseshoe chart as a standalone
// SVG fragment, and PNG output. What goes on each card (and the wording) stays in each
// site's src/lib/server/og.js, which calls cardKit() with its own stylesheet.
//
// resvg is passed in rather than imported, because packages resolve from the site's
// node_modules, not from here.
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { inflateSync } from 'node:zlib';
import { render } from 'svelte/server';
import Parliament from './Parliament.svelte';
import { HOUSE_ORDER } from './parties.js';
import partiesCss from './parties.css?raw';
import ogSource from './og.js?raw';
import parliamentSource from './Parliament.svelte?raw';
import horseshoeSource from './horseshoe.js?raw';
import partyTable from './data/parties.json?raw';

/** The shared code (and party names) that draw a card, for a site to fold into its card-image hash. */
export const COMMON_SOURCE = ogSource + parliamentSource + horseshoeSource + partiesCss + partyTable;

/**
 * resvg reads TTF/OTF, not WOFF, so unwrap Fontsource's WOFF 1.0 files into
 * plain sfnt: the same tables, each zlib-inflated if it was compressed.
 */
function woffToSfnt(/** @type {Buffer} */ woff) {
	if (woff.readUInt32BE(0) !== 0x774f4646) throw new Error('not a WOFF 1.0 file');
	const flavor = woff.readUInt32BE(4), numTables = woff.readUInt16BE(12);
	const tables = [];
	for (let i = 0; i < numTables; i++) {
		const o = 44 + 20 * i;
		const [offset, compLength, origLength] = [woff.readUInt32BE(o + 4), woff.readUInt32BE(o + 8), woff.readUInt32BE(o + 12)];
		const raw = woff.subarray(offset, offset + compLength);
		tables.push({ tag: woff.readUInt32BE(o), checksum: woff.readUInt32BE(o + 16),
			data: compLength < origLength ? inflateSync(raw) : raw });
	}
	let entrySelector = 0;
	while (2 ** (entrySelector + 1) <= numTables) entrySelector++;
	const header = Buffer.alloc(12 + 16 * numTables);
	header.writeUInt32BE(flavor, 0);
	header.writeUInt16BE(numTables, 4);
	header.writeUInt16BE(16 * 2 ** entrySelector, 6);
	header.writeUInt16BE(entrySelector, 8);
	header.writeUInt16BE(16 * numTables - 16 * 2 ** entrySelector, 10);
	/** @type {Uint8Array[]} */
	const chunks = [header];
	let offset = header.length;
	tables.forEach((t, i) => {
		const o = 12 + 16 * i;
		header.writeUInt32BE(t.tag, o);
		header.writeUInt32BE(t.checksum, o + 4);
		header.writeUInt32BE(offset, o + 8);
		header.writeUInt32BE(t.data.length, o + 12);
		const pad = (4 - (t.data.length % 4)) % 4;
		chunks.push(t.data, Buffer.alloc(pad));
		offset += t.data.length + pad;
	});
	return Buffer.concat(chunks);
}

/** @type {string[] | undefined} */
let fonts;
/**
 * Figtree as TTF files in a temporary directory. (resvg-js's Node build
 * ignores `fontBuffers`, and then loads the system fonts, so it gets paths.)
 */
function loadFonts() {
	if (fonts) return fonts;
	// Builds run from the site's directory, where node_modules is.
	const src = `${process.cwd()}/node_modules/@fontsource/figtree/files`;
	const dir = mkdtempSync(join(tmpdir(), 'og-fonts-'));
	return (fonts = ['latin', 'latin-ext'].flatMap((subset) => [400, 600, 700].map((w) => {
		const file = join(dir, `figtree-${subset}-${w}.ttf`);
		writeFileSync(file, woffToSfnt(readFileSync(`${src}/figtree-${subset}-${w}-normal.woff`)));
		return file;
	})));
}

const esc = (/** @type {string} */ s) =>
	s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Light-theme colour tokens from a stylesheet's first :root block. */
const tokensOf = (/** @type {string} */ css) => Object.fromEntries(
	[...(css.match(/:root\s*\{([^}]*)\}/)?.[1] ?? '').matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{3,8})/g)].map((m) => [m[1], m[2]])
);

/**
 * The parts of resvg-js's Resvg class used here. (Its own types can't be imported from here,
 * for the same reason as the class itself.)
 * @typedef {new (svg: string, options?: Record<string, any>) => {
 *   getBBox(): { width: number } | undefined,
 *   render(): { asPng(): Uint8Array }
 * }} ResvgClass
 */

/**
 * The card-drawing helpers for a site.
 * @param {{ css: string, Resvg: ResvgClass }} options
 *   css: the site's app.css source, for its theme colours (party colours come from parties.css)
 */
export function cardKit({ css, Resvg }) {
	const TOKENS = { ...tokensOf(partiesCss), ...tokensOf(css) };
	/** A light-theme colour token, e.g. T('text-2'). */
	const T = (/** @type {string} */ name) => TOKENS[name] ?? '#000';
	const partyColour = (/** @type {string | null | undefined} */ id) =>
		T(id && HOUSE_ORDER.includes(id) ? `party-${id}` : 'party-other');
	const resvgOptions = () => ({ font: { fontFiles: loadFonts(), loadSystemFonts: false, defaultFontFamily: 'Figtree' } });

	/** A text element. */
	function text(/** @type {number} */ x, /** @type {number} */ y, /** @type {string} */ s,
		{ size = 28, weight = 400, fill = T('text'), anchor = 'start', spacing = 0 } = {}) {
		return `<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}"${
			spacing ? ` letter-spacing="${spacing}"` : ''}>${esc(s)}</text>`;
	}

	/** The rendered width of a line of text, measured by resvg with the card's font. */
	function textWidth(/** @type {string} */ s, /** @type {number} */ size, /** @type {number} */ weight, spacing = 0) {
		const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="4000" height="100" font-family="Figtree">` +
			text(0, 60, s, { size, weight, spacing }) + '</svg>';
		const box = new Resvg(svg, resvgOptions()).getBBox();
		return box ? box.width : s.length * (0.55 * size + spacing);
	}

	/**
	 * The largest font size, up to `size`, at which `s` fits in `width`. Glyph widths scale with the
	 * font size but letter spacing doesn't, so the spacing is taken off the width first.
	 */
	function fitText(/** @type {string} */ s, /** @type {number} */ size, /** @type {number} */ width, weight = 400, spacing = 0) {
		const room = width - spacing * s.length;
		return Math.min(size, Math.floor(size * room / textWidth(s, size, weight)));
	}

	/** Breaks `s` into lines no wider than `width` at `size`, at spaces. */
	function wrap(/** @type {string} */ s, /** @type {number} */ size, /** @type {number} */ width, weight = 400) {
		/** @type {string[]} */
		const lines = [];
		let line = '';
		for (const word of s.split(' ')) {
			const next = line ? `${line} ${word}` : word;
			if (line && textWidth(next, size, weight) > width) { lines.push(line); line = word; } else line = next;
		}
		return line ? [...lines, line] : lines;
	}

	/**
	 * The horseshoe chart, as a standalone SVG fragment with literal colours.
	 * @param {Omit<import('svelte').ComponentProps<typeof Parliament>, 'svgBlocs'> & Record<string, any>} props
	 *   the chart's props (svgBlocs is set here)
	 * @param {import('svelte').Component<any>} [Chart] the chart to draw, if not Parliament: a component
	 *   that takes svgBlocs, and whose <svg> uses the class names styled below
	 */
	function horseshoe(props, Chart = Parliament) {
		const { body } = render(/** @type {import('svelte').Component<any>} */ (Chart), { props: { ...props, svgBlocs: true } });
		const svg = body.match(/<svg[\s\S]*?<\/svg>/)?.[0];
		if (!svg) throw new Error('no <svg> in the chart’s output');
		const style = `<style>
		.hs .halo { fill: none; stroke: ${T('text')}; stroke-width: 1.3; }
		.hs .whole { fill: none; stroke: ${T('text-3')}; stroke-width: 0.6; }
		.hs .majority { stroke: ${T('text-3')}; stroke-dasharray: 3 3; }
		.hs text { font-size: 10px; fill: ${T('text-2')}; }
		.hs .maj { font-size: 11px; font-weight: 600; fill: ${T('text')}; }
	</style>`;
		return svg
			.replace(/<!--[\s\S]*?-->/g, '')
			.replace(/var\(--([\w-]+)\)/g, (_, name) => T(name))
			.replace(/>/, `>${style}`);
	}

	/** A whole card as SVG: `inner` on the site's background, with the accent bar along the bottom. */
	const frame = (/** @type {{width: number, height: number}} */ size, /** @type {string} */ inner) =>
		`<svg xmlns="http://www.w3.org/2000/svg" width="${size.width}" height="${size.height}" viewBox="0 0 ${size.width} ${size.height}" font-family="Figtree">` +
		`<rect width="100%" height="100%" fill="${T('surface')}"/>` +
		`<rect y="${size.height - 12}" width="100%" height="12" fill="${T('accent')}"/>` + inner + '</svg>';

	/** An SVG card of `size` as a PNG response. */
	function png(/** @type {{width: number, height: number}} */ size, /** @type {string} */ svg) {
		const out = new Resvg(svg, { fitTo: { mode: 'width', value: size.width }, ...resvgOptions() }).render().asPng();
		return new Response(new Uint8Array(out), { headers: { 'content-type': 'image/png' } });
	}

	return { T, partyColour, text, textWidth, fitText, wrap, horseshoe, frame, png };
}
