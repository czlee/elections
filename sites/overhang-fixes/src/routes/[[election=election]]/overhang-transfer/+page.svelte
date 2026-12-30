<script>
	import Result from '#lib/components/Result.svelte';
	import GallagherWorking from '#lib/components/GallagherWorking.svelte';
	import VoterWarning from '#lib/components/VoterWarning.svelte';
	import ProsCons from '#lib/components/ProsCons.svelte';
	import TransferBars from '#lib/components/TransferBars.svelte';
	import { colour } from '$common/parties.js';
	import { pct, pp, votes as fmtVotes } from '$common/format.js';
	import { namer, listJoin } from '#lib/site.js';
	import { electionData } from '#lib/election.js';

	const data = electionData();
	const name = namer(data.election);
	const t = data.fixes.transfer;
	const result = t.result;
	const PROPOSAL = 'https://bjsmith.github.io/equalcount/';
	const estimated = t.transfers.some((/** @type {any} */ x) => x.source === 'estimate');
	const uncovered = t.transfers.filter((/** @type {any} */ x) => !x.covered);
	const sum = (/** @type {Record<string, number>} */ o) => Object.values(o).reduce((a, b) => a + b, 0);
	const totalVotes = Object.values(result.votes).reduce((a, b) => a + /** @type {number} */ (b), 0) + result.other_votes;
	const parties = Object.keys(t.adjusted_votes).sort((a, b) => (result.votes[b] ?? 0) - (result.votes[a] ?? 0));
	const notInParliament = Object.entries(result.votes)
		.filter(([p]) => !result.qualified.includes(p)).reduce((a, [, v]) => a + /** @type {number} */ (v), 0) + result.other_votes;
	/** The votes a full-width bar stands for: the longest bar on the page. */
	// With the share slider at 100%, an overhang party's bar is its vote and all of its pool.
	const max = Math.max(notInParliament, ...t.transfers.flatMap((/** @type {any} */ x) =>
		[result.votes[x.party] + Math.max(x.needed, x.wasted + sum(x.split)), ...Object.keys(x.split).map((q) => result.votes[q])]));
	const change = (/** @type {number} */ d) => (Math.round(d) > 0 ? '+' : Math.round(d) < 0 ? '−' : '') + fmtVotes(Math.abs(d));
</script>

<h1>Overhang transfer</h1>
<div class="explainer">
	<p>
		<strong>How it works:</strong> If a party is in overhang, some of the party votes on ballots that elected its MPs
		are “transferred” to the overhang party instead—just enough to cover the overhang.
	</p>
	<p>
		Ben Smith proposes this in <a href={PROPOSAL} target="_blank" rel="noopener">Every voter counts equally</a>; see his
		site for a full explanation.
	</p>
</div>

<VoterWarning />

