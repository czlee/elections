<script>
	import Result from '#lib/components/Result.svelte';
	import GallagherWorking from '#lib/components/GallagherWorking.svelte';
	import VoterWarning from '#lib/components/VoterWarning.svelte';
	import ProsCons from '#lib/components/ProsCons.svelte';
	import { namer, listJoin } from '#lib/site.js';
	import { electionData, pageHref } from '#lib/election.js';
	import { outcome, actualInputs } from '#lib/seats.js';

	const data = electionData();
	const name = namer(data.election);
	const [MIN, MAX] = data.slider;
	const PRESETS = Object.keys(data.fixes.enlarge.presets).map(Number);
	const inputs = actualInputs(data);
	let size = $state(PRESETS[0]);
	const result = $derived(outcome({ ...inputs, blocs: data.blocs, totalSeats: size }));
	const balancing = data.fixes.balancing;
</script>

<h1>A bigger House</h1>
<div class="explainer">
	<p>
		<strong>How it works:</strong> Make the House bigger by adding more list seats, keeping the same
		{data.electorates.length} electorates. This makes overhangs less likely, but not impossible.
	</p>
</div>

<!-- With no overhang to begin with, a bigger House wouldn't give voters a reason to vote differently. -->
{#if data.fixes.actual.result.overhang}<VoterWarning narrowed />{/if}

<ProsCons method="a bigger House">
	<p>
		Adding more list seats while keeping the same number of electorates gives the list seats more room to “absorb”
		electorate seats. However, it wouldn’t thwart a well-executed overhang strategy{#if data.election === '2026'}, so Te Pāti Māori’s overhang would
		remain{/if}.
	</p>
	{#snippet pros()}
		<li>
			Reduces the likelihood of “natural” overhangs, which in turn reduces the scope for “opportunistic” exaggeration of
			overhang
		</li>
		<li>
			Straightforward and arguably due anyway—the number of electorates has increased since MMP was first used in 1996,
			when there were just 65. {#if data.election !== '2026'}In {data.election}, there were {data.electorates.length}{:else}There are now {data.electorates.length}{/if}, but still only 120 seats before overhang.
		</li>
	{/snippet}
	{#snippet cons()}
		<li>No protection against a deliberate overhang strategy</li>
	{/snippet}
</ProsCons>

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

<Result {result}>
	{#if result.overhang}
		<p class="small muted">
			{listJoin(Object.keys(result.overhang_by_party).map(name))} still
			{Object.keys(result.overhang_by_party).length === 1 ? 'has' : 'have'} overhang seats. It would take a House of
			{balancing.house} for no party to overhang (see <a href={pageHref('/balancing-seats/')}>balancing seats</a>).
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
</style>
