# Shared site code

Code that all six sites (`2026-projection`, `2026-projection-complicated`, `maori-to-general`,
`margins`, `overhang-fixes`, `threshold`) use, so that the parts that should look and behave the same do, and
a fix lands everywhere at once. Each site imports it as `$common/...`, an alias set in its `vite.config.js`
(which also lets the dev server read this folder). It isn't a package and has no `node_modules`:
packages resolve from the importing site's, which is why `og.js` takes resvg as an argument
instead of importing it. The map's packages (`d3-geo`, `topojson-client`) are aliased to the
site's `node_modules` in its `vite.config.js` instead.

The rule of thumb: the mechanism lives here, and anything a site sets for itself (its theme
colours, its wording, what goes on its cards) stays in the site and is passed in or set over
the defaults. Code here doesn't import from a site's `#lib/`.

| File | What it is | Per-site part |
|---|---|---|
| `Parliament.svelte`, `horseshoe.js` | The horseshoe chart, and its geometry (where each seat goes) as a plain module, snapshot-tested by `tests/horseshoe.test.js` | Props (seats, names, majority, ...) |
| `Byline.svelte` | The byline under the main heading, with the link to the landing page (each `+layout.svelte` has the same link in its footer) | — |
| `Term.svelte` | A term with a hover/tap tooltip | — |
| `parties.js`, `parties.css` | Party order and colours (light and dark); `party(id)` and `shortName(id)` for display names: today's, or with an election (their third argument), the party's name at that election | — |
| `grammar.js` | Party names in running text: `prose(p)` ("the Greens", or the short name), `possessive`, `verb(p, 'gains', 'gain')`, `it`, `its` and `adjective`, each taking a record from `party(id)` | — |
| `data/parties.json` | Party display names by party_id (`short`, and `plural`/`prose`/`adjective`/`former` where set), written by `scripts/parties.py` from `scripts/party_names.toml`. Every site export rewrites it; run `python3 scripts/parties.py` after editing the TOML | Each site's data loader (`server/data.js`, or `elections.js` on the margins site) fills names in by id: the exported data has party ids, not names |
| `base.css` | Layout and typography | Theme colours (`--surface`, `--text`, `--accent`, ...) in the site's `app.css`, which imports this; `--measure` (text column width, default `72ch`) can be overridden there too |
| `format.js` | Number and candidate-name formatting | — |
| `seats.js` | The seat allocation and Gallagher indices, for the sites that work out results in the browser (`overhang-fixes`, `threshold`): a copy of `scripts/seats.py` and parts of `scripts/overhang-fixes/fixes.py`, checked by each site's `npm test` | `rules`: the threshold, and whether winning an electorate qualifies a party (coattailing) |
| `GeoMap.svelte`, `data/electorates-<year>.topo.json` | The electorate map (the sites with electorates), and the boundaries it draws (2025's, used in 2026; 2020's, used in 2020 and 2023; 2014's, used in 2014 and 2017), from `scripts/export_boundaries.py` | Props: `leader(e)` (who leads in whatever the page is showing, so a page can have any number of views), `describe` (the hover caption), `href`, `flipLabel`, `ariaLabel`, `maori` for the Māori electorates panel, `boundaries` for boundaries other than 2025's, `onselect` and `selected` to make electorates buttons rather than links, `caption` for a formatted hover caption, and `omittedText` and `omittedLabel` for why an electorate is left out |
| `og.js` | Social card drawing: colour tokens, fonts, text measuring and fitting, the horseshoe as SVG, PNG output | The site's `src/lib/server/og.js` has the card layouts and wording, and calls `cardKit({ css, Resvg })` |

A change here changes every site (and, since the card-image URLs hash `COMMON_SOURCE`, which includes
`data/parties.json`, gives every
site's social cards new URLs, so platforms fetch them afresh once). CI checks the horseshoe's
generated lane table with `python3 scripts/horseshoe_lanes.py sites/common/horseshoe.js`, and runs
`node --test sites/common/tests/`, which fails if any seat in the horseshoe moves (for every House size
from 56 to 250, and real seat sets); after a deliberate change, rerun it with `UPDATE_SNAPSHOTS=1` and
check the snapshot's diff shows only the cases you meant to change.

## What stays per site

Page routes and `+layout.svelte` stay per site by design, and the two projection sites are kept
separate even though they share a lot. So do `ElectorateList.svelte` and `server/data.js`, after
comparing them (November 2026): the lists' columns, filter and wording differ between sites, and
what's left in common (a search box and sortable headers) is too little to be worth a generic
table. Each site's `data.js` reads its own JSON shape, and its `summaries()` gives the rows that
`GeoMap` reads: `slug`, `name`, `flips`, `winner`/`winner_party`, `prelim_winner`/`prelim_winner_party`,
`margin_pct`, `prelim_margin_pct`, and, for an electorate with no projection, `omitted` and
`winner_label`.
