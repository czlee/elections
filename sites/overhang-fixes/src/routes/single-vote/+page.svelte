<script>
	import { onMount } from 'svelte';
	import { replaceState } from '$app/navigation';
	import GeoMap from '$common/GeoMap.svelte';
	import { colour } from '$common/parties.js';
	import { votes as fmtVotes, pct } from '$common/format.js';
	import Result from '#lib/components/Result.svelte';
	import GallagherWorking from '#lib/components/GallagherWorking.svelte';
	import { data, name, listJoin, PRESETS, PRESET_TEXT } from '#lib/site.js';
	import { singleVote, presetModes, TieError } from '#lib/seats.js';

	const DEFAULT = 'B';
	const actual = data.fixes.actual.result;
	const presetSets = Object.fromEntries(PRESETS.map((k) => [k, new Set(presetModes(data, k))]));

	/** The electorates (ids) that follow the electorate vote. */
	let mode = $state(new Set(presetSets[DEFAULT]));
	const sameSet = (/** @type {Set<number>} */ a, /** @type {Set<number>} */ b) => a.size === b.size && [...a].every((x) => b.has(x));
	const preset = $derived(PRESETS.find((k) => sameSet(mode, presetSets[k])) ?? null);

	function choose(/** @type {string} */ k) {
		mode = new Set(presetSets[k]);
		replaceState(`#${k}`, {});
	}
	function toggle(/** @type {number} */ id) {
		const next = new Set(mode);
		if (next.has(id)) next.delete(id);
		else next.add(id);
		mode = next;
		replaceState(preset ? `#${preset}` : location.pathname, {});
	}
	onMount(() => {
		const k = location.hash.slice(1);
		if (k in presetSets) mode = new Set(presetSets[k]);
	});

	const sv = $derived.by(() => {
		try {
			return singleVote(data, mode);
		} catch (e) {
			if (e instanceof TieError) return { tie: e.message };
			throw e;
		}
	});
	const result = $derived('result' in sv ? sv.result : null);
	const totalOf = (/** @type {any} */ r) => Object.values(r.votes).reduce((a, b) => a + /** @type {number} */ (b), 0) + r.other_votes;
	const dropped = $derived(result ? actual.qualified.filter((/** @type {string} */ p) => !result.qualified.includes(p)) : []);
	const added = $derived(result ? result.qualified.filter((/** @type {string} */ p) => !actual.qualified.includes(p)) : []);
	const shareText = (/** @type {string} */ p) => `${name(p)} (${pct((result?.votes[p] ?? 0) / totalOf(result))})`;

	const names = Object.fromEntries(Object.keys(actual.votes).map((p) => [p, name(p)]));
	const mapElectorates = $derived(
		'winners' in sv ? data.electorates.map((/** @type {any} */ e) => ({ ...e, flips: sv.winners[e.id].party !== e.winner })) : data.electorates
	);
	const general = data.electorates.filter((/** @type {any} */ e) => !e.maori);
	const maori = data.electorates.filter((/** @type {any} */ e) => e.maori);
</script>

<svelte:head>
	<title>Single-vote MMP: overhang fixes, {data.election}</title>
	<meta name="description" content="New Zealand’s {data.election} election if each voter had one vote, for both their electorate and the party vote." />
</svelte:head>

<h1>Single-vote MMP</h1>
<p>
	Give each voter one vote instead of two: it elects their electorate MP and counts as their party vote. A party then
	can’t win electorates on votes that don’t also count towards its party vote, which is what causes most overhang.
</p>
<p>
	The catch is that we don’t know how people would have used their one vote. Many voters split their two votes, so the
	result depends on which of the two we take. Choose an assumption, or pick electorates on the map.
</p>

