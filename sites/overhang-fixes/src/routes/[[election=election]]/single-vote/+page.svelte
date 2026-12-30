<script>
	import { onMount } from 'svelte';
	import { replaceState } from '$app/navigation';
	import GeoMap from '$common/GeoMap.svelte';
	import { colour, party as partyOf } from '$common/parties.js';
	import { prose, verb } from '$common/grammar.js';
	import { votes as fmtVotes, pct, candidateName } from '$common/format.js';
	import Result from '#lib/components/Result.svelte';
	import GallagherWorking from '#lib/components/GallagherWorking.svelte';
	import ProsCons from '#lib/components/ProsCons.svelte';
	import { namer, listJoin, warnsUnrealistic, PRESETS, PRESET_TEXT } from '#lib/site.js';
	import { electionData } from '#lib/election.js';
	import { singleVote, presetModes, contested, TieError } from '#lib/seats.js';

	const data = electionData();
	const name = namer(data.election);
	/** @type {{data: any}} */
	let { data: pageData } = $props();

	const DEFAULT = 'B';
	/** The electorate-vote warning shows for preset A, or this many electorates following the electorate vote. */
	const LOUD_AT = 30;
	const actual = data.fixes.actual.result;
	const presetSets = Object.fromEntries(PRESETS.map((k) => [k, new Set(presetModes(data, k))]));

	/** The electorates (ids) that follow the electorate vote. */
	let mode = $state(new Set(presetSets[DEFAULT]));
	const sameSet = (/** @type {Set<number>} */ a, /** @type {Set<number>} */ b) => a.size === b.size && [...a].every((x) => b.has(x));
	const preset = $derived(PRESETS.find((k) => sameSet(mode, presetSets[k])) ?? null);
	const loud = $derived(warnsUnrealistic(data.election) && (preset === 'A' || mode.size >= LOUD_AT));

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
	/** The party-vote warning: Te Pāti Māori, which campaigned for electorate votes, drops out. */
	const tpmOut = $derived(!loud && dropped.includes('te-pati-maori'));
	const shareText = (/** @type {string} */ p) => `${name(p)} (${pct((result?.votes[p] ?? 0) / totalOf(result))})`;

	const names = Object.fromEntries(Object.keys(actual.votes).map((p) => [p, name(p)]));
	const mapElectorates = $derived(
		data.electorates.map((/** @type {any} */ e) => ({
			...e, omitted: e.cancelled, flips: !e.cancelled && 'winners' in sv && sv.winners[e.id].party !== e.winner
		}))
	);
	const byId = Object.fromEntries(data.electorates.map((/** @type {any} */ e) => [e.id, e]));
	/**
	 * The candidate who'd win electorate e for `party` (null: one with no party list): that party's
	 * candidate there (the top one with no list, for null), or null if it stood none. Where the party
	 * vote decides the electorate, this assumes the party's candidate would be the same.
	 */
	function winnerName(/** @type {any} */ e, /** @type {string | null} */ party, short = false) {
		const c = e.candidates.find((/** @type {any} */ c) => c.party === party);
		if (!c) return null;
		const full = candidateName(c.name);
		if (!short) return full;
		// First given name and surname: "Barbara Joan Kuriger" → "Barbara Kuriger".
		const given = c.name.slice(c.name.indexOf(',') + 1).trim().split(/\s+/);
		return given.length > 1 ? full.replace(given.slice(1).join(' ') + ' ', '') : full;
	}
	/** "Naisi Chen (Labour) wins", or without a candidate, "Labour wins" / "the Greens win". */
	function winsText(/** @type {any} */ e, /** @type {string | null} */ id, short = false) {
		const who = winnerName(e, id, short);
		if (who) return `${who} (${id ? name(id) : 'independent'}) wins`;
		if (!id) return 'an independent wins';
		const p = partyOf(id, undefined, data.election);
		return `${prose(p)} ${verb(p, 'wins', 'win')}`;
	}
	/** "Naisi Chen (Labour)" for a table cell. */
	const whoCell = (/** @type {any} */ e, /** @type {string | null} */ id) => {
		const who = winnerName(e, id);
		const party = id ? name(id) : 'Independent';
		return who ? `${who} (${party})` : party;
	};
	const general = contested(data).filter((/** @type {any} */ e) => !e.maori);
	const maori = contested(data).filter((/** @type {any} */ e) => e.maori);