<ProsCons method="overhang transfer">
	<p>
		This method, proposed by Ben Smith in
		<a href={PROPOSAL} target="_blank" rel="noopener">Every voter counts equally</a>, “transfers” the party votes of
		voters who elected an MP from an overhang party to the overhang party.
	</p>
	<p>
		In this way, the overhang party itself has no seats taken from it. Instead, its winning candidates’ voters have their
		party vote counted <em>in part</em> towards the overhang party instead of their original party vote—only enough to
		cover the overhang. One way to think of this is that party votes are rearranged <em>within</em> blocs to cover the
		overhang MPs, in a way that maintains the balance of power. (This isn’t strictly true—they’re rearranged according to
		voters, not blocs—but it’s likely true in practice, as most split voters split within blocs.)
	</p>
	<p>More precisely:</p>
	<ol>
		<li>
			Wasted party votes are transferred first: Voters who cast their electorate vote for a winning candidate of the
			overhang party, and their party vote for a party that didn’t get into Parliament, have their party vote transferred
			to the overhang party. If this is more than enough, only as many as are needed to cover the overhang are transferred.
		</li>
		<li>
			Other split votes are transferred next: Voters who cast their electorate vote for a winning candidate of the
			overhang party, and their party vote for any other party, have a fraction of their party vote transferred to the
			overhang party. This fraction is the same for all such votes, and is only as much as is needed to cover the overhang.
		</li>
		<li>
			If <em>all</em> split votes were <em>fully</em> transferred and this still wasn’t enough to cover the overhang, any
			remaining post-transfer overhang seats remain as overhang seats.
		</li>
	</ol>
	<p>See <a href="{PROPOSAL}report/transfer-explainer.html" target="_blank" rel="noopener">Ben Smith’s explainer</a> for more details.</p>
	<p class="muted">
		(Germany has a similar provision for voters who elect successful independent candidates: their party votes
		<a href="https://www.gesetze-im-internet.de/bwahlg/__4.html" target="_blank" rel="noopener">don’t count at all</a>.)
	</p>
	{#snippet pros()}
		<li>All winning candidates still go to Parliament with a full vote</li>
		<li>Restores <em>bloc</em> proportionality, so the balance of power would reflect the party vote</li>
	{/snippet}
	{#snippet cons()}
		<li>Complicated to both implement and explain</li>
		<li>Maintains <em>party</em> disproportionality, because all overhang MPs still keep their seats</li>
		<li>
			Overhangs are still possible if electorates are won with small electorate vote shares, just harder to strategically
			engineer
		</li>
	{/snippet}
</ProsCons>

<ul class="notes-list">
	{#if estimated}
		<li>
			Split vote data for {data.election} isn’t available yet,<sup class="fn-ref"><a href="#note-release"
				id="ref-release" aria-describedby="notes-heading">1</a></sup> so for now split votes are estimated as in Smith’s
			proposal, based on {t.rates_from} split voting patterns.<sup class="fn-ref"><a href="#note-estimate"
				id="ref-estimate" aria-describedby="notes-heading">2</a></sup>
		</li>
	{/if}
	<li>The Gallagher indices compare seats with the party vote as cast, before any transfer.</li>
</ul>

<Result {result} />

<h2>The transfer</h2>
{#each t.transfers as x (x.party)}
	{@const split = sum(x.split)}
	{@const rows = [
		{ id: null, label: 'Not in Parliament', total: notInParliament, split: x.wasted, moved: x.wasted_used },
		...Object.entries(x.split).map(([q, n]) => ({ id: q, label: name(q), total: result.votes[q], split: /** @type {number} */ (n), moved: x.moved[q] }))
	]}
	<h3><span class="swatch" style:background={colour(x.party)}></span>{name(x.party)}</h3>
	<p>
		{name(x.party)} won {x.electorates} electorates on a party vote entitling it to {x.entitlement_before}.
		{#if x.covered}
			It needs {fmtVotes(x.total)} more party votes. From ballots that elected a {name(x.party)} MP, it gets all
			{fmtVotes(x.wasted_used)} for parties not in Parliament, then the same share, <strong>{pct(x.f, 1)}</strong>, of
			every other party’s.
		{:else}
			Every party gives up <strong>all</strong> its votes on ballots that elected a {name(x.party)} MP,
			{fmtVotes(x.total)} in all, and it still isn’t enough, so {name(x.party)} keeps
			{x.electorates - result.entitlement[x.party]} of its electorates as overhang.
		{/if}
	</p>
	<TransferBars {x} votes={result.votes} {notInParliament} {max} ev={t.electorate_votes} {estimated} legend={x === t.transfers[0]}
		transfers={t.transfers} qualified={result.qualified} otherSeats={result.other_seats} />
	<details class="in-numbers">
	<summary class="small">In numbers</summary>
	<div class="table-wrap">
		<table class="in-numbers-table">
			<thead>
				<tr>
					<th rowspan="2">Party</th>
					<th class="num" rowspan="2">Party vote</th>
					<th class="num" rowspan="2">Votes ineligible<br />for transfer</th>
					<th class="group" colspan="4">On ballots that elected a {name(x.party)} MP{#if x.source === 'estimate'}{' '}<span class="est">(estimated)</span>{/if}</th>
				</tr>
				<tr>
					<th class="num">Total</th>
					<th class="num">Stays</th>
					<th class="num">Moves</th>
					<th class="num">Share moved</th>
				</tr>
			</thead>
			<tbody>
				<tr class="own">
					<td><span class="swatch" style:background={colour(x.party)}></span>{name(x.party)}</td>
					<td class="num">{fmtVotes(result.votes[x.party])}</td>
					<td class="num muted">—</td>
					<td class="num muted">—</td>
					<td class="num muted">—</td>
					<td class="num">+{fmtVotes(x.total)}<br /><span class="small muted">{fmtVotes(x.needed)} needed</span></td>
					<td class="num muted">—</td>
				</tr>
				{#each rows as r (r.id)}
					<tr>
						<td><span class="swatch" style:background={colour(r.id)}></span>{r.label}</td>
						<td class="num">{fmtVotes(r.total)}</td>
						<td class="num">{fmtVotes(r.total - r.split)}</td>
						<td class="num">{fmtVotes(r.split)}</td>
						<td class="num">{fmtVotes(r.split - r.moved)}</td>
						<td class="num">−{fmtVotes(r.moved)}</td>
						<td class="num">{r.split > 0 ? pct(r.moved / r.split) : '—'}</td>
					</tr>
				{/each}
				<tr class="total">
					<td>Total from other parties</td>
					<td class="num">{fmtVotes(rows.reduce((a, r) => a + r.total, 0))}</td>
					<td class="num">{fmtVotes(rows.reduce((a, r) => a + r.total - r.split, 0))}</td>
					<td class="num">{fmtVotes(x.wasted + split)}</td>
					<td class="num">{fmtVotes(rows.reduce((a, r) => a + r.split - r.moved, 0))}</td>
					<td class="num">−{fmtVotes(x.total)}</td>
					<td></td>
				</tr>
			</tbody>
		</table>
	</div>
	<p class="small muted">
		{#if x.covered}Moves: all of the party votes for parties not in Parliament, then {pct(x.f, 2)} of each other party’s.{:else}Moves:
		all of them, {fmtVotes(x.needed - x.total)} short of what {name(x.party)} needs.{/if}
	</p>
	</details>
{/each}
<h2>Votes after the transfer</h2>
<div class="table-wrap">
	<table>
		<thead>
			<tr>
				<th>Party</th>
				<th class="num">Party vote</th>
				<th class="num">%</th>
				<th class="num">After the transfer</th>
				<th class="num">%</th>
				<th class="num">Change</th>
				<th class="num">%</th>
				<th class="num">Share of 120</th>
			</tr>
		</thead>
		<tbody>
			{#each parties as p (p)}
				<tr>
					<td><span class="swatch" style:background={colour(p)}></span>{name(p)}</td>
					<td class="num">{fmtVotes(result.votes[p])}</td>
					<td class="num">{pct(result.votes[p] / totalVotes)}</td>
					<td class="num">{fmtVotes(t.adjusted_votes[p])}</td>
					<td class="num">{pct(t.adjusted_votes[p] / totalVotes)}</td>
					<td class="num">{change(t.adjusted_votes[p] - result.votes[p])}</td>
					<td class="num">{pp((t.adjusted_votes[p] - result.votes[p]) / totalVotes)}</td>
					<td class="num">{result.entitlement[p] ?? 0}</td>
				</tr>
			{/each}
		</tbody>
	</table>
</div>
<p class="small muted">
	Shares are of all party votes, including parties not in Parliament{#if uncovered.length}. {listJoin(uncovered.map((/** @type {any} */ x) => name(x.party)))}
	still {uncovered.length === 1 ? 'wins' : 'win'} more electorates than {uncovered.length === 1 ? 'its' : 'their'} share,
	so the House has {result.house} seats{/if}.
</p>

<GallagherWorking {result} />

{#if estimated}
	<section class="notes small muted" aria-labelledby="notes-heading">
		<h2 id="notes-heading" class="visually-hidden">Notes</h2>
		<p id="note-release">
			<sup>1</sup> The <a href="https://elections.nz/media-and-news/2026/2026-general-election-official-results"
				target="_blank" rel="noopener">Electoral Commission</a> says they’ll release full statistics on 29 January 2027.
			<a href="#ref-release" aria-label="Back to the text">↩</a>
		</p>
		<p id="note-estimate">
			<sup>2</sup> We take the percentage of voters for each party (e.g. ACT) that split-vote for the overhang party’s
			candidate (e.g. National) in {t.rates_from}, across all general or all Māori electorates (as appropriate to the
			electorate). For each electorate that elected an MP from an overhang party, we then take the party votes as cast in
			that electorate, and apply the aforementioned percentages to take a first guess at how many split voters (e.g. party
			ACT, candidate National) there were in that electorate. These first guesses won’t add to the actual number of
			electorate votes the winning candidate (e.g. from National) got, so we scale the first guesses to fit the winning
			candidate’s vote count. We’ll replace this estimate with actual {data.election} split vote data once the Electoral Commission
			releases final statistics.
			<a href="#ref-estimate" aria-label="Back to the text">↩</a>
		</p>
	</section>
{/if}

<style>
	.notes-list { margin: 1em 0; padding-left: 1.2em; max-width: var(--measure); }
	.notes-list li { margin: 0.2em 0; }
	h3 { font-size: 1.05rem; margin: 1.2em 0 0.3em; }
	.in-numbers summary { cursor: pointer; color: var(--text-2); }
	tr.total td { font-weight: 600; }
	/* The heading over Total, Stays, Moves and Share moved, inverted so it reads as one band over them.
	   (Tried and dropped: tinting the four columns, which looked like two tables side by side.) */
	.in-numbers-table th.group {
		text-align: center; font-weight: 600; background: var(--text-2); color: var(--surface);
		border-radius: 4px 4px 0 0; border-bottom: none;
	}
	.in-numbers-table th.group .est { font-weight: 400; opacity: 0.85; }
	tr.own td { border-bottom-width: 2px; }
</style>
