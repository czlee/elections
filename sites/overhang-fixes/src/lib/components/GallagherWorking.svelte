<script>
	// The Gallagher and bloc Gallagher working for a result, collapsed.
	import { colour } from '$common/parties.js';
	import { name, BLOC_NAMES } from '#lib/site.js';

	/** @type {{result: any, weighted?: boolean}} */
	let { result, weighted = false } = $props();

	const tables = $derived([
		{ title: 'Gallagher index', rows: result.gallagher_rows, index: result.gallagher, label: (/** @type {string} */ g) => g === 'other' ? 'Candidates with no party list' : name(g), swatch: true },
		{ title: 'Bloc Gallagher index', rows: result.bloc_gallagher_rows, index: result.bloc_gallagher, label: (/** @type {string} */ g) => BLOC_NAMES[g] ?? g, swatch: false }
	]);
	const f2 = (/** @type {number} */ x) => x.toFixed(2);
	const signed = (/** @type {number} */ x) => (x > 0.005 ? '+' : x < -0.005 ? '−' : '') + Math.abs(x).toFixed(2);
</script>

<details class="working">
	<summary>The Gallagher indices, worked out</summary>
	<math display="block" class="formula">
		<mi>G</mi><mo>=</mo>
		<msqrt>
			<mfrac><mn>1</mn><mn>2</mn></mfrac>
			<munder><mo>∑</mo><mi>i</mi></munder>
			<msup><mrow><mo>(</mo><msub><mi>V</mi><mi>i</mi></msub><mo>−</mo><msub><mi>S</mi><mi>i</mi></msub><mo>)</mo></mrow><mn>2</mn></msup>
		</msqrt>
	</math>
	<p class="small">
		<math><msub><mi>V</mi><mi>i</mi></msub></math> and <math><msub><mi>S</mi><mi>i</mi></msub></math> are party
		<math><mi>i</mi></math>’s percentages of the vote and of the {weighted ? 'votes in the House' : 'seats'}. Every party
		that stood counts, with <math><msub><mi>S</mi><mi>i</mi></msub><mo>=</mo><mn>0</mn></math> if it won no seats. For the
		bloc index, <math><mi>i</mi></math> runs over the left, right and unaligned blocs, and “other” for everyone else.
	</p>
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
	.formula { margin: 0.8em 0; font-size: 1.15rem; }
	.tables { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 360px), 1fr)); gap: 0 2em; }
	caption { text-align: left; font-weight: 600; padding: 0.4em 0; }
	tbody tr:hover { background: var(--surface); }
	tfoot td { font-weight: 400; }
	tfoot tr:first-child td { border-top: 1px solid var(--border); }
</style>