</script>

<h1>Single-vote MMP</h1>
<div class="explainer">
	<p>
		<strong>How it works:</strong> Each voter casts one vote instead of two: it both elects their local MP and counts as
		their party vote. In other words, “split voting” isn’t allowed.
	</p>
</div>
<div class="warning" role="note">
	<p class="heading">
		<strong>Warning: We don’t know how split voters would have voted, so we have to guess!</strong>
	</p>
	<p>
		We have to assume either that their single vote will follow their electorate vote, or that it will follow their party
		vote. In reality, this will differ between voters, depending on their electorate, and chosen party and candidate.
	</p>
	<p>
		You can choose an assumption preset (A–D), or pick by electorate
		below.<sup class="fn-ref"><a href="#note-split-data" id="ref-split-data" aria-describedby="notes-heading">1</a></sup>
		Note that some assumptions are extremely unrealistic!
	</p>
</div>

<ProsCons method="single-vote MMP">
	<p>
		This eliminates split-vote strategies by banning split voting altogether. Voters would cast just one vote, which would
		count as both their party vote and their electorate vote.
	</p>
	<p>
		Lesotho adopted single-vote MMP after their 2007 election, in which both major parties teamed up with a minor party
		to run an overt distortion strategy. (Lesotho doesn’t add extra seats in case of overhang; it reduces the available
		list seats to keep the total seats fixed.)
	</p>
	{#snippet pros()}
		<li>Eliminates tactical voting based on split voting</li>
	{/snippet}
	{#snippet cons()}
		<li>Voters who support a party but don’t like their local candidate wouldn’t be able to express this</li>
		<li>
			Voters who support a minor party would functionally not be able to influence who becomes their local MP (without
			sacrificing their vote for their preferred minor party)
		</li>
		<li>Overhangs are still very possible, just harder to strategically engineer</li>
	{/snippet}
</ProsCons>

<div class="toggle presets" role="group" aria-label="Assumption">
	{#each PRESETS as k (k)}
		<button type="button" id={k} aria-pressed={preset === k} onclick={() => choose(k)}>
			<strong>{k}</strong> {PRESET_TEXT[k].short}
		</button>
	{/each}
</div>

<div class="assumptions" role="group" aria-label="What this assumes">
	<ul>
		{#if preset}
			{#each PRESET_TEXT[preset].long as line (line)}<li>{line}</li>{/each}
		{:else}
			{@const rest = contested(data).length - mode.size}
			<li>
				Voters in {mode.size} electorate{mode.size === 1 ? '' : 's'} (custom choice) vote as they did in the electorate
				vote.
			</li>
			<li>Voters in {rest} electorate{rest === 1 ? '' : 's'} (custom choice) vote as they did in the party vote.</li>
		{/if}
		<li>
			Where the party vote decides an electorate, the party with the most votes there wins it. (Parties would stand
			candidates everywhere if their candidates were elected on the party vote.)
		</li>
		<li>A vote for a candidate with no party list counts as a vote for no party.</li>
	</ul>
	{#if loud && result}
		<p class="unrealistic">
			<strong>Warning: This is a very unrealistic assumption!</strong> Minor parties frequently run party-vote-only
			campaigns, knowing that their voters will give their electorate vote to a candidate more likely to win.
			{#if data.election === '2020'}
			Parties that mostly campaign for the party vote look much smaller under this assumption, when more likely they
			would have campaigned for the vote everywhere just like they did for the party vote.
			{:else}
			Parties without an electorate stronghold look like they’re tossed out of Parliament under this assumption, when
			more likely they would have campaigned for the vote everywhere just like they did for the party vote.
			{/if}
		</p>
	{:else if tpmOut && data.election === '2023'}
		<p class="unrealistic">
			<strong>Warning: This is a very unrealistic assumption!</strong> Te Pāti Māori won six electorates in 2023, but
			didn’t win the party vote in any, because many of its electorate voters gave their party vote to another party. So
			it looks like they’re tossed out of Parliament under this assumption, when more likely many of those voters would
			have stuck with them.
		</p>
	{:else if tpmOut && data.election === '2020'}
		<p class="unrealistic">
			<strong>Warning: This is an unrealistic assumption!</strong> The Māori Party won one electorate in 2020,
			Waiariki, but didn’t win the party vote there, because many of its electorate voters gave their party vote to
			another party. So it looks like they’re tossed out of Parliament under this assumption, when more likely many of
			those voters would have stuck with them.
		</p>
	{:else if tpmOut}
		<p class="unrealistic">
			<strong>Warning: This is a very unrealistic assumption!</strong> Te Pāti Māori ran an electorate-vote-only campaign
			in 2026, so it looks like they’re tossed out of Parliament under this assumption, when more likely they
			would have campaigned for the vote everywhere (including the general electorates).
		</p>
	{/if}
</div>

{#if !loud && !tpmOut && (dropped.length || added.length)}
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
	describe={(e, l, party) => `Using the ${mode.has(e.id) ? 'electorate' : 'party'} vote, ${party} by ${fmtVotes(l.margin)}.`}
	flipLabel="changes hands"
	ariaLabel="Electorates by who would win them"
	maori
	onselect={(e) => toggle(e.id)}
	selected={(e) => mode.has(e.id)}
	selectedLabel="follows the electorate vote"
	boundaries={pageData.boundaries}
	omittedText="had no electorate election, so it elects no one. Its party votes still count."
	omittedLabel="no electorate election"
	hint="Hover over an electorate, or click or tap it to switch which vote it follows."
>
	{#snippet caption(/** @type {any} */ e, /** @type {any} */ l)}
		{@const follows = mode.has(e.id) ? 'electorate' : 'party'}
		<span class="mini" aria-hidden="true"><span class="side" class:active={follows === 'party'}>p</span><span
			class="switch" class:on={follows === 'electorate'}><span class="thumb"></span></span><span
			class="side" class:active={follows === 'electorate'}>e</span></span>
		Using the <strong>{follows}</strong> vote, {winsText(e, l.party, true)} by {fmtVotes(l.margin)}.
		<span class="muted">(Click to switch to the {follows === 'party' ? 'electorate' : 'party'} vote.)</span>
	{/snippet}
</GeoMap>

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
							<td><span class="swatch" style:background={colour(f.from)}></span>{whoCell(byId[f.id], f.from)}</td>
							<td><span class="swatch" style:background={colour(f.to)}></span>{whoCell(byId[f.id], f.to)}{#if f.no_candidate}<span class="muted"> (stood no candidate)</span>{/if}</td>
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

<section class="notes small muted" aria-labelledby="notes-heading">
	<h2 id="notes-heading" class="visually-hidden">Notes</h2>
	<p id="note-split-data">
		<sup>1</sup>
		{#if data.election !== '2026'}
		Split voting data for {data.election} is available but this page doesn’t use it: assumptions about split voters are by
		electorate, not by party. We might add party-based assumptions later, but no promises.
		{:else}
		Split-voting data for {data.election} (how each party’s voters cast their electorate vote) isn’t available
		yet, so we can only set assumptions about split voters by electorate, not by party.
		{/if}
		<a href="#ref-split-data" aria-label="Back to the text">↩</a>
	</p>
</section>

<style>
	.warning p { margin: 0.3em 0; }
	/* The unrealistic-assumption warning: red text inside the assumptions box. */
	.unrealistic { color: var(--warn-text); margin: 0.5em 0 0.3em; max-width: var(--measure); }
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
	.switch[aria-checked='true'], .switch.on { background: var(--accent); }
	.switch .thumb {
		position: absolute; top: 0.15em; left: 0.15em; width: 0.9em; height: 0.9em; border-radius: 50%;
		background: var(--surface); transition: transform 0.15s;
	}
	.switch[aria-checked='true'] .thumb, .switch.on .thumb { transform: translateX(0.9em); }
	/* The hovered electorate's switch, in the map's caption (not a control: the map is). */
	/* At the caption's right-hand end; the caption is a flex item, so it can float. */
	.mini { float: right; display: inline-flex; align-items: center; gap: 0.3em; margin: 0.05em 0 0 1em; line-height: 1; }
	.mini .switch { display: inline-block; cursor: default; }
	.mini .side { width: auto; font-size: 0.85rem; }
	.switch:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
</style>
