# Notes

Working notes for this repo: facts we've established about the Electoral
Commission's results website, and (later) plans. Dates are when something was
checked; the site changes, so re-check anything old before relying on it.

How to set up, run things and regenerate the data is in README.md and each site's README, which are kept
up to date. The entries here are mostly a record: each was right on its date.

## Layout (26 November 2026)

The scripts are in `scripts/`, mirroring `sites/`: shared ones in `scripts/`, each site's own in
`scripts/<site>/`; run from the repo root (see README.md). The script names in the rest of these notes
are from before this move: `project_specials.py` etc. are `scripts/2026-projection/` for the
single-multiplier projection, and `scripts/2026-projection-complicated/` for the overseas/domestic
split; the others are in `scripts/`, which also has `party_names.toml`
(`candidate_name_exceptions.toml` is in `scripts/2026-projection-complicated/`). The split version writes to `results/2026-projection-complicated/`.
The downloaded inputs are in `data/elections/<year>[-prelim]/` (they were in `results/` until 26 November 2026;
older entries below that mention `results/` for a downloaded file mean `data/elections/`).

**Reproducing the committed site data (26 November 2026).** Regenerating a site's JSON from the scripts
(`--outdir` to a temporary directory, then compare with `sites/<site>/src/lib/data/`) gives the committed
files, apart from the `generated` date (the day the script ran). (Until 3 December 2026 the main site's
2017 and 2023 `electorates.json` also had a dead `rows[].base.candidates`; regenerating them dropped it.)

**Party names aren't in the site data (3 December 2026).** The exports write party ids (the section names
in `scripts/party_names.toml`), not display names; `scripts/parties.py` writes the names to
`sites/common/data/parties.json` (every export does this too), and each site's data loader fills them in
by id. Renaming a party for display is an edit to the TOML and `python3 scripts/parties.py`, with no
site data to regenerate. The Māori-to-general site's small 2026 parties that stood only electorate
candidates aren't in the TOML (adding them would change the projections, which treat unknown parties'
candidates as "other"), so their names, and Tākuta Ferris's, are in its `national.json` `extra_names`.

## Tooling

- **Don't use Chromium (or headless browser screenshots) to check sites here** (user's instruction, 27 November
  2026; they suspect a WSL limitation, not verified). Check with `npm run check` and `npm run build`, read the
  prerendered `build/**/index.html` if needed, and leave visual inspection to the user (`npm run dev`).

## Facts

### Site access (checked 8–9 November 2026)

- **Everything except the XML feeds is blocked to scripts.** Cloudflare returns
  a 403 "Sorry, you have been blocked" page (about 4.8–6 KB of HTML) for the
  homepage, the `statistics/` pages and the per-voting-place CSVs, on both
  `www.electionresults.govt.nz` and `archive.electionresults.govt.nz`. Checked
  for 2002, 2014, 2017, 2020 and 2023. Claude's web-fetch tool, which runs from a
  different network, was blocked too, so it isn't specific to one IP address.
  Leaving out the User-Agent doesn't help.
- **The per-voting-place CSVs are in the Wayback Machine** (checked 20 November
  2026): CDX lists `party-` and `candidate-votes-by-voting-place-N.csv` for
  every electorate of 2017, 2020 and 2023. `download_specials.py` uses them.
  The user saved 2023's party CSVs for electorates 1 and 21 from the live site
  in a browser (`data/live-site/`): byte-identical to the Wayback copies
  (captured January 2026).
- **The `/xml/` paths are reachable** with a custom User-Agent (we use
  `Elections Analysis`) or curl's default. **Python's default User-Agent
  (`Python-urllib/3.x`) gets a 403 even on `/xml/`**, so scripts must set one.
- **Use the main host, not the archive host.**
  `https://www.electionresults.govt.nz/electionresults_YYYY/xml/` serves files
  *and* directory listings. On `archive.electionresults.govt.nz` the same paths
  serve individual files but listings return 403 (a 1.3 KB origin error, not the
  Cloudflare page).
- Courtesy delay between requests: 0.4 s.

### Which years have XML

| Election | Base URL | Contents |
|---|---|---|
| 2026 | `https://www.electionresults.govt.nz/electionresults_2026/xml/` | official results, released 27 November 2026 and corrected on 8 December (`updated="2026-12-08"`), 71 electorates |
| 2026 preliminary | none now: `electionresults_2026_preliminary/xml/election.xml` gives a 404 (checked 31 December 2026) | was the preliminary count (`updated="2026-11-08"`). The only copy here is `data-archive/2026-prelim.tar.xz` |
| 2023 | `https://www.electionresults.govt.nz/electionresults_2023/xml/` | official results (`updated="2024-11-10"`) |
| 2020 | `https://www.electionresults.govt.nz/electionresults_2020/xml/` | official results (`updated="2020-11-20"`) |
| 2017 | `https://www.electionresults.govt.nz/electionresults_2017/xml/` | official results (`updated="2017-10-07"`), 71 electorates, same layout (checked 10 November 2026) |
| 2014, 2011, 2008 | none: `electionresults_YYYY/xml/election.xml` gives a 404 | CSVs only, which are blocked. The user downloaded the national summaries in a browser (31 December 2026): `electionresults_YYYY/e9/csv/e9_part1.csv`, linked from `e9/html/statistics.html`, saved as `data/elections/YYYY/raw/csv/e9_part1.csv`. `scripts/threshold/threshold.py` reads them |

No 2023 preliminary feed found: `electionresults_2023_preliminary` gives a 404
on both hosts. The 2023 preliminary count was recovered from the Wayback
Machine instead (next section).

### 2023 preliminary count from the Wayback Machine (checked 10 November 2026)

- The Wayback Machine has the HTML page for each electorate,
  `electionresults_2023_preliminary/electorate-details-NN.html`, for 71 of 72
  electorates, captured 27 October – 1 November 2023, all showing 100% of
  results counted. **No. 39 (Port Waikato) wasn't archived**, although the page
  existed (`electorate-status.html` links to it). A candidate died, so the
  electorate vote went to a by-election, but the party vote was counted as
  normal: the status page shows 100% of its voting places counted, with no
  candidates. There are no archived XML, CSVs or spreadsheets. The only other
  captures are summary pages and `statistics/pdf/61_ElectionDay.pdf`.
- **National preliminary party totals** are on the archived overview page
  (`index.html`, captured 20231026013849, 100% of results counted): valid party
  votes for each party, 2,254,441 in total (National 878,288, Labour 606,663,
  Green 242,845, ACT 202,664, NZ First 145,649, Te Pāti Māori 58,949). The
  `project_specials.py` scripts read them from the saved page. Subtracting the 71 electorates' sums (2,221,193) gives
  **Port Waikato's preliminary party votes: 33,248 valid**, against 42,399 in
  the official count (ratio 1.28, inside the other electorates' range). Every
  party's implied figure is positive, and the six largest parties' ratios are
  1.24–1.70 (National 16,885 → 21,277). Port Waikato's preliminary party
  informals can't be recovered this way, because the overview page has no
  informals figure.
- The pages give electorate totals only: candidate votes, party votes,
  candidate and party informals, and a total for each side. They don't say
  which party a candidate belongs to, and they use parties' full names
  (`party_name` in `parties.xml`, which for the Animal Justice Party has a
  trailing space).
- **Rate limit:** at 1 request a second the Wayback Machine refused all
  connections from our IP address after 17 pages, for a few minutes. 5 seconds
  between requests worked.
- `https://web.archive.org/web/<timestamp>id_/<url>` serves the page as
  originally captured, without the Wayback toolbar, but still gzip-compressed.
- Checked against the 2023 official feed: all 71 electorate names, every party
  and every candidate match, and every candidate's party (taken from the
  official `candidates.xml`) matches. Final votes cast are 1.14 (Invercargill)
  to 1.54 (Māngere) times the preliminary votes cast. In 24 party rows (all
  very small parties, the largest drop being 56 votes) and 1 candidate row,
  the final count is lower than the preliminary count.

