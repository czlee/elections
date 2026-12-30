# New Zealand election data nerdery

© Chuan-Zheng Lee 2026

*READMEs in this repository were mostly or wholly written by Claude.*

Analyses of New Zealand general election results, and the websites that present them, at
**https://czlee.nz/elections/**. Python scripts download results from the
[Electoral Commission](https://electionresults.govt.nz/) and do the calculations, and each analysis
has its own static site.

My earlier scripts, for the 2020 election, are in [czlee/elections-2020](https://github.com/czlee/elections-2020).

## The sites

| Site | What it shows | Code |
|---|---|---|
| [Election margins](https://czlee.nz/elections/margins/) | How many party votes each party would need to gain or lose a seat, and the closest electorates, 2017–2026 | [site](sites/margins/), [scripts](scripts/margins/) |
| [2026 special votes projection](https://czlee.nz/elections/2026-projection/) | What the 2026 final result would be if special votes leaned as they did in a past election, projected from the preliminary count | [site](sites/2026-projection/), [scripts](scripts/2026-projection/) |
| [The 2026 election without Māori electorates](https://czlee.nz/elections/maori-to-general/) | The 2026 preliminary result if all Māori-roll voters had voted in their general electorates | [site](sites/maori-to-general/), [scripts](scripts/maori-to-general/) |
| [2026 special votes projection, overseas/domestic split](https://czlee.nz/elections/2026-projection-complicated/) | **Experimental**: a variant of the projection that treats overseas and domestic special votes separately. I haven't checked it as rigorously | [site](sites/2026-projection-complicated/), [scripts](scripts/2026-projection-complicated/) |
| [Overhang fixes](https://czlee.nz/elections/overhang-fixes/) | What the Parliaments elected from 2017 to 2026 would have looked like under various fixes proposed for overhang | [site](sites/overhang-fixes/), [scripts](scripts/overhang-fixes/) |
| [What if the threshold were different?](https://czlee.nz/elections/threshold/) | What the Parliaments elected from 2008 to 2026 would have looked like with a different party vote threshold, or without coat-tailing | [site](sites/threshold/), [scripts](scripts/threshold/) |

Each site's README covers its data commands and anything particular to it. The method behind each
analysis is in the docstrings of its scripts.

## How it fits together

```
Electoral Commission, Stats NZ, Wayback Machine
        │  scripts/download.py etc.
        ▼
data/                           downloaded (gitignored; elections also in data-archive/)
        │  scripts/<site>/
        ▼
results/                        CSVs, for looking at (gitignored)
sites/<site>/src/lib/data/      JSON, for the site (committed)
        │  npm run build, in GitHub Actions
        ▼
czlee.nz/elections/<site>/
```

The JSON is committed, so you don't need Python or any of the data to work on a site's pages.

| Path | What's in it |
|---|---|
| `sites/<site>/` | One SvelteKit project per site, each with its own `package.json` |
| `sites/common/` | Code the sites share: the horseshoe chart, map, party colours and names, base styles, social cards. See [its README](sites/common/README.md) |
| `sites/index.html`, `sites/fonts/` | The landing page, and its copy of the font |
| `scripts/<site>/` | Scripts that only one site uses |
| `scripts/` | Scripts and modules that several sites use (see [below](#shared-scripts)) |
| `data-archive/` | Compressed copies of the election data (see [below](#election-data)) |
| `NOTES.md` | Working notes: quirks of the Electoral Commission's data, where things came from, and what's been checked |

## Working on a site

Use the Node version in `.nvmrc` (`fnm use` or `nvm use`). Then, for example:

```
cd sites/margins
npm install
npm run dev        # http://localhost:5173/elections/margins/
npm run check      # svelte-check
npm run build      # writes build/
```

A change in `sites/common/` affects every site. To check it:

```
node --test sites/common/tests/                             # horseshoe seat positions
python3 scripts/horseshoe_lanes.py sites/common/horseshoe.js  # horseshoe lane table
scripts/build_diff.sh                                       # compares the built pages and images with HEAD's
```

`build_diff.sh` needs `npm install` to have been run in each site it builds. It leaves out
`overhang-fixes` and `threshold` unless you name the sites: `scripts/build_diff.sh HEAD overhang-fixes threshold`.

### Deployment

Pushing to `main` builds all the sites and deploys them to GitHub Pages
([`pages.yml`](.github/workflows/pages.yml)), if anything in `sites/` changed. A new site needs adding to
that workflow, and to the landing page.

## Regenerating the data

Run every script from the repository root. Most need only Python 3.11 or later, with no packages.
The exceptions are `concordance.py` and `export_boundaries.py`, which need geopandas:

```
python3 -m venv venv
venv/bin/pip install -r requirements.txt
```

### Election data

Start by restoring the archive, which has the results of the elections from 2008 to 2026:

```
mkdir -p data/elections
for f in data-archive/*.tar.xz; do tar -C data/elections -xJf $f; done
```

This gives a folder in `data/elections/` for each official count (`2023`) and preliminary count
(`2023-prelim`), with tidy CSVs and the raw downloads in `raw/`. For 2020's preliminary count, there's
only a saved page of national totals. For 2008, 2011 and 2014, there's only the Electoral Commission's
summary of national results (`raw/csv/e9_part1.csv`), which has to be downloaded by hand otherwise.

**The 2026 preliminary count can't be downloaded again**: the Electoral Commission has taken it down, so
the archive has the only copy here (last updated 8 November 2026, with all voting places counted). To
download the others again, use:

```
python3 scripts/download.py --election 2023               # official counts: 2017, 2020, 2023 or 2026
python3 scripts/scrape_wayback_prelim.py --election 2023  # preliminary counts: 2017 or 2023 (slow)
```

The archive also has the results by voting place that some sites need. Those come from
`download_specials.py` (for `2026-projection-complicated`) and `download_maori_places.py` (for
`maori-to-general`), in those sites' script folders.

It also has the 2023 split vote statistics that `overhang-fixes` uses, which have to be downloaded by hand
otherwise. See [its README](sites/overhang-fixes/README.md#data).

### Stats NZ data

You only need this for the electorate concordance (which matches past electorates to 2026's, for the
projections) and the map's boundaries. Download these datasets from
[Stats NZ Datafinder](https://datafinder.stats.govt.nz/), which is free but needs an account:

| Dataset | Datafinder layer |
|---|---|
| General Electoral District 2014 (for 2017) | [104062](https://datafinder.stats.govt.nz/layer/104062-general-electoral-district-2014/) |
| Māori Electoral District 2014 (for 2017) | [104063](https://datafinder.stats.govt.nz/layer/104063-maori-electoral-district-2014/) |
| General Electorates 2020 | [104580](https://datafinder.stats.govt.nz/layer/104580-general-electorates-2020/) |
| Māori Electorates 2020 | [104579](https://datafinder.stats.govt.nz/layer/104579-maori-electorates-2020/) |
| General Electorates 2025 | [122741](https://datafinder.stats.govt.nz/layer/122741-general-electorates-2025/) |
| Māori Electorates 2025 | [122742](https://datafinder.stats.govt.nz/layer/122742-maori-electorates-2025/) |
| 2023 Census electoral population at meshblock level (2025 Meshblock) | [121975](https://datafinder.stats.govt.nz/layer/121975-2023-census-electoral-population-at-meshblock-level-2025-meshblock/) |
| Regional Council 2025 Clipped (map coastline only) | [120945](https://datafinder.stats.govt.nz/layer/120945-regional-council-2025-clipped/) |

Export each as **GeoPackage**, in **NZGD2000 / New Zealand Transverse Mercator 2000 (EPSG:2193)**. Other than
the last one, use the full-resolution versions, not "clipped" or "generalised". Extract them into
`data/statsnz/`, which should end up with one folder per layer. All are CC BY 4.0.

Then:

```
venv/bin/python scripts/concordance.py               # 2023 to 2026; also --base 2020 and --base 2017
venv/bin/python scripts/export_boundaries.py         # the map; also --boundaries 2020 or 2014; needs npm install in sites/2026-projection/
```

### Each site's data

| Site | Commands |
|---|---|
| `margins` | [README](sites/margins/README.md#data) |
| `2026-projection` | [README](sites/2026-projection/README.md#data) (needs the concordance) |
| `2026-projection-complicated` | [README](sites/2026-projection-complicated/README.md#data) (needs the concordance) |
| `maori-to-general` | [README](sites/maori-to-general/README.md#data) |
| `overhang-fixes` | [README](sites/overhang-fixes/README.md#data) |
| `threshold` | [README](sites/threshold/README.md#data) |

If you've restored the archive, skip the download commands in those READMEs.

### Shared scripts

| Script | What it does |
|---|---|
| `download.py` | Downloads an election's results from the Electoral Commission's XML feed |
| `scrape_wayback_prelim.py` | Gets the 2017 and 2023 preliminary counts from the Wayback Machine |
| `seats.py` | Allocates seats under MMP. Run it to check its results against the Electoral Commission's |
| `parties.py`, `party_names.toml` | Link parties across elections, and set their display names. After editing the names, run `python3 scripts/parties.py` to update the sites |
| `concordance.py` | Matches 2017, 2020 and 2023 electorates to 2026's, by population |
| `export_boundaries.py` | Writes the electorate map's boundaries to `sites/common/data/` |
| `horseshoe_lanes.py` | Works out the horseshoe chart's lane table, and checks or updates it in `sites/common/horseshoe.js` |
| `build_diff.sh` | Compares what the sites would publish before and after a change |

## Data credits

Election results are from the [Electoral Commission](https://electionresults.govt.nz/), some of them
through the [Wayback Machine](https://web.archive.org/). Electorate boundaries and electoral populations
are from [Stats NZ](https://datafinder.stats.govt.nz/), under CC BY 4.0. The sites' font is
[Figtree](sites/fonts/LICENSE-figtree.txt), under the SIL Open Font License.