<div class="toggle presets" role="group" aria-label="Assumption">
	{#each PRESETS as k (k)}
		<button type="button" id={k} aria-pressed={preset === k} onclick={() => choose(k)}>
			<strong>{k}</strong> {PRESET_TEXT[k].short}
		</button>
	{/each}
</div>

<div class="assumptions">
	<h2>Assumptions</h2>
	<ul>
		{#if preset}
			<li>{PRESET_TEXT[preset].long}</li>
		{:else}
			<li>
				Your choice: voters in {mode.size} electorate{mode.size === 1 ? '' : 's'} vote as they did in the electorate
				vote; everyone else as they did in the party vote.
			</li>
		{/if}
		<li>
			Where the party vote decides an electorate, the party with the most votes there wins it. (Parties would stand
			candidates everywhere if their candidates were elected on the party vote.)
		</li>
		<li>A vote for a candidate with no party list counts as a vote for no party.</li>
	</ul>
</div>

{#if preset === 'A' && result}
	<div class="warning" role="note">
		<strong>Warning: this assumption sinks the smaller parties.</strong>
		Smaller parties didn’t stand candidates everywhere, and many of their voters gave their electorate vote to a
		National or Labour candidate. Counting everyone’s electorate vote as their only vote
		{#if dropped.length}
			pushes {listJoin(dropped.map(shareText))} under the 5% threshold, so {dropped.length === 1 ? 'it gets' : 'they get'} no seats.
		{:else}
			shrinks the smaller parties’ votes.
		{/if}
		With only one vote, they would campaign for it everywhere, so this is the most extreme case, not a likely one.
	</div>
{:else if dropped.length || added.length}
	<p class="callout">
		{#if dropped.length}Under this assumption, {listJoin(dropped.map(shareText))} {dropped.length === 1 ? 'falls' : 'fall'} short of the 5% threshold and {dropped.length === 1 ? 'wins' : 'win'} no electorate, so {dropped.length === 1 ? 'it gets' : 'they get'} no seats.{/if}
		{#if added.length}{listJoin(added.map(shareText))} {added.length === 1 ? 'qualifies' : 'qualify'} for list seats, which {added.length === 1 ? 'it' : 'they'} didn’t in the actual result.{/if}
	</p>
{/if}

{#if result}
	<Result {result} singleVote />
{:else if 'tie' in sv}
	<p class="warning"><strong>A tie:</strong> {sv.tie}. The Act decides this by lot, so there’s no single result to show.</p>
{/if}

<h2>Electorates</h2>
<p class="muted small">
	Outlined electorates follow the electorate vote; the rest follow the party vote. Click or tap an electorate to switch it.
</p>
<GeoMap
	electorates={mapElectorates}
	{names}
	leader={(e) => ({ party: 'winners' in sv ? sv.winners[e.id].party : e.winner, who: '', margin: 'winners' in sv ? sv.winners[e.id].margin : 0 })}
	describe={(e, l, party) => `${party} by ${fmtVotes(l.margin)} on the ${mode.has(e.id) ? 'electorate' : 'party'} vote. Click to use the ${mode.has(e.id) ? 'party' : 'electorate'} vote.`}
	flipLabel="changes hands"
	ariaLabel="Electorates by who would win them"
	maori
	onselect={(e) => toggle(e.id)}
	selected={(e) => mode.has(e.id)}
	selectedLabel="follows the electorate vote"
	hint="Hover over an electorate, or click or tap it to switch which vote it follows."
/>

{#if 'flips' in sv}
	<h3>{sv.flips.length} electorate{sv.flips.length === 1 ? '' : 's'} change{sv.flips.length === 1 ? 's' : ''} hands</h3>
	{#if sv.flips.length}
		<div class="table-wrap">
			<table>
				<thead><tr><th>Electorate</th><th>Actual winner</th><th>Single vote</th><th class="num">Margin</th><th>Follows</th></tr></thead>
				<tbody>
					{#each sv.flips as f (f.id)}
						<tr>
							<td>{f.name}</td>
							<td><span class="swatch" style:background={colour(f.from)}></span>{f.from ? name(f.from) : 'Independent'}</td>
							<td><span class="swatch" style:background={colour(f.to)}></span>{f.to ? name(f.to) : 'Independent'}{#if f.no_candidate}<span class="muted"> (stood no candidate)</span>{/if}</td>
							<td class="num">{fmtVotes(f.margin)}</td>
							<td>{f.mode === 'candidate' ? 'electorate vote' : 'party vote'}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{/if}
{/if}

<h3>Which vote each electorate follows</h3>
<p class="small muted">
	<span class="key">p</span> party vote, <span class="key">e</span> electorate vote. The switches and the map are the same
	choice: changing either changes both.
</p>
<div class="picker">
	{#each [{ label: 'General electorates', es: general }, { label: 'Māori electorates', es: maori }] as g (g.label)}
		<h4>{g.label}</h4>
		<div class="switches">
			{#each g.es as e (e.id)}
				{@const on = mode.has(e.id)}
				{@const winner = 'winners' in sv ? sv.winners[e.id].party : e.winner}
				<div class="row" class:flips={'winners' in sv && winner !== e.winner}>
					<span class="swatch" style:background={colour(winner)}></span>
					<span class="ename">{e.name}</span>
					<span class="side" class:active={!on} aria-hidden="true">p</span>
					<button type="button" class="switch" role="switch" aria-checked={on}
						aria-label="{e.name}: follows the {on ? 'electorate' : 'party'} vote"
						onclick={() => toggle(e.id)}><span class="thumb"></span></button>
					<span class="side" class:active={on} aria-hidden="true">e</span>
				</div>
			{/each}
		</div>
	{/each}
</div>

{#if result}
	<GallagherWorking {result} />
{/if}

<style>
	.presets { display: flex; flex-wrap: wrap; gap: 0.4em; margin: 1em 0; }
	.presets button {
		font: inherit; font-size: 0.9rem; padding: 0.3em 0.8em; border-radius: 4px; cursor: pointer; text-align: left;
		background: var(--surface); color: var(--text-2); border: 1px solid var(--border);
	}
	.presets button[aria-pressed='true'] { background: var(--accent); color: var(--surface); border-color: var(--accent); }
	.picker h4 { font-size: 0.9rem; margin: 0.9em 0 0.3em; color: var(--text-2); }
	.switches { display: grid; grid-template-columns: repeat(auto-fill, minmax(15.5em, 1fr)); gap: 0.15em 1.5em; font-size: 0.88rem; }
	.row { display: flex; align-items: center; gap: 0.35em; padding: 0.1em 0.3em; border-radius: 4px; }
	.row:hover { background: var(--surface-2); }
	.row .swatch { flex: none; margin-right: 0.1em; }
	.row.flips .ename { font-weight: 600; }
	.ename { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
	.side, .key { font-size: 0.8rem; color: var(--text-3); width: 0.8em; text-align: center; }
	.side.active { color: var(--text); font-weight: 700; }
	.key { display: inline-block; font-weight: 700; color: var(--text); }
	.switch {
		position: relative; flex: none; width: 2.1em; height: 1.2em; padding: 0; border: 0; border-radius: 1em;
		background: var(--text-3); cursor: pointer; transition: background 0.15s;
	}
	.switch[aria-checked='true'] { background: var(--accent); }
	.switch .thumb {
		position: absolute; top: 0.15em; left: 0.15em; width: 0.9em; height: 0.9em; border-radius: 50%;
		background: var(--surface); transition: transform 0.15s;
	}
	.switch[aria-checked='true'] .thumb { transform: translateX(0.9em); }
	.switch:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
</style>