### 2017 and 2020 preliminary counts from the Wayback Machine (checked 10 November 2026)

- **2017: complete.** All 71 `electionresults_2017_preliminary/electorate-details-NN.html`
  pages are archived (captured 30 September – 12 October 2017, all at 100% of
  results counted), in the same layout as 2023, so the same parser works. Many
  captures are under `http://...:80/` URLs; the CDX index finds them anyway.
  Checks: candidate and party votes plus informals equal the page totals in
  every electorate; every electorate name, party and candidate (and every
  candidate's party) matches the 2017 official feed; and the 71 electorates'
  valid party votes sum to **2,169,802, exactly the national preliminary total**
  on the archived overview page (`index.html`, captured 20171011234809), with
  National, Labour, Green, NZ First and ACT also matching exactly. Final votes
  cast are 1.11 (Invercargill) to 1.39 (Auckland Central) times the preliminary
  votes cast. In 27 party rows (all small parties; the largest drop is the Māori
  Party in electorate 20, 195 → 92) and 2 candidate rows, the final count is lower.
- 2017 also has 71 archived `statistics/csv/NN_ElectionDay.csv` files. Not
  looked at yet; they may give the preliminary count by voting place.
- **2020: electorate pages unusable.** All 72 electorate pages were captured
  (178 captures, 18 October 2020 into 2021), but every capture is a 403 (162,
  about 5–7 KB, i.e. the Cloudflare block page, which shows as a CAPTCHA) or a
  404 (16). Captures of `electionresults_2020/electorate-details-*` from before
  the official results (17 October – 6 November 2020) are all 403 too. The only
  good 2020 preliminary pages are `index.html` (captured 20201103192629) and
  `referendums-results.html`. `index.html` has the **national preliminary party
  votes** at 100% counted: 2,383,796 valid party votes (Labour 1,171,544,
  National 638,606, ACT 190,139, Green 180,347, NZ First 63,534, Māori Party
  23,932). Other archives (e.g. archive.today) haven't been checked.
  Saved on 14 November 2026 to `data/elections/2020-prelim/raw/index-20201103192629.html`
  from `web.archive.org/web/20201103192629id_/https://www.electionresults.govt.nz/electionresults_2020_preliminary/index.html`
  (note `_preliminary`; the same path without it redirects to a 2021 403
  capture). Same table layout as 2023, 17 parties, rows sum to the total.
- **2014 and earlier:** nothing archived under `electionresults_2014_preliminary/`,
  and there's no official XML to match against.

### 2023 Port Waikato by-election (checked 10 November 2026)

- Official results feed at
  `https://www.electionresults.govt.nz/2023_port_waikato_byelection/xml/`
  (same layout; listing works; `updated="2023-12-15"`). Electorate vote only
  (no party vote), 18,728 votes cast (35.7% turnout), 9 candidates: National
  14,296, NZ First 2,864, then seven under 410. **No Labour, Green or ACT
  candidate.** No preliminary count in the feed, and the Wayback CDX index
  has no captures under `*port_waikato*`. The elections.nz press release on
  its preliminary results is behind Incapsula (blocked to curl).
- So it can't give 2023 electorate-vote special-vote multipliers for Port
  Waikato: it's a different contest without the main left-wing parties.

### Stats NZ boundary and population data (checked 10 November 2026)

- Downloaded as one Datafinder zip (5 layers, GeoPackage, EPSG:2193) and
  extracted to `data/statsnz/`. Layer IDs are in README.md. All five are
  MultiPolygon layers. The population layer (121975) has the 2025 meshblock
  polygons themselves (57,535 meshblocks), so no separate meshblock layer is
  needed.
- Electorate names in the Stats NZ layers match the Electoral Commission's
  exactly: 2020 layers vs 2023 results (65 general + 7 Māori = 72), 2025 layers
  vs 2026 preliminary results (64 + 7 = 71).
- Each meshblock's representative point falls in exactly one electorate in
  each of the four electorate layers. No 2025 meshblock has less than 99% of
  its area in a single 2020 general electorate, so meshblocks don't cross the
  old boundaries.
- **Confidentialised:** counts below six (including zero, since no value is 0)
  are shown as `-999`; all other counts are randomly rounded to base 3.
  - General: 5,661 meshblocks suppressed. Known values sum to 4,478,964, which
    is 3,633 *more* than the 2025 electorates' published total (4,475,331), so
    rounding noise outweighs the suppressed counts. Treating suppressed values as
    0 is fine.
  - Māori: 29,966 meshblocks suppressed. Known values sum to 479,916 against a
    published 520,005, so 40,089 (7.7%) is hidden. The gap is never negative and
    works out at 1.10 (Te Tai Tonga) to 1.94 (Waiariki) per suppressed meshblock
    across the 7 Māori electorates. Plan: impute each 2025 Māori electorate's gap
    evenly over its suppressed meshblocks.
- The 2020 layers' population fields are 2018 Census figures. Don't use them.
- **2014 electorate layers** (for the 2017 election; downloaded by the user on
  14 November 2026 as `statsnz-new-zealand-2layers-GPKG.zip`, extracted to
  `data/statsnz/general-electoral-district-2014/` and
  `maori-electoral-district-2014/`): 64 + 7 MultiPolygons, EPSG:2193, codes
  `GED2014_V1_00` / `MED2014_V1_00`. Names have no macrons ("Kaikoura"), and the
  Māori layer has a stray `\x81` byte where a macron would be ("Ta\x81maki
  Makaurau"); `concordance.name_key()` strips both, and every name then
  matches the 2017 results one to one. 2025 meshblocks mostly sit inside one
  2014 electorate: 91 have under 99% of their area in one (6,624 people), 2
  under 90% (171), none under 50%; Māori: 4 under 99%, all with no population.

### Special-vote estimates in the preliminary press releases (checked 10 November 2026)

- **2026** ([release](https://elections.nz/media-and-news/2026/2026-general-election-preliminary-results),
  fetchable with curl): "The number of special votes is approximately
  399,365 including 96,947 overseas and dictation votes", on 2,432,403
  ordinary votes counted (including informals). **The XML's
  `total_special_votes` (297,418) is different**: 101,947 lower, which is the
  overseas and dictation votes plus exactly 5,000. Not explained. Use the press
  release figure.
- **2023** ([release](https://elections.nz/media-and-news/2023/election-night-results-for-the-2023-general-election),
  blocked by Incapsula, so read via Wayback capture `20231021094025`): "Special
  declaration votes still to be counted are estimated at 567,000 (20.2% of
  total votes). This includes an estimated 80,000 overseas and dictation
  votes." Its party table (2,244,380 total, National 875,234) was written on
  election night, before counting finished, so it's slightly lower than the
  100%-counted overview page below. Use the overview page.
  - Every party is 0.2–1.0% higher on the overview page than in the release
    (total +10,061, ratio 1.0045; Te Pāti Māori +1.0%, Labour +0.6%). So it's
    a later snapshot, not a different definition: both are valid party votes.
    The release's "2,244,380 ordinary votes counted" is that same valid party
    total, though the release calls it ordinary votes. Captures of the overview
    page on 25 October (`20231025055838`) and 26 October 2023 are identical
    (100.0% counted).
  - So don't mix the two: a ratio like (site valid party votes / release
    total) comes out above 1. In 2026 the release and the feed agree (party
    total 2,418,565; 2,432,403 votes counted including informals).
- **2020** ("Election night results for the 2020 General Election", 17 October
  2020; blocked to scripts, saved by the user on 14 November 2026 to `data/`):
  "Special declaration votes still to be counted are estimated at 480,000 (17%
  of total votes). This includes an estimated 66,000 overseas and dictation
  votes." Based on 2,397,117 votes counted, including 15,645 party informals.
  Its party table sums to 2,381,472 (= counted − informals; the table has a
  Total row), Labour 1,169,397. That's 2,324 below the archived overview page
  (2,383,796, Labour 1,171,544): the release says "a small number of
  outstanding results will be finalised on 18 October". As in 2023, use the
  overview page for the preliminary count.
- **2017** ("Preliminary results for the 2017 General Election", 24 September
  2017; saved the same way): "Special declaration votes still to be counted
  are estimated at 384,072 (15% of total votes). This includes an estimated
  61,375 overseas and dictation votes." Based on 2,179,668 votes counted,
  including 9,866 party informals. Its party table sums to 2,169,802, exactly
  the overview page and the scraped electorate pages (National, Labour, NZ
  First and Green match too), so in 2017 the release and the site agree.

### 2023 preliminary national party totals (checked 10 November 2026)

- Saved from Wayback capture `20231026013849` of
  `electionresults_2023_preliminary/index.html` to
  `data/elections/2023-prelim/raw/index-20231026013849.html` (table
  `#overall-results-table`). The `project_specials.py` scripts read it. Total 2,254,441.
- The overview uses some names that differ from the official feed's
  `party_votes.csv`: "New Zealand Loyal" (official: "NZ Loyal") and "Leighton
  Baker Party" (official: "Leighton Baker"). It lists Freedoms NZ's component
  parties (NZ Outdoors & Freedom, Rock the Vote NZ, Vision New Zealand) with
  "-", since votes for them counted under Freedoms NZ.
- **`p_no` isn't stable across elections**, so it can't be used to link
  parties between 2023 and 2026. Most numbers carry over (e.g. 24: "The
  Opportunities Party (TOP)" → "Opportunity Party", 34: "New Conservatives" →
  "Conservative Party NZ", 52: "Animal Justice Party" → "Animal Justice Party
  Aotearoa New Zealand"), but New Zealand Loyal (54 → 70), Vision New Zealand
  (32 → 66) and the Alliance (6 → 68) got new numbers.

### XML layout (the same for 2017, 2020, 2023 and 2026)

- Top level: `election.xml`, `electorates.xml`, `parties.xml`,
  `candidates.xml`, `statistics.xml`, `votingplaces.xml`.
  - `election.xml`: national statistics and party totals and seats.
    `total_special_votes` and `total_minimal_votes` are national figures only.
    In official results (2023) `total_special_votes` is 0.
  - `electorates.xml`: `e_no` → electorate name.
  - `parties.xml`: `p_no` → abbreviation, short name, full name, whether
    registered.
  - `candidates.xml`: `c_no` → name, electorate, party, list number. **Party
    `0` means independent and isn't listed in `parties.xml`.** Electorate `0`
    means list-only.
  - `votingplaces.xml`: `vp_id`, `vp_e_no` (the place's home electorate),
    address, lat/lon. It has **no** `vp_no` and doesn't say which electorates'
    votes a place took, so voting-place file names can't be built from it. Use
    the directory listings.
- `eNN/eNN.xml` (two-digit electorate number): electorate statistics (votes
  cast, party informals, candidate informals, etc.), plus party and candidate
  votes keyed by `p_no` / `c_no`. Attributes include `final` and `updated`.
- `eNN/votingplaces/NN-VVPPP.xml`: one file per voting place per electorate
  whose votes it took. `NN` = the electorate, `VV` = the voting place's home
  electorate, `PPP` = `vp_no`. For example, `01-47017` is a place in electorate
  47 that took Auckland Central votes. Contains ballot papers issued,
  informals, and party and candidate votes. `vp_no` 200+ and `vp_no` 0 entries
  exist (e.g. `01-23000`, with 0 ballots issued); what they mean is unknown.
  Numbering has gaps.

### Deriving per-electorate special votes

- **Decision (10 November 2026): don't derive special votes by subtracting
  voting-place sums from `eNN.xml`.** Whether voting-place files include
  specials isn't consistent between years (below), and even for 2023 the
  exclusion is inferred, not confirmed against a published figure. Use
  recovered preliminary counts and the preliminary-to-final gap instead.
- **Whether voting-place files include specials depends on the year**
  (spot-checked 10 November 2026 by comparing `eNN.xml` with the sum of that
  electorate's voting-place files, for every party, candidate and informal
  count):
  - **2023 official: ordinary votes only** (inferred 10 November; confirmed
    20 November 2026: no `vp_no` 300+ files, and Auckland Central's gap of
    12,046 party votes is within 8 of the CSV's special-vote rows, 12,038). Every party
    and candidate has more votes in `eNN.xml` than in the voting-place sum
    (never fewer), and so do informals. Gaps: Christchurch Central 9,927 party / 9,122 candidate (24.6%
    of votes cast), Palmerston North 6,072 / 5,524 (16.7%), Wellington Central
    13,150 / 12,544 (28.3%), Tāmaki Makaurau 8,512 / 7,048 (31.8%).
  - **2020 and 2017 official: specials already included.** Sums nearly or
    exactly equal `eNN.xml`, informals included: 2020 Dunedin gap 18 party / 13
    candidate, 2020 Northland 60 / 60, 2017 Rongotai 0 / 0. The files are dated
    after the official results (2020-11-20, 2017-10-07), so this isn't a
    preliminary snapshot. **The specials are the `vp_no` 4xx files**
    (found 20 November 2026; no tag marks them, only the number). **Which
    number holds which category varies between electorates**, even within a
    year, so they can't be labelled from the XML alone:
    - 2020 Auckland Central: 401 overseas, 402 overseas party-only, 403 before
      polling day, 404 on polling day, 405 party-only (all match the CSV
      exactly). 2020 Banks Peninsula: 401 overseas, 402 before, 403 on, 404
      party-only, 405 empty.
    - 2017 Auckland Central: 401 overseas, 402 before, 403 on, 404 party-only
      (2017's CSVs have no overseas party-only row).
    - `download_specials.py --check-xml` compares all 4xx files together with
      the CSVs' special votes, for every electorate and party: 2017 matches
      exactly. 2020 matches in the 10 electorates with a separate overseas
      party-only file; in the other 62, **the XML leaves out the overseas
      party-only votes** (120 votes in 48 electorates; 14 had none), and
      otherwise matches exactly.
    - 3xx files exist too (2017 Auckland Central: 302 has 163 ballots, 303 has
      13; 301 and 2020's 301–302 are empty). They aren't special-vote rows
      in the CSV, so they're presumably counted as ordinary. Not identified.
    The small 2020 gaps aren't explained. The missing overseas party-only
    votes are only part of them at most (Dunedin: 5 of 18; Northland: 0 of 60).
  - **2026 preliminary: sums equal `eNN.xml` exactly** (Auckland Central,
    Glendene, Palmerston North, Southland, Te Tai Tokerau). That's expected,
    since specials aren't counted yet. Ballot papers issued can differ slightly
    from `total_votes_cast` (e.g. 30,161 vs 30,110 in Auckland Central).
  - **2026 official: ordinary votes only**, like 2023, going by the Māori electorates' files, the only ones
    downloaded (31 December 2026; see "Updated to the final count", below).
  - `vp_no` 0 and 200+ files don't hold the 2023 specials: they contain
    ordinary votes (e.g. 7,583 ballots in Wellington Central's 200+ files) and
    the gap remains with them included.
- For reference only (not to be relied on): in 2023, `eNN.xml` totals − the
  sum of voting-place files gives what look like specials. For Auckland
  Central (61 files): 35,463 votes cast vs 23,488 ballot papers issued at
  voting places; a gap of 12,046 party votes and 11,227 candidate votes. This
  rests on an inference: the gaps are always positive, 17–32% of votes cast,
  and largest in seats expected to have many specials. Missing voting-place
  files would also produce positive gaps.
- The preliminary-to-final gap also includes official-count revisions to
  ordinary votes, not just specials, so recovered preliminary counts (from the
  Wayback Machine) are the more direct source anyway. The 2023 subtraction
  figures are at most a rough sanity check on them.
- For 2023, the XML has **no** split of special votes into overseas, before
  polling day, on polling day and party-only (2017 and 2020: see the 4xx files
  above). The CSVs have it for every year (next section).
- Size: 2023 has about 10,655 voting-place results (`total_voting_places_counted`),
  about 72 minutes at 0.4 s per request. 2026 preliminary has 9,389.

### Special votes by category (checked 20 November 2026)

- The CSVs' special-vote rows, by label before " - <electorate>":
  "Overseas Special Votes Including Defence Force"; overseas party-only
  ("Overseas Votes Allowed for Party Only" in 2020, "Overseas Special Votes
  for Party Only" in 2023, none in 2017); "Special Votes BEFORE Polling Day";
  "Special Votes ON Polling Day"; "Votes Allowed for Party Only". Other rows
  are ordinary: voting places, "Voting places where less than 6 votes were
  taken", hospital teams. A voting place can have "Special" in its name
  ("Wairau Valley Special School").
- For every electorate and party in all three years, ordinary + overseas +
  domestic equals the CSV's total row and `party_votes.csv`.
- Final − prelim = overseas + domestic + revisions, where revisions = final
  ordinaries − prelim (the official count's corrections). National totals
  (prelim as `project_specials.py` reads it):

  | | 2017 | 2020 | 2023 |
  |---|---|---|---|
  | overseas counted / estimate | 58,952 / 61,375 | 61,037 / 66,000 | 77,189 / 80,000 |
  | domestic counted / estimate | 359,028 / 322,697 | 427,739 / 414,000 | 505,364 / 487,000 |
  | revisions (% of prelim) | 4,114 (0.19%) | 13,848 (0.58%) | 14,217 (0.63%) |

  The estimates are the press releases' (overseas includes dictation votes,
  which the CSVs count as domestic; domestic = total estimate − overseas).
- Overseas and domestic multipliers differ a lot. 2023: Labour 0.65 / 1.05,
  Green 2.26 / 1.24, ACT 1.19 / 0.75, NZ First 0.49 / 0.73, Te Pāti Māori
  1.23 / 1.91. Overseas was 12–14% of counted specials in 2017–2023, but
  96,947 of 2026's 399,365 estimate (24%).
- Revisions are lumpy. 2023 (71 electorates, without Port Waikato): median
  about 0%, 29 negative; Māngere +11.8%, Hutt South +8.1%, Coromandel +4.6%,
  Te Tai Tonga +4.3%, Te Tai Hauāuru +4.1%, Mana −3.8%. All six were 100%
  counted in the archived preliminary pages, so this isn't missing results.
  Their party mix reflects where corrections happened, so the projection
  shares revisions like the preliminary count (multiplier 1).
- **Electorate revision rates barely persist** (checked 20 November 2026):
  2017 vs 2023 notional revision rates on 2026 boundaries correlate at 0.22
  (rank 0.25). 2023's largest (Māngere +11.4%, Hutt South +7.3%,
  Coromandel +4.6% on 2026 boundaries) were about 0% in 2017. **Except Māori
  electorates**, which run consistently higher: 2017 +1.47% vs +0.11% for
  general electorates, 2023 +2.24% vs +0.49%; six of seven above +0.8% in
  both (Te Tai Tonga +4.0%, +4.3%). Possibly Māori-roll votes cast away from
  the home electorate reaching it only in the official count; not verified.
- **Decided with the user (20 November 2026): electorate revisions use one
  uniform national ratio** (2026 prelim × the base's national revisions
  ratio), not each electorate's own (mostly noise, and not possible for 2020,
  which has no electorate prelims) nor separate Māori/general ratios (not
  worth the complexity). **The site should explain this** (phase 3).
- **Decided with the user (20 November 2026): multipliers are measured against
  final-count ordinary votes**, not the preliminary count, in both the national
  and electorate projections, so that revisions don't leak into them. With
  uniform revisions, 2026's projected ordinaries are shared like its prelim, so
  multiplying prelim shares is exact.
- Candidate CSVs: same layout, heading "Candidate Vote Details", no
  party-only rows. **Names are legal names**, which differ from the official
  feed's in about a quarter of cases ("KAYE, Nicola Laura" for "KAYE, Nikki").
  Candidates are matched by total votes instead: in every electorate of all
  three years, the totals are unique and equal `candidate_votes.csv`'s as a
  set of numbers, except 2023 Port Waikato (all 0, no electorate vote). The
  surnames must then match, unless the pair is in
  `candidate_name_exceptions.toml` (45 pairs, each checked by eye; decided
  with the user to keep a committed list rather than fuzzy matching). 2023
  Port Waikato's heading reads "Port Waikato 39\n(Poll Cancelled)".

### Quirks in the 2026 preliminary data (8 November 2026 snapshot)

- In every electorate, exactly one of (party valid + party informals) and
  (candidate valid + candidate informals) equals `total_votes_cast`, and the
  other is short by up to 401 votes (4,279 in total). This is probably ballots
  with one half left blank. So `total_votes_cast` = the larger of the two.
- The electorates' `total_votes_cast` values sum to 2,433,679, but
  `election.xml` says 2,432,403 (a difference of 1,276). Not explained.
- Party votes summed over electorates match `election.xml`'s party totals
  exactly.

### Electorates

- 2023: 72 electorates. 2026: 71 electorates, some renamed or new (e.g.
  Glendene is electorate 11 in 2026). `scripts/concordance.py` matches 2017's,
  2020's and 2023's to 2026's, by population.

### No Māori electorates: 2026 preliminary (checked 26 November 2026)

`maori_to_general.py` (inputs from `download_maori_places.py`: 2,755 voting-place
files for electorates 65–71, which are the Māori electorates; 1–64 are general).
Every place that took Māori-electorate votes has a general electorate as its
home (`vp_e_no`), so the votes follow places with no geography. Rules, set by the
user: Te Pāti Māori, Te Tai Tokerau Party and Tākuta Ferris (the independent in Te Tai Tonga; his 4,716 votes added at the user's request, 26 November 2026) → Labour, and all three are one group in the sensitivity table and break-even (user's request, 26 November 2026; flips unchanged); other independents dropped; the
same party's candidate where there is one; otherwise the bloc's major party
(Green → Labour, NZ First and ACT → National). **Nobody was redirected to
National by the bloc rule** (no right-bloc Māori candidates besides National's
own 1,104 votes). Discarded, no candidate there and no bloc: Legalise Cannabis
1,276, NZ Loyal 421, Your PIC Party 236, Opportunity 225 (2,158 votes, none
could decide a flip). Other independents: 705.

Result (preliminary count only; specials not involved): 7 of 64 general
electorates flip National → Labour: East Cape, Hamilton East, Hamilton West,
Rotorua, Takanini (new margin 571), Wairarapa, Whangārei. Closest that don't
flip: Kapiti (National by 84), Northland (101). Electorates won 42 National /
19 Labour + 2 Māori roll... see `results/maori-to-general/`. House with no Māori
seats: 120 seats, National 36 and Labour 36 (as counted: 131 seats, Te Pāti Māori
5 electorates, 4 over its share of 1, and National's 42 electorates, 7 over its share of 35).

The site is `sites/maori-to-general/` (served at `/elections/maori-to-general/`; see its
README), built from `export_maori_site_data.py`. It's a copy of the projection
site's design and some components, not a second route tree in `sites/2026-projection/`. The DRAFT flag
(`src/lib/config.js`) is off. Added at the user's request (26
November 2026): a break-even for each electorate (the share of Te Pāti Māori
voters who'd have to vote Labour for Labour to win; the rest count for no
one), and a sensitivity table (0–100% of them voting Labour: 4 flips at 0%, 6
at 25%, 7 from 50%). The voting-place and Labour assumptions are in the body
of the page, not the limitations. Dropped votes (independents, parties with no
bloc) can't change any result even if they all went to a runner-up (checked:
the smallest margin after dropped votes is 51, Northland, then Nelson 62 after Ferris's votes went to Labour; no flips changed).

**Updated to the final count (31 December 2026).** The section above describes the preliminary
version; the scripts and site now use the final count (`ELECTION=2026-prelim` still runs the old one,
with the same results). The final voting-place files leave out special votes: 38,499 of the 227,150
Māori-electorate candidate votes (17%) are only in the electorate totals, and the CSVs (going by 2023)
don't say which general electorate they belong in either. So each party's specials in a Māori electorate
are spread in proportion to its votes at voting places (`add_specials()`; the user chose to keep this
simple, with no overseas/domestic split). Split vote statistics aren't used. Result: 8 of 64 flip
National → Labour: East Cape, Hamilton West, Kapiti (new margin 713), Nelson (205), Northland (818),
Rotorua, Takanini, Whangārei. Without the Māori-roll specials only Northland changes (National by 789).
House with no Māori seats: 120 seats, Labour 36, National 34, Te Pāti Māori 1 (as counted: 130 seats).
Dropped votes still can't change a result (smallest margin after them: Nelson, 141). TPM+ sensitivity:
5 flips at 0%, then Kapiti from 50.5%, Nelson from 74.5%, Northland from 87.0%. The final feed was corrected on
8 December 2026 (Hamilton East and Wairarapa, a few votes each, no change of winner), after our 27 November download;
`data-archive/2026.tar.xz` has the corrected version, and the Māori electorates' voting-place files (downloaded
27 November; a sample of 35 had the same votes on 31 December).

Threshold waiver (26 November 2026, at the user's request). The 1986 Royal
Commission on the Electoral System (*Towards a Better Democracy*) proposed a 4%
threshold, abolishing the Māori electorates (no Māori roll, seats or option) and
suggested waiving the threshold for parties primarily representing Māori
interests. Confirmed by the user from the report itself (paragraphs 3.74–3.75):
"We have suggested the 4% threshold be waived for parties primarily
representing Maori interests". (elections.nz's copy is behind a bot wall
(Incapsula), so scripts can't read it.) Parliament kept the seats and set 5%, so
the waiver wasn't adopted. The page says "suggested", not "recommended".

Method caveat, with a footnote on the page: paragraph 3.75 assumes a *modified*
Sainte-Laguë method, under which a Māori party is "sure to win 1 list seat" with
about 25,000 of 2,000,000 votes (1.25%), 2 with about 37,500, 3 with about
42,000 and 4 with about 58,800. That implies a first divisor of about 3 (the user's
reading), not the plain 1,3,5 New Zealand uses. We use the current method, so
Te Pāti Māori's 13,845 party votes (0.57%) earn 1 list seat; under the
Commission's own method it would not have been sure of one. We chose not to
model the Commission's method (too much to explain on the page).

The site applies the waiver in the no-Māori-electorates scenario only, as a
parameter: `seats.allocate(waived=...)` lets Te Pāti Māori and Te Tai Tokerau
Party qualify, so Te Pāti Māori has 1 list seat and National has 35, not 36.
Without it: Te Pāti Māori 0, National 36 (printed by `maori_to_general.py`). The
waiver doesn't touch the electorate results. Those are the preliminary count's figures. On the final count,
Te Pāti Māori has 18,310 party votes (0.63%), still 1 list seat with the waiver, and National has 34 with it
and 35 without.

Boundaries without Māori electorates (26 November 2026): the estimate behind the
site's limitation ("Boundaries stay as they were"; the page says about 60% for
East Cape and about four more North Island electorates). Rules, from the
Electoral Act 1993 s 35 as described by Stats NZ and the Electoral Commission:
the South Island has 16 general electorates by law; the South Island quota is its
general electoral population ÷ 16; North Island general electorates are its
general electoral population ÷ that quota; Māori electorates are the Māori
electoral population ÷ that quota. Inputs: the 2023 Census electoral population
by meshblock (2025 layers), split by island using the regional council layer, with
the Māori counts scaled by 1.084 (520,005 published ÷ 479,916 known) to cover the
suppressed meshblocks: South Island 1,119,414 general + 58,420 Māori; North
Island 3,355,917 general + 461,585 Māori. Check: today's rules give a South Island
quota of 69,963 (published 70,037), 47.97 North Island general electorates (48)
and 7.43 Māori electorates (7). With no Māori electorates (everyone in the general
population): South Island quota (1,119,414 + 58,420) ÷ 16 = 73,615 (+5%); North
Island (3,355,917 + 461,585) ÷ 73,615 = 51.9, so about 52 general electorates
(+4, none in the South Island); about 68 electorates in all, not 71.

Where the Māori roll is large, by the census measure (Māori electoral population
inside each 2025 general electorate as a share of its general electoral
population, summed from meshblock points): East Cape 57% on known counts, 62%
scaled (about 70,100 general, 39,900 to 43,300 Māori); Northland 43%; Rotorua 40%;
Whangārei 26%; Tukituki and Hamilton West 23%; Napier and Whanganui 22%; Manurewa
and Taupō 21%; median 9%, minimum 2%. By votes (Māori-roll votes at voting
places as a share of votes counted there): East Cape 32.6% (16,142 added to
33,382, so +48%), Northland 23.6%, Rotorua 23.5%, Manurewa 18.0%, Hamilton West
17.9%, Whangārei 15.1%; median 5.5%, minimum 1.6% (Waitaki). (These are from the preliminary count.) Five of the seven
flipping electorates are in the top nine by votes. Votes understate the roll
because Māori-roll turnout is lower. The per-electorate census table wasn't
saved (the script was a one-off in a job scratch directory).

## Code status

The root README lists the scripts, and each script's docstring has its method. These are notes from when each
was written, mostly for the projections in November 2026. Where an entry describes separate overseas, domestic and
revisions pools, that's the version in `scripts/2026-projection-complicated/`; `scripts/2026-projection/` still has
the single multiplier. The later scripts (`margins.py`, `maori_to_general.py`, `fixes.py`, `threshold.py`) aren't
listed here.

- `download.py`: downloads the top-level and `eNN/eNN.xml` files for one
  feed into `<outdir>/raw/` and writes `candidate_votes.csv`,
  `party_votes.csv`, `electorate_stats.csv` and `national_stats.csv`. Pick a
  feed with `--election` (`2026`, `2026-prelim` (default, but since taken down), `2023`, `2020`, `2017`) or
  `--base URL`; the output defaults to `data/elections/<election>`. It doesn't fetch
  voting-place files. Checked 10 November 2026: it runs for 2017, 2020 and 2023,
  and party votes summed over electorates match `election.xml` for each.
- `scrape_wayback_prelim.py`: scrapes the 2023 or 2017 preliminary count
  (`--election`, default 2023) from the Wayback Machine into
  `data/elections/<election>-prelim/`, writing `candidate_votes.csv` and
  `party_votes.csv` with the same columns and names as `download.py --election
  <election>`, and an `electorate_stats.csv` with different columns (the capture's
  timestamp, results counted, and both totals; `total_votes_cast` is the
  larger of the two). It reports any electorate whose sums don't match its
  totals, any partial count, and any candidate or party missing from the
  official feed. It doesn't scrape the national totals on `index.html`.
  Checked 10 November 2026: it runs for 2023 and 2017 with no problems
  reported except 2023's missing Port Waikato page.
- `download_specials.py` (20 November 2026): downloads the party and
  candidate per-voting-place CSVs for 2017, 2020 and 2023 from the Wayback
  Machine into `data/elections/<year>/raw/csv/`, and writes
  `data/elections/<year>/party_votes_by_category.csv` and
  `candidate_votes_by_category.csv` (ordinary, overseas, domestic). Stops on
  any reconciliation error. `--check-xml` compares 2017's and 2020's specials
  with the XML 4xx files.
- `project_specials.py` (10 November 2026; split into overseas, domestic and
  revisions pools 20 November 2026): national projection of the 2026
  final party vote from 2023's preliminary-to-final changes; method in its
  docstring. Writes `results/2026-projection/national.csv`. Reads the 2023
  preliminary totals straight from the saved overview page. Parties new in 2026
  get a multiplier of 1.
  - `--base 2017|2020` (14 November 2026) uses that election's specials
    instead (`BASES` holds each year's estimate and sources), writing
    `national-base<year>.csv`; 2023 is still the default and its output is
    unchanged (checked by diff). 2017's preliminary count is the sum of the
    scraped electorates (`data/elections/2017-prelim/party_votes.csv`), which equals
    its overview page. Adjustments: 2017 1.0990, 2020 1.0471 (2023: 1.0525).
    With electorates held at the preliminary winners, both give 132 seats
    (Green +1, Opportunity +1, NZ First −1) and National + ACT + NZ First
    66 of 132, one short of a majority; 2023 gives 131 either way.
- `seats.py` (10 November 2026): MMP seat allocation (5% or one electorate;
  Sainte-Laguë over 120 less independents' electorates; overhang enlarges the
  House; raises an error on a tie for the last seat). It can also waive the threshold for some parties, change it,
  or turn off coattailing. `python3 scripts/seats.py` checks it against
  `election.xml`: matches 2017 (120), 2020 (120), 2023 (122, Te Pāti Māori overhang 2),
  2026 preliminary (131, overhang 11) and 2026 (130, overhang 10) (checked 31 December 2026). 2023's `total_electorates_final` is 72
  but `candidate_seats` sum to 71: Port Waikato's by-election came after
  allocation, so don't read the gap as an independent. `project_specials.py`
  allocates seats for both the preliminary and projected party votes, with
  electorates held at the preliminary winners.
- `concordance.py` (10 November 2026, needs the venv): 2023 → 2026 electorate
  concordance from 2023 Census electoral population by 2025 meshblock. Writes
  `results/concordance/electorates_2023_2026.csv` (127 overlaps). Checks: 21
  of the 2026 electorates are identical to a 2023 one; Wigram gets 11,373 from
  Selwyn (Representation Commission report: 11,366); Port Waikato is unchanged
  and no other 2026 electorate took any of it. 22 meshblocks (1,140 people,
  mostly Hamilton East/West) straddle a 2025 general boundary and 1 a 2025
  Māori boundary; they go wholly to the electorate holding their representative
  point. General-roll meshblock sums differ from the published 2025 totals by
  56 people (median absolute) to 593 (Waikato, +0.8%), mostly upwards in
  rural seats; not explained, too small to matter.
  - `--base 2020` (20 November 2026): same layers as 2023 (2020 and 2023 used
    the same boundaries); the output equals the 2023 file apart from the
    column names.
  - `--base 2017` (14 November 2026): 2017 (2014 boundaries) → 2026, writing
    `electorates_2017_2026.csv` (154 overlaps); columns are named by base year
    (`elec_id_2017`, `share_of_2017`). Weights are still the 2023 Census, six
    years after 2017 (stated as a limitation on the site). The 2023 output is
    byte-identical.
- `project_electorates.py` (10 November 2026): per-electorate projection of
  both party and candidate votes; method in its docstring. Writes
  `electorates_party.csv`, `electorates_candidate.csv` and
  `electorates_summary.csv` in `results/2026-projection/`. Confirmed by the
  user (14 November 2026): a candidate whose party had no base-year candidate
  in the area uses that party's party-vote multiplier in the same electorate
  (not 1); Te Tai Tokerau Party (Mariameno Kapa-Kingi, the 2023 Te Pāti
  Māori winner there) and Tākuta Ferris (independent in Te Tai Tonga, the 2023
  Te Pāti Māori winner) get a multiplier of 1. Neither affects a projected
  winner (both are fourth).
  - `--base 2017` (14 November 2026) writes `electorates_*-base2017.csv`;
    nothing is omitted (2017 had no by-election gap). The 2023 output is
    byte-identical. 2017 flips Hamilton East and Wairarapa (National →
    Labour) as well as Wellington Bays (Labour → Green): 130 seats, National
    40, National + ACT + NZ First 64 (majority 66). Negative 2017 specials
    (final below preliminary) were accepted by the user (see "Reviewed by the user").
    2017's small-party multipliers are noisy (e.g. East Cape ACT candidate,
    party-vote multiplier 0.174), since ACT had 0.5% in 2017.
  - **Pools (20 November 2026):** overseas, domestic and revisions per
    electorate, multipliers against notional ordinaries, revisions at the
    national ratio; method in its docstring. No base-year electorate prelims
    needed, so **`--base 2020` works** (`electorates_*-base2020.csv`, needs
    `concordance.py --base 2020`). Flips: 2023 base Wellington Bays; 2017 and
    2020 bases Hamilton East, Wairarapa and Wellington Bays. No winner changes
    from phase 1 (single pool); largest margin changes Māngere −702 (2023 base,
    its +11.8% revision no longer inflates its volume) and Epsom −917 (2017).
- `export_site_data.py` (13 November 2026): writes the site's JSON
  (`sites/2026-projection/src/lib/data/2023/`) from `project_specials.compute()` and
  `project_electorates.compute()` (both scripts were refactored to expose their
  intermediates; their CSV and console output are unchanged, checked by diff).
  Adds each electorate's break-even multiplier for the projected runner-up
  (closed form, checked by substituting back), margin bridges, Sainte-Laguë
  ladders (`seats.quotient_ladder()`), entitlements and source links. It asserts
  agreement with the CSVs. The results site's HTML page links (2026 preliminary
  and 2023 official `electorate-details-NN.html`) are by analogy with the 2023
  preliminary pages and haven't been fetched (blocked to scripts); the XML links
  are the files `download.py` reads.
  - `--base` (14 November 2026) writes `sites/2026-projection/src/lib/data/<base>/`. Only bases
    in `ELECTORATE_BASES` (2017, 2023) get `electorates.json`, with
    per-base regression guards in `EXPECTED` (House size, flips); for the others,
    `national.json` has `has_electorates: false` and both counts' seats hold
    electorates at the preliminary winners. Source keys are now
    `release_base`, `prelim_base` and `final_base`. The 2017 and 2020 Wayback
    overview links were checked (200, exact captures). Some output used to
    depend on Python's string-hash seed (tied rows in `base_rows`, `by_key`
    order, `seats` order); it's now sorted, and identical across
    `PYTHONHASHSEED`s.
- `export_boundaries.py` (13 November 2026, needs the venv and the site's
  npm packages): 2025 electorate boundaries for the sites' maps
  (`sites/common/data/electorates-2025.topo.json`), or, since December 2026, 2020's or 2014's
  with `--boundaries`, simplified by mapshaper
  with shared borders kept. Datafinder has no clipped electorate layer (the
  user looked, 13 November 2026), so electorates are intersected with a clipped
  land layer (any `data/statsnz/*clipped*` folder, e.g. Regional Council 2025
  Clipped, downloaded 13 November 2026 into
  `data/statsnz/regional-council-2025-clipped/`); `--no-clip` skips that for
  testing. Intersection leaves line/point slivers, which are dropped (otherwise
  mapshaper splits them into extra layers). Simplified at 250 m with islands
  under 4 km² dropped: 163 KB. The Chatham Islands are dropped from the map. An equal-area hex map was tried first and dropped at the user's
  request (in git history: `export_hexmap.py`); population-weighted meshblock
  centres were needed there because Wellington Bays' largest polygon part is
  the Chathams (polygons include sea).
- `sites/2026-projection/` (13 November 2026): SvelteKit 3 static site; see `sites/2026-projection/README.md`.
  `sites/2026-projection/src/lib/config.js` has a `DRAFT` flag: while true, every page shows a
  DRAFT banner and `noindex`. Candidate names come from the CSVs' candidate
  column, not from "NAME (Party)" labels: names ("MANNING, Romana (Marnz)",
  "SNG, Chee Khiang (CK)") and a 2023 party name ("The Opportunities Party
  (TOP)") contain parentheses.
  Party colours were checked with the dataviz palette validator in House order;
  ACT is pink and NZ First charcoal (light grey in dark mode), as the user
  asked; NZ First's neutral fails the chroma floor by design (always labelled).
  - Base years (14 November 2026; separate routes, decided with the user):
    2023 stays at the root (`/`, `/party-vote/`, ...), other bases are under
    their year (`/2020/`, `/2017/party-vote/`), from one set of pages under an
    optional `[[base=base]]` segment (matcher in `src/params.js`, the SvelteKit
    3 location; base list in `src/lib/bases.js`). `link()` keeps the current
    page's base. The nav has a base switcher; bases without electorate
    projections hide the Electorates link, the map and the electorate pages,
    and say why (`NO_ELECTORATES_REASON`). Decided with the user: 2020 gets no
    electorate projection (the Wayback Machine has no 2020 preliminary results
    by electorate); 2017 has one. When an overhang party's Sainte-Laguë share
    or electorates change (2020: National 35 → 34 with 42 electorates both
    times; 2017: 35 → 34 and electorates 42 → 40), the landing page and the
    party-vote page's overhang paragraph explain it (`lib/seats.js`), as the
    user asked. Party-vote step 4 is only about the 120 Sainte-Laguë seats
    (its "Bold rows" list is entitlement changes, not seat changes); net seat
    changes and electorate effects are in the overhang paragraph (the user's
    call). The horseshoe's "gained/lost with specials" rings are now per
    party (the user's call): a party with n more seats in this view gets n
    seats ringed, electorate seats first if it gained electorates, nearest the
    top centre. So it works when the House size changes (2017, 2020), and on
    2023 the Green ring moved from a list seat to an electorate seat
    (Wellington Bays).
- `party_names.toml` + `parties.py`: links parties across elections.
  One table per stable `party_id`, giving the name(s) it appears under in each
  election's data (TOML rather than CSV for readability, decided with the user
  on 10 November 2026; `tomllib` is in the standard library), and `part_of`
  for component parties of an umbrella party (2023: Vision New
  Zealand, NZ Outdoors & Freedom and Rock the Vote NZ were part of Freedoms NZ).
  Every name must be listed, so a new election fails loudly until its parties
  are added. Covers 2017, 2020, 2023 and 2026, and, since 31 December 2026, the national
  results of 2008, 2011 and 2014, for the threshold site. Decided
  with the user: NZ Loyal (re-registered) is the same party in 2023 and 2026;
  2026 Vision New Zealand and NZ Outdoors & Freedom compare against Freedoms NZ
  in 2023. My own calls, not yet reviewed: Māori Party (2017) = Te Pāti Māori;
  Conservative (2017) = New Conservatives = Conservative Party NZ; NZ Outdoors
  Party (2017) = NZ Outdoors & Freedom Party; the 2026 Alliance Party isn't
  linked to anything, since the Alliance didn't stand in 2017 or 2023. Also
  mine, looked right to the user and checked by web search (14 November 2026):
  2020's New Conservative = Conservative (renamed 2018, New Conservatives
  2023, Conservative Party NZ 2026); Māori Party (2020) = Te Pāti Māori
  (officially renamed July 2023); NZ Outdoors Party (2020) = NZ Outdoors &
  Freedom (renamed April 2022); Vision New Zealand (2020, standing alone) =
  2026 Vision NZ; Social Credit (2020) = Democrats for Social Credit (2017;
  short name changed October 2019). Advance
  NZ, ONE, TEA, Sustainable NZ and HeartlandNZ are new entries with no
  counterparts. The 2023 adjustment comes out
  at 1.0525 (596,770 valid party votes from specials vs the 567,000 estimate),
  so it scales the 2026 estimate *up*, to about 420,333.
- The original CSV-based code (1999 onwards: `download.py`, `electorate.py`,
  `analyse.py`, `config.py`) is in
  [czlee/elections-2020](https://github.com/czlee/elections-2020) (locally
  `~/elections-2020`). It can't currently be run because the CSVs are blocked.
  It's kept there in case the CSVs become reachable again, since the CSVs are
  the only source for pre-2017 elections. (The Wayback Machine has some of them, including
  2017, 2020 and 2023's special votes by category; see `download_specials.py`.)
- Moved to this repo on 10 November 2026. The `results/` data (2023, 2023-prelim,
  2026-prelim) was copied over too; it's gitignored.

## Reviewed by the user

Nothing is waiting for review (31 December 2026).

Settled since 14 November 2026: the limitation's specials sentence ("Estimated special votes were
about 30% lower than in 2023 (399,365 against 567,000)"; 2020: 17% lower; 2017: 4% higher), which replaced
"which reportedly cut specials", at the user's request, to avoid implying cause, and compares the Electoral
Commission's election-night estimates (2026 vs the base year); and the divider between the nav links and
"Using specials from".

Reviewed and accepted by the user (14 November 2026): the 2017 and 2020
results (2017: Hamilton East, Wairarapa and Wellington Bays flip, House 130,
National + ACT + NZ First 64 of 130; 2020: 66 of 132); the 2017 negative
specials (27 party rows across 7 parties, the largest the Māori Party in
Kaikōura, 195 → 92, and 2 independents, Adrian Graamans and Vin Tomar; only
NZ Outdoors and the Māori Party carry into 2026 rows, and no projected count
is negative); noisy 2017 small-party multipliers (e.g. East Cape ACT
candidate 0.174); 2017 population weights from the 2023 Census; the
Sainte-Laguë/overhang explanations; the "2026 <name>" wording; the base
switcher; and the per-party horseshoe rings (not quite what the user had in
mind, but fine as it's consistent across bases).

## Plans

### To do: the 2026 split vote statistics (due 29 January 2027)

The overhang fixes site estimates 2026's split votes from 2023's. Once the official ones are out, download them by
hand and rerun `fixes.py 2026`: see [its README](sites/overhang-fixes/README.md#data).

Everything below is done, and kept for the reasoning and decisions.

### Margins: seat thresholds and closest electorates (script and site built 27 November 2026)

- **What it is.** `scripts/margins/margins.py <election>` reads `data/elections/<election>/` (party and candidate
  votes) and writes `results/margins/<election>/`: `index.html`, `margins.json`, `parties.csv`, `electorates.csv`.
  Method and conventions are in its docstring. In short: for each party, change only its party vote and search
  (on the real `seats.py` allocation) for the fewest votes at which its **Sainte-Laguë entitlement** (not its seats:
  overhang is ignored, per the user) certainly changes by one. An asterisk marks changes that only move a party's
  overhang. A party with no electorate near 5% (within `--near`, default 1 point) gets a threshold scenario;
  there's no such section when no party is that close, which is most elections.
- **Purpose.** On **27 November 2026 at 2pm** the Electoral Commission releases the final results; the user wants
  the margins out quickly. **Requirement: nothing to design or decide live.** The day is
  `download.py --election 2026` (or `--base <URL>`), `seats.py`, `margins.py 2026` (and, once the site exists,
  its build). The 2026 final feed URL in `download.py` was a guess from the pattern
  (`electionresults_2026/xml/`, a 404 on the morning of 27 November); **it was right**: it returned 200 at 2pm
  (`election.xml` `updated="2026-11-27T00:00:00"`, 2,905,153 votes cast, against 2,432,403 in the preliminary count).
- **Tested on** 2017, 2020, 2023, 2026-prelim and the 2017 and 2023 prelims. Seat counts and House sizes match the
  official results (122 in 2023, 120 in 2017 and 2020), and each threshold is confirmed against `seats.allocate`
  (seats unchanged one vote short, changed at it).
- **`margins.json` is the data contract for a site.** Every scenario (a party's `gain`, `lose` or `threshold`)
  has the votes it takes, `overhang_only`, and the whole resulting House (`house.parties[]` with entitlement,
  electorates, seats, list seats, and the House size). A roll-over can show a cell's House without knowing the
  electoral rules. Also in it: per-party last-in and next-out quotients with divisors, the ranking around the
  cutoff (`ladder`), and every electorate's margin.
- **Site built 27 November 2026: `sites/margins/`** (served at `/elections/margins/`). Its data is the
  `margins.json` files, committed as `sites/margins/src/lib/data/<election>.json`. **The live step was (done 27
  November 2026, from 2pm):** `margins.py 2026`, copy `results/margins/2026/margins.json` to
  `sites/margins/src/lib/data/2026.json`, make the root page the 2026 page (as on the other sites, the latest is at `/`, with
  no `/2026/`; `DEFAULT_ID` in `lib/elections.js`; the other elections stay at `/<id>/`) and so the home social
  card the 2026 card (`cardData()` in `lib/server/og.js`). The home URL's cached preview needs a
  rescrape (Facebook Sharing Debugger, LinkedIn Post Inspector). `margins.py` now also writes each party's `id`
  (party_id), which the site uses for colours (and, since 3 December 2026, to look up display names). The layout is the first
  pass (green-tinted background; the party-vote table beside a horseshoe that previews each scenario), and the
  closest-electorates and quotient sections are static. The description below is the original plan.
- **Site plan (original; Sonnet is enough).** A SvelteKit site like the others (copy
  `sites/2026-projection`'s scaffolding and deployment). Wanted: rolling over a gain/loss/threshold cell shows the
  hypothetical House composition; gain and loss probably as separate tables (the static HTML puts them side by
  side); the quotient ladder and closest electorates as in the HTML. It should be **built and tested on the
  earlier elections well before 2pm** so that the live step is running scripts.
- **The script's own HTML page** is deliberately plain; the site superseded it.
- **Don't regenerate with `-n 0`** to tidy terminal output: it also writes the HTML with no electorates.

### Phase 3: site for the pooled projection (built on `special-pools` on 20 November 2026; published as the EXPERIMENTAL "complicated" site on 26 November 2026)

- **Decided by the user (26 November 2026):** the single-multiplier site (`sites/2026-projection`) is the
  main, carefully checked projection, and this one is published alongside it as
  `sites/2026-projection-complicated`, at `/elections/2026-projection-complicated/`, with an
  EXPERIMENTAL banner, noindex, and a link to the main site. On 20 November the user had decided not to
  publish it for now. The split changes no party vote seats under any base; 2017 and 2023 results are
  identical to the main site; the 2020 base gains electorate projections (Hamilton East, Wairarapa and
  Wellington Bays flip; National 42 → 40, House 132 → 130).
- **Code and branches:** the original scripts stay as they were, in `scripts/2026-projection/`; the split
  versions are in `scripts/2026-projection-complicated/` (see Layout, above). The `special-pools`,
  `site-v1` and `site-pooled` branches were merged or dropped. The plan to freeze the old site at `/v1/`
  was dropped, because the original site is the main one.
- Exported JSON changed in phase 2; the site now reads it (phase 3). Base-year electorate fields
  are now final-count ordinaries (`ordinary`, `ordinary_share`), not
  preliminary counts (`prelim`); rows and base rows have per-pool
  multipliers (`pools`); per-kind `ratio`/`scale` became `pools`; the 2020
  base has `electorates.json`; and `breakeven` is now `factor` (the scale on
  the runner-up's overseas and domestic multipliers to tie), `needed_specials`
  and `had_specials`, for wording like "would have needed to do 6% better in
  the special votes" (user's suggestion). `electorates.json` grew from
  1.2 MB to 1.7 MB.
- Show two multipliers per party, three volume pieces (overseas, domestic,
  revisions), and explain why revisions use one national ratio (see above).

### Per-electorate projection (discussed 10 November 2026; built the same day as `project_electorates.py`)

- Same method as `project_specials.py`, applied per electorate to both party
  and candidate votes (candidates matched by party, since candidates differ).
  The national 2026 estimate is spread across electorates using 2023's
  preliminary-to-final growth per electorate.
- Needs a 2023 → 2026 electorate concordance (now `concordance.py`): the 2025 boundary review changed
  49 general and 3 Māori electorates; 11 names were dropped and 10 added.
  It uses population-weighted meshblock overlaps (Stats NZ datafinder)
  rather than a hand-written name mapping.
- **Decided with the user: omit Port Waikato.** A 2026 electorate that
  took part of 2023 Port Waikato uses its other sources, with their weights
  rescaled; flag any where Port Waikato's share is large.
- Weights: 2023 Census electoral population by meshblock, not the
  250 m population grid (see the reply to the user, 10 November 2026: meshblocks
  line up exactly with electorate boundaries, and the 2023 Census is the
  same year as the election and is what the Representation Commission used).
- **Decided with the user: no adjustments for social or legal change.**
  Just record these as limitations:
  - 2026 specials are reportedly down about 30% because of enrolment
    changes. The 2023 mix of special voters may not carry over. Corrected
    14 November 2026 (checked by web search after the user queried 2017):
    the Electoral Amendment Act 2025 closed enrolment for 2026 **13 days
    before election day**, so late enrolment didn't happen at all (rather
    than no longer counting as special votes). Election-day enrolment was
    allowed only in 2020 and 2023; in 2017 enrolment closed the day before
    election day (22 September 2017), though people could still enrol at
    advance voting places and vote by special vote. The site's limitation
    gives each base year's rule (`ENROLMENT_UNTIL` in `sites/2026-projection/src/lib/bases.js`).
  - Population weights stand in for enrolled electors (and, for Māori
    electorates, for the Māori roll).
  - **Changes in which parties stand candidates.** The normalisation step
    shares out the special votes of a 2023 candidate's party that has no
    candidate in 2026 in proportion to everyone else. In reality those voters
    probably lean towards a particular party (e.g. Te Pāti Māori voters
    towards Labour). Example: Hamilton East 2023 had Te Pāti Māori
    (multiplier 2.09) and ACT (1.09) candidates but 2026 doesn't, so
    National's slightly higher 2023 multiplier (0.952 vs Labour's 0.919)
    widens its projected lead (456 → 616, 1.5% → 1.7%).
  - **Why specials can widen a National lead** (for reading the outputs, not a
    flaw): in 2023 the electorate-vote special votes leaned towards
    minor-party candidates (Green, Te Pāti Māori, Opportunity, ACT), so the
    Labour candidate's multiplier was often below 1, like National's. A
    leader's lead grows among special votes whenever (preliminary share ×
    multiplier) is higher than the runner-up's, so in a close race the
    runner-up needs a clearly higher multiplier to gain. Wairarapa: both 0.884
    in 2023, so the margin grows in votes (139 → 150) but shrinks slightly as
    a share (0.34% → 0.33%).
