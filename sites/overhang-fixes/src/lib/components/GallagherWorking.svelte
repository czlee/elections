<script module>
	/** The working box's id, for links to it. */
	export const WORKING_ID = 'gallagher-working';
	/** Opens the box, for a link to it (the browser then scrolls to it). */
	export function openWorking() {
		const box = /** @type {HTMLDetailsElement | null} */ (document.getElementById(WORKING_ID));
		if (box) box.open = true;
	}
</script>

<script>
	// The Gallagher and bloc Gallagher working for a result, collapsed.
	import { colour } from '$common/parties.js';
	import { namer, BLOC_NAMES } from '#lib/site.js';
	import { electionData } from '#lib/election.js';
	import { page } from '$app/state';

	const data = electionData();
	const name = namer(data.election);

	/** @type {{result: any, weighted?: boolean}} */
	let { result, weighted = false } = $props();
	/** KaTeX's HTML for the formulas (src/lib/server/formulas.js), rendered while prerendering. */
	const f = $derived(page.data.formulas);

	const tables = $derived([
		{ title: 'Gallagher index', rows: result.gallagher_rows, index: result.gallagher, label: (/** @type {string} */ g) => g === 'other' ? 'Candidates with no party list' : name(g), swatch: true },
		{ title: 'Bloc Gallagher index', rows: result.bloc_gallagher_rows, index: result.bloc_gallagher, label: (/** @type {string} */ g) => BLOC_NAMES[g] ?? g, swatch: false }
	]);
	const f2 = (/** @type {number} */ x) => x.toFixed(2);
	const signed = (/** @type {number} */ x) => (x > 0.005 ? '+' : x < -0.005 ? '−' : '') + Math.abs(x).toFixed(2);
</script>

<details class="working" id={WORKING_ID}>
	<summary>Working for the Gallagher indices</summary>
	<p class="small">The Gallagher index (<a href="https://en.wikipedia.org/wiki/Gallagher_index" target="_blank" rel="noopener">Wikipedia</a>) is defined as</p>
	<div class="formula">{@html f.gallagher}</div>
	<p class="small">
		where {@html f.V_i} and {@html f.S_i} are party {@html f.i}’s percentages of the vote and of the
		{weighted ? 'votes in the House' : 'seats'}.{#if weighted} (Here, the index counts votes in the House, not MPs.){/if}
		Every party that stood is included, with {@html f.S_i_zero} if it won no seats.
	</p>
	<p class="small">
		For the bloc Gallagher index, {@html f.i} runs over the {data.blocs.unaligned ? 'left, right and unaligned' : 'left and right'} blocs, and “other” for everyone else.
	</p>
	<p class="small">The Gallagher index ranges from 0 (perfectly proportional) to 100.</p>
	<div class="tables">
		{#each tables as t (t.title)}
			{@const total = t.rows.reduce((/** @type {number} */ a, /** @type {any} */ r) => a + r.squared, 0)}
			<div class="table-wrap">
				<table>
					<caption>{t.title}</caption>
					<thead>
						<tr><th></th><th class="num">Vote %</th><th class="num">{weighted ? 'Vote in House %' : 'Seat %'}</th><th class="num">Difference</th><th class="num">Squared</th></tr>
					</thead>
					<tbody>
						{#each t.rows as r (r.group)}
							<tr>
								<td>{#if t.swatch}<span class="swatch" style:background={colour(r.group === 'other' ? null : r.group)}></span>{/if}{t.label(r.group)}</td>
								<td class="num">{f2(r.vote_pct)}</td>
								<td class="num">{f2(r.seat_pct)}</td>
								<td class="num">{signed(r.diff)}</td>
								<td class="num">{f2(r.squared)}</td>
							</tr>
						{/each}
					</tbody>
					<tfoot>
						<tr><td colspan="4">Sum of squares</td><td class="num">{f2(total)}</td></tr>
						<tr><td colspan="4">Halved</td><td class="num">{f2(total / 2)}</td></tr>
						<tr><td colspan="4">Square root: <strong>{t.title.replace(' index', '')}</strong></td><td class="num"><strong>{f2(t.index)}</strong></td></tr>
					</tfoot>
				</table>
			</div>
		{/each}
	</div>
</details>

<style>
	.working {
		margin: 1.5em 0; padding: 0.6em 1em; background: var(--surface-2); border: 1px solid var(--border);
		border-radius: 6px;
	}
	summary { cursor: pointer; font-weight: 600; }
	.formula { margin: 0.6em 0; font-size: 1.05rem; overflow-x: auto; }
	.tables { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 360px), 1fr)); gap: 0 2em; }
	caption { text-align: left; font-weight: 600; padding: 0.4em 0; }
	tbody tr:hover { background: var(--surface); }
	tfoot td { font-weight: 400; }
	tfoot tr:first-child td { border-top: 1px solid var(--border); }
</style>
