# Shared site code

Code that all four sites (`2026-projection`, `2026-projection-complicated`, `maori-to-general`,
`margins`) use, so that the parts that should look and behave the same do, and a fix lands
everywhere at once. Each site imports it as `$common/...`, an alias set in its `vite.config.js`
(which also lets the dev server read this folder). It isn't a package and has no `node_modules`:
packages resolve from the importing site's, which is why `og.js` takes resvg as an argument
instead of importing it.

The rule of thumb: the mechanism lives here, and anything a site sets for itself (its theme
colours, its wording, what goes on its cards) stays in the site and is passed in or set over
the defaults. Code here doesn't import from a site's `#lib/`.

| File | What it is | Per-site part |
|---|---|---|
| `Parliament.svelte` | The horseshoe chart | Props (seats, names, majority, ...) |
| `Term.svelte` | A term with a hover/tap tooltip | — |
| `parties.js`, `parties.css` | Party order and colours (light and dark) | — |
| `base.css` | Layout and typography | Theme colours (`--surface`, `--text`, `--accent`, ...) in the site's `app.css`, which imports this; `--measure` (text column width, default `72ch`) can be overridden there too |
| `format.js` | Number and candidate-name formatting | — |
| `og.js` | Social card drawing: colour tokens, fonts, text measuring and fitting, the horseshoe as SVG, PNG output | The site's `src/lib/server/og.js` has the card layouts and wording, and calls `cardKit({ css, Resvg })` |

A change here changes every site (and, since the card-image URLs hash `COMMON_SOURCE`, gives every
site's social cards new URLs, so platforms fetch them afresh once). CI checks the horseshoe's
generated lane table with `python3 scripts/horseshoe_lanes.py sites/common/Parliament.svelte`.

## Phase 2: maps and electorate lists (not done yet)

`GeoMap.svelte`, `ElectorateList.svelte` and `server/data.js` are shared in spirit by the three
sites with electorates (the two projection sites and `maori-to-general`), but have drifted apart
by about 40–80 lines each, so moving them here means first deciding, case by case, which
differences are settings and which are fixes one site has and the others don't. Page routes and
`+layout.svelte` stay per site by design, and the two projection sites are kept separate even
though they share a lot.
