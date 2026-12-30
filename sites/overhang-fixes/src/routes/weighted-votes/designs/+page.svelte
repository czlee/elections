<script>
	// The designs considered for the weighted-votes chart, side by side: version 1 (squares filled to
	// their weight), version 2 (space for votes, squares shrunk) and version 3 (space for votes,
	// circles cut down; chosen, with the pie and National in proportion), with the options tried in
	// each. Not linked from the site. The only page that may use src/lib/designs/.
	import WeightedParliament from '#lib/components/WeightedParliament.svelte';
	import WeightedSquares from '#lib/designs/WeightedSquares.svelte';
	import WeightedCircles from '#lib/designs/WeightedCirclesVariants.svelte';
	import { chart } from '#lib/site.js';
	import { electionData } from '#lib/election.js';

	const data = electionData();
	const result = data.fixes.weighted.result;
	const c = chart(result, data.election);
	const weights = Object.fromEntries(Object.entries(result.seats)
		.filter(([, s]) => /** @type {any} */ (s).weight !== undefined).map(([p, s]) => [p, /** @type {any} */ (s).weight]));
	const common = { seats: c.seats, names: c.names, majority: result.majority, mark: result.overhang_by_party, weights, highlightLabel: 'overhang' };
	/** @type {{split: 'pie' | 'area' | 'width', label: string, note: string}[]} */
	const splits = [
		{ split: 'pie', label: 'Pie (chosen)', note: 'Five slices of 72°: equal in area and angle.' },
		{ split: 'area', label: 'Parallel, equal area', note: 'Each strip a fifth of the circle, so the middle strips are narrower.' },
		{ split: 'width', label: 'Parallel, equal width', note: 'Each strip a fifth of the width: 14%, 23%, 25%, 23% and 14% of the circle.' }
	];
	/** @type {{spread: 'even' | 'proportional', label: string, note: string}[]} */
	const spreads = [
		{ spread: 'even', label: '10 in each lane', note: 'The inner two lanes have 8 slots, the outer two 9, so the inner lanes are packed tighter (gaps of 3.1 against 4.8) and the rows drift apart going up.' },
		{ spread: 'proportional', label: 'In proportion to slots (chosen)', note: '9, 9, 11 and 11, in proportion to each lane’s slots: gaps of 4.6 and 3.4, and no rows.' }
	];
</script>

<svelte:head>
	<meta name="robots" content="noindex" />
</svelte:head>

<h1>Weighted MP votes: chart designs</h1>
<p>
	The ways we tried to draw the {data.election} Parliament under <a href="../">weighted MP votes</a>, where National’s 40
	MPs have 0.85 of a vote each and Te Pāti Māori’s 5 have 0.2, so the House has 130 MPs but 120 votes. Every version
	counts votes in its totals, with the MPs beside them.
</p>

<h2>Version 1: squares filled to their weight</h2>
<p>
	The usual horseshoe of 130 seats, all squares. An overhang party’s MP is filled from the bottom up to its weight, like a
	gauge. The majority line is where half the votes are on each side, so it leans: a seat to the left of the top.
</p>
<div class="row">
	<div class="mock"><h3>The chart</h3><WeightedSquares {...common} /></div>
	<div class="mock"><h3>Te Pāti Māori</h3><div class="closeup"><WeightedSquares {...common} focus="te-pati-maori" /></div></div>
	<div class="mock"><h3>National</h3><div class="closeup tall"><WeightedSquares {...common} focus="national" /></div></div>
</div>

<h2>Version 2: space for votes, squares shrunk</h2>
<p>
	The horseshoe of 120 slots, each party taking as many as it has votes, so the chart shows the House by votes and the
	majority line is straight up. National’s 40 MPs share its 34 slots, shared out lane by lane in proportion to each lane’s
	slots and shrunk to fit: 0.82 or 0.89 of a square, not quite 0.85, and the lanes don’t line up. Te Pāti Māori’s 5 MPs
	share one slot.
</p>
<div class="row">
	<div class="mock"><h3>The chart</h3><WeightedSquares {...common} sized /></div>
	<div class="mock">
		<h3>Te Pāti Māori: slivers along the arch</h3>
		<div class="closeup"><WeightedSquares {...common} sized strips={false} focus="te-pati-maori" /></div>
		<p class="small muted">Five slivers turned to follow the curve, as National’s MPs follow the lane.</p>
	</div>
	<div class="mock">
		<h3>Te Pāti Māori: an upright square in strips</h3>
		<div class="closeup"><WeightedSquares {...common} sized focus="te-pati-maori" /></div>
		<p class="small muted">Upright like the seats beside it, split by thin lines.</p>
	</div>
	<div class="mock"><h3>National</h3><div class="closeup tall"><WeightedSquares {...common} sized focus="national" /></div></div>
</div>

<h2>Version 3: space for votes, circles cut down (chosen)</h2>
<p>
	As version 2, but with circles. A National MP is a circle with a slice cut off across the lane, leaving 0.85 of it. The
	cut takes 21% off its length, so 40 of them fit in National’s 34 slots, every one the same size, with gaps between
	them of 3.1 to 4.8 (3.8 between full circles). Te Pāti Māori’s five MPs share one circle. The site uses this
	version, with Te Pāti Māori’s circle as a pie and National’s MPs shared in proportion to each lane’s slots.
</p>
<h3>Te Pāti Māori’s seat</h3>
<div class="row">
	{#each splits as o (o.split)}
		<div class="mock">
			<h4>{o.label}</h4>
			<div class="closeup"><WeightedCircles {...common} split={o.split} focus="te-pati-maori" /></div>
			<p class="small muted">{o.note}</p>
		</div>
	{/each}
</div>
<h3>National’s 40 MPs in 34 slots</h3>
<div class="row">
	{#each spreads as o (o.spread)}
		<div class="mock">
			<h4>{o.label}</h4>
			<div class="closeup tall"><WeightedCircles {...common} spread={o.spread} focus="national" /></div>
			<p class="small muted">{o.note}</p>
		</div>
	{/each}
</div>
<h3>The whole chart</h3>
<div class="row">
	<div class="mock"><h4>As chosen</h4><WeightedParliament {...common} /></div>
	{#each splits.filter((o) => o.split !== 'pie') as o (o.split)}
		<div class="mock">
			<h4>{o.label}</h4>
			<WeightedCircles {...common} split={o.split} spread="proportional" />
		</div>
	{/each}
</div>

<style>
	.row { display: grid; grid-template-columns: repeat(auto-fill, minmax(15rem, 1fr)); gap: 1.5em; margin: 1em 0 2em; align-items: start; }
	.mock h3, .mock h4 { margin: 0 0 0.4em; font-size: 1rem; }
	.closeup { max-width: 12rem; }
	.closeup.tall { max-width: 9rem; }
</style>
