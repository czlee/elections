<script>
	import Result from '#lib/components/Result.svelte';
	import GallagherWorking from '#lib/components/GallagherWorking.svelte';
	import { data, name, listJoin } from '#lib/site.js';
	import { outcome, actualInputs } from '#lib/seats.js';
	import { resolve } from '$app/paths';

	const [MIN, MAX] = data.slider;
	const PRESETS = Object.keys(data.fixes.enlarge.presets).map(Number);
	const inputs = actualInputs(data);
	const actual = data.fixes.actual.result;
	let size = $state(PRESETS[0]);
	const result = $derived(outcome({ ...inputs, blocs: data.blocs, totalSeats: size }));
	const balancing = data.fixes.balancing;
</script>

<svelte:head>
	<title>A bigger House: overhang fixes, {data.election}</title>
	<meta name="description" content="New Zealand’s {data.election} election with more list seats in the House." />
</svelte:head>

<h1>A bigger House</h1>
<p>
	Make the House bigger, so that each party’s share of it is larger and covers more of its electorates. More seats also
	make the result more proportional in general.
</p>

<div class="assumptions">
	<h2>Assumptions</h2>
	<ul>
		<li>Everyone votes as they did.</li>
		<li>The same {data.electorates.length} electorates: the extra seats are all list seats.</li>
	</ul>
</div>

<div class="control">
	<label for="size">House before overhang: <strong>{size} seats</strong></label>
	<input id="size" type="range" min={MIN} max={MAX} step="1" bind:value={size} list="size-marks" />
	<datalist id="size-marks">{#each [MIN, ...PRESETS, MAX] as n (n)}<option value={n}></option>{/each}</datalist>
	<span class="presets">
		{#each [MIN, ...PRESETS] as n (n)}
			<button type="button" aria-pressed={size === n} onclick={() => (size = n)}>{n}</button>
		{/each}
	</span>
</div>

{#if result.house === actual.house && size < actual.house}
	<p class="note small">
		With {size} seats, nothing changes: the overhang already makes the House {actual.house}.
	</p>
{/if}

<Result {result}>
	{#if result.overhang}
		<p class="small muted">
			Overhang doesn’t go away: {listJoin(Object.keys(result.overhang_by_party).map(name))} still
			{Object.keys(result.overhang_by_party).length === 1 ? 'wins' : 'win'} more electorates than
			{Object.keys(result.overhang_by_party).length === 1 ? 'its' : 'their'} share. It would take a House of
			{balancing.house} for no party to overhang (see <a href={resolve(/** @type {any} */ ('/balancing-seats/'))}>balancing seats</a>).
		</p>
	{/if}
</Result>

<GallagherWorking {result} />

<style>
	.control { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5em 1em; margin: 1.2em 0 0.6em; }
	.control input { flex: 1 1 16em; max-width: 28em; accent-color: var(--accent); }
	.presets { display: inline-flex; gap: 0.3em; }
	.presets button, :global(.toggle button) {
		font: inherit; font-size: 0.85rem; padding: 0.15em 0.7em; border-radius: 4px; cursor: pointer;
		background: var(--surface); color: var(--text-2); border: 1px solid var(--border);
	}
	.presets button[aria-pressed='true'] { background: var(--accent); color: var(--surface); border-color: var(--accent); }
	.note { margin: 0.3em 0; }
</style>
