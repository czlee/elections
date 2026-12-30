"""What an election would have looked like under various fixes for overhang.

Input is data/elections/<election>/ from download.py (party_votes.csv and
candidate_votes.csv), e.g. `fixes.py 2026`. Writes:

  sites/overhang-fixes/src/lib/data/<election>.json   everything, for the site
  sites/overhang-fixes/tests/fixtures/<election>.json cases for checking the
      site's JavaScript (src/lib/seats.js) against this script: every House
      size on the slider, and random single-vote electorate choices
  results/overhang-fixes/<election>/summary.csv  one row per fix
  results/overhang-fixes/<election>/flips.csv    electorates that change hands
      under single-vote MMP
  results/overhang-fixes/<election>/transfer.csv the Overhang Transfer's split
      ballots in each electorate an overhanging party won

and prints a summary.

Seats come from seats.py (Sainte-Laguë; a party qualifies with 5% of the party
vote or one electorate; it keeps the electorates it wins). "Entitlement" is a
party's Sainte-Laguë share of the House before overhang. A party is in
overhang by however many electorates it won beyond its entitlement.

The fixes. Unless a fix says otherwise, everyone votes as they did and the
electorates are as they were.

  actual       The result, as a check: seats must match election.xml.
  enlarge      A bigger House (150 and 170 here; the site has a slider from 120
               to 200). The same electorates, so only list seats are added.
               Parties can still overhang.
  balancing    Ausgleichsmandate: the smallest House at which no party
               overhangs, i.e. its entitlement covers its electorates. Every
               party's entitlement only grows with the House (Sainte-Laguë is
               house-monotone), so that's the largest of each overhanging
               party's own smallest House, which is reported too.
  coverage     Zweitstimmendeckung: a party gets its entitlement (of 120) and no
               more. If it won more electorates, the ones its candidates won
               with the lowest share of the candidate vote go unrepresented.
               (Germany's rule.) A note says who would take each seat if the
               runners-up could: the next candidate down whose party has a list
               seat to give up for it. That changes no party's total.
  weighted     Overhanging parties keep all their MPs, but each MP's vote is
               weighted by entitlement / electorates won, so the House has 120
               votes. Gallagher is on votes.
  transfer     The Overhang Transfer (Ben Smith, https://bjsmith.github.io/equalcount/). Who qualifies
               is settled on the actual votes first. Then each overhanging party P is credited with party
               votes from ballots whose electorate vote went to one of P's winning candidates: first those
               whose party vote went to a party that didn't qualify, then the same fraction f of each
               qualifying party's, which those parties lose; just enough for P's Sainte-Laguë share of 120
               to cover its electorates. With several overhanging parties, each is solved in turn, holding
               the others fixed, until none changes. If all of P's ballots aren't enough, P keeps its
               electorates as overhang (as in the proposal's report; its 2026 model instead takes the seat
               from other parties' list seats). Split votes are the Electoral Commission's per-electorate
               tables where we have them (data/elections/<election>/raw/csv/split-votes-electorate-*.csv),
               else estimated from an earlier election's national rates, as the proposal's 2026 model does
               (ESTIMATE_FROM). Gallagher is on the actual party votes.
  single vote  One vote counts for both the electorate and the party. Which of
               the two votes a voter would have cast is the assumption, made per
               electorate: "party" uses the party vote, "candidate" the
               electorate vote (for the candidate's party; a candidate with no
               party list counts as "other"). In party mode the party with the
               most votes wins the electorate, assumed to have stood a candidate.
               Presets:
                 A  candidate everywhere
                 B  candidate in the Māori electorates, party elsewhere
                 C  candidate in electorates won by a candidate who isn't from a
                    major party (National, Labour), party elsewhere
                 D  party everywhere (party totals are exactly as they were)

Gallagher index: sqrt(sum of (vote% - seat%)^2 / 2) over every party with
party votes, each separately, plus one "other" group for candidates with no
party list (their votes only count in single-vote candidate mode). Bloc
Gallagher is the same over four groups: left, right, unaligned and other
(every party in no bloc, plus candidates with no party list). Blocs are set
per election, from pre-election announcements; an election needn't have an unaligned one.

An electorate whose election was cancelled (2023's Port Waikato, where a candidate died) has party votes but
no electorate result. As in the seats allocated after the general election, its party votes count and it elects
no one, under every fix; the seat filled later by a by-election isn't included. It always follows the party
vote under single vote, since there's no electorate vote to follow.
"""
import argparse
import csv
import datetime
import json
import math
import os
import random
import sys
import unicodedata
from collections import Counter

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
import seats
from parties import PartyNames

SITEDIR = "sites/overhang-fixes"
BASE = seats.TOTAL_SEATS
ENLARGE_PRESETS = [150, 170]
SLIDER = range(120, 201)
MAJOR = {"national", "labour"}
BALANCING_LIMIT = 10000  # give up looking for a House with no overhang beyond this
# Where an election has no official split-vote tables yet, the Overhang Transfer estimates its split votes
# from this election's national split-vote rates (as its 2026 model does).
ESTIMATE_FROM = {"2026": "2023"}

# Blocs by election, from the parties' public statements before it. A party is "unaligned" only if it mattered: a
# serious chance of getting in, or already in government. Otherwise it's in "other". Party ids are the sections of party_names.toml.
BLOCS = {
    "2026": {"left": ["labour", "green", "te-pati-maori"], "right": ["national", "act", "nz-first"],
             "unaligned": ["top"]},
    # Two blocs: Opportunity (then TOP) wasn't a serious contender, so it's in "other".
    "2023": {"left": ["labour", "green", "te-pati-maori"], "right": ["national", "act", "nz-first"]},
    # The Māori Party ruled out National. NZ First, then in government with Labour, said it could work with either.
    "2020": {"left": ["labour", "green", "te-pati-maori"], "right": ["national", "act"], "unaligned": ["nz-first"]},
    # The Māori Party supported National in the term before, but said it could work with either.
    "2017": {"left": ["labour", "green"], "right": ["national", "act"], "unaligned": ["nz-first", "te-pati-maori"]},
    # 2008 to 2014 are only for the threshold site. The Māori Party said it could work with either (in 2011, but not
    # with ACT). The Conservatives stay in "other". United Future preferred National each time, but is
    # unaligned in 2014, when it didn't clearly rule out Labour.
    # 2014: Internet Mana ruled out National (Labour had ruled out Internet Mana). NZ First refused to state a
    # preference. United Future had set terms for working with Labour.
    "2014": {"left": ["labour", "green", "internet-mana"], "right": ["national", "act"],
             "unaligned": ["nz-first", "te-pati-maori", "united-future"]},
    # Mana ruled out National. NZ First said it would work with neither. United Future's evidence is mixed: Dunne said on
    # 14 November that "we can work with either side" (NZ Herald live blog), but interest.co.nz reported on 31 October
    # and 24 November that he'd ruled out Labour (interest.co.nz/news/56462, 56868), and his 24 November release
    # pitched it as the best ally for people "wanting a John Key-led government".
    "2011": {"left": ["labour", "green", "mana"], "right": ["national", "act", "united-future"],
             "unaligned": ["nz-first", "te-pati-maori"]},
    # The Greens ruled out National (20 October) and United Future ruled out Labour (26 October). National
    # had ruled out NZ First, which was in government with Labour, but Peters said he'd work with anyone.
    "2008": {"left": ["labour", "green", "progressive"], "right": ["national", "act", "united-future"],
             "unaligned": ["nz-first", "te-pati-maori"]},
}
BLOC_ORDER = ["left", "right", "unaligned", "other"]

MAORI_ELECTORATES = {"hauraki-waikato", "ikaroa-rawhiti", "tamaki makaurau", "te tai hauauru", "te tai tokerau",
                     "te tai tonga", "waiariki"}
OTHER = "other"  # Gallagher group (and votes/seats key) for candidates with no party list


def plain(name):
    return "".join(c for c in unicodedata.normalize("NFD", name) if not unicodedata.combining(c)).lower()


def read_csv(election, name):
    with open(os.path.join("data", "elections", election, name), newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))


class Election:
    """An election's results, with parties as party ids (from party_names.toml). A candidate whose party
    has no list (an independent, or a party that stood only electorate candidates) has party None."""

    def __init__(self, election):
        self.election = election
        year = election[:4]
        names = PartyNames()
        self.names = names
        if year not in BLOCS:
            sys.exit("no blocs for {0}: add them to BLOCS in {1}".format(year, os.path.basename(__file__)))
        self.blocs = BLOCS[year]
        self.electorates = {}  # elec_id -> {"id", "name", "maori", "party": {pid: votes}, "candidates": [...]}
        for row in read_csv(election, "party_votes.csv"):
            e = self._electorate(row)
            pid = names.party_id(year, row["party"])
            e["party"][pid] = e["party"].get(pid, 0) + int(row["votes"])
        list_parties = {p for e in self.electorates.values() for p in e["party"]}
        for row in read_csv(election, "candidate_votes.csv"):
            e = self._electorate(row)
            pid = names.ids.get((year, row["party"]))
            if pid not in list_parties:
                pid = None
            e["candidates"].append({"name": row["candidate"], "party": pid, "party_name": row["party"],
                                    "votes": int(row["votes"])})
        for e in self.electorates.values():
            if not any(c["votes"] for c in e["candidates"]):
                e["candidates"] = []  # its election was cancelled
            e["candidates"].sort(key=lambda c: -c["votes"])
        self.list_parties = sorted(list_parties)
        maori = [e for e in self.electorates.values() if e["maori"]]
        if len(maori) != 7:
            raise ValueError("expected 7 Māori electorates, found {0}".format([e["name"] for e in maori]))
        national = {r["statistic"]: r["value"] for r in read_csv(election, "national_stats.csv")}
        self.updated = national.get("updated", "(unknown)")

    def _electorate(self, row):
        e_id = int(row["elec_id"])
        if e_id not in self.electorates:
            self.electorates[e_id] = {"id": e_id, "name": row["elec_name"],
                                      "maori": plain(row["elec_name"]) in MAORI_ELECTORATES,
                                      "party": {}, "candidates": []}
        return self.electorates[e_id]

    def contested(self):
        """The electorates that elected someone: all but any whose election was cancelled."""
        return [e for e in self.electorates.values() if e["candidates"]]

    def actual_winner(self, e):
        c = e["candidates"]
        if len(c) > 1 and c[0]["votes"] == c[1]["votes"]:
            raise ValueError("{0}: tie for first".format(e["name"]))
        return c[0]

    def bloc(self, pid):
        for b, parties in self.blocs.items():
            if pid in parties:
                return b
        return "other"


# --- seats -----------------------------------------------------------------------------------------------

def entitlements(votes, won, other, total_seats):
    """{party: Sainte-Laguë seats out of total_seats}, before overhang. Raises seats.TieError on a tie."""
    seats.allocate(votes, won, other, total_seats)  # for its tie check
    _, to_allocate, quotients = seats._quotients(votes, won, other, total_seats, seats.THRESHOLD)
    ent = Counter()
    for _, p, _ in quotients[:to_allocate]:
        ent[p] += 1
    return dict(ent)


def qualified(votes, won):
    total = sum(votes.values())
    return sorted(p for p in votes if votes[p] >= seats.THRESHOLD * total or won.get(p, 0) > 0)


def outcome(el, votes, won, other, total_seats=BASE, other_votes=0, mps=None, weights=None, ent=None):
    """The result as the site shows it. votes: {pid: party votes}; won: {pid: electorates}; other:
    electorates won by candidates with no party list; total_seats: the House before overhang. mps:
    {pid: (electorate, list)} if not the usual allocation (coverage). weights: {pid: weight} (weighted). ent:
    {pid: entitlement} if not from these votes (transfer: from the votes after the transfer; Gallagher is still
    on these votes)."""
    if ent is None:
        ent = entitlements(votes, won, other, total_seats)
    if mps is None:
        alloc = seats.allocate(votes, won, other, total_seats)
        mps = {p: (e, l) for p, (e, l, _) in alloc.items()}
    party_seats = {}
    for p, (e, l) in sorted(mps.items()):
        if e + l:
            s = {"electorate": e, "list": l, "total": e + l}
            if weights and p in weights:
                s["weight"] = weights[p]
            party_seats[p] = s
    house = sum(s["total"] for s in party_seats.values()) + other
    overhang = {p: won[p] - ent.get(p, 0) for p in won if won[p] > ent.get(p, 0) and p in mps
                and mps[p][0] == won[p]}
    # Seats as Gallagher sees them: votes in the House if weighted, else MPs.
    effective = {p: s["total"] * s.get("weight", 1) for p, s in party_seats.items()}
    if other:
        effective[OTHER] = other
    all_votes = dict(votes)
    if other_votes:
        all_votes[OTHER] = other_votes
    seats_total = sum(effective.values())
    g, g_rows = gallagher(all_votes, effective)
    bloc_votes, bloc_seats = Counter(), Counter()
    for p, v in all_votes.items():
        bloc_votes[el.bloc(p)] += v
    for p, s in effective.items():
        bloc_seats[el.bloc(p)] += s
    bg, bg_rows = gallagher(bloc_votes, bloc_seats, order=BLOC_ORDER)
    return {
        "house": house, "votes_in_house": round(seats_total, 6), "majority": math.floor(seats_total / 2) + 1,
        "extra": house - BASE, "overhang": sum(overhang.values()), "overhang_by_party": overhang,
        "seats": party_seats, "other_seats": other, "entitlement": ent, "qualified": qualified(votes, won),
        "votes": {p: v for p, v in sorted(votes.items()) if v}, "other_votes": other_votes,
        "blocs": {b: {"votes": bloc_votes.get(b, 0), "seats": round(bloc_seats.get(b, 0), 6)} for b in BLOC_ORDER},
        "gallagher": round(g, 4), "bloc_gallagher": round(bg, 4),
        "gallagher_rows": g_rows, "bloc_gallagher_rows": bg_rows,
    }


def gallagher(votes, seats_, order=None):
    """(index, working rows). votes, seats_: {group: n}; seats can be fractional (weighted votes)."""
    V, S = sum(votes.values()), sum(seats_.values())
    groups = order or sorted(set(votes) | set(seats_), key=lambda p: (-votes.get(p, 0), str(p)))
    rows, total = [], 0
    for p in groups:
        v, s = 100 * votes.get(p, 0) / V, 100 * seats_.get(p, 0) / S
        if v == 0 and s == 0:
            continue
        total += (v - s) ** 2
        rows.append({"group": p, "vote_pct": round(v, 4), "seat_pct": round(s, 4), "diff": round(s - v, 4),
                     "squared": round((v - s) ** 2, 4)})
    return math.sqrt(total / 2), rows


def actual_inputs(el):
    """National party votes, electorates won by each list party, and electorates won by others."""
    votes, won, other = Counter(), Counter(), 0
    for e in el.electorates.values():
        for p, v in e["party"].items():
            votes[p] += v
    for e in el.contested():
        w = el.actual_winner(e)
        if w["party"] is None:
            other += 1
        else:
            won[w["party"]] += 1
    return dict(votes), dict(won), other


# --- the fixes -------------------------------------------------------------------------------------------

def check_actual(el, result):
    """The actual allocation must match election.xml's seats."""
    import xml.etree.ElementTree as ET
    raw = os.path.join("data", "elections", el.election, "raw")
    name_of = {p.get("p_no"): p.findtext("short_name") for p in ET.parse(os.path.join(raw, "parties.xml")).getroot().iter("party")}
    year = el.election[:4]
    for party in ET.parse(os.path.join(raw, "election.xml")).getroot().find("partystatus"):
        pid = el.names.party_id(year, name_of[party.get("p_no")].strip())
        expected = int(party.findtext("total_seats"))
        got = result["seats"].get(pid, {}).get("total", 0)
        if got != expected:
            raise AssertionError("{0}: {1} seats, election.xml has {2}".format(pid, got, expected))


def balancing(el, votes, won, other):
    def smallest(ok):
        for n in range(BASE, BALANCING_LIMIT + 1):
            if ok(entitlements(votes, won, other, n)):
                return n
        raise ValueError("no House up to {0} seats is free of overhang".format(BALANCING_LIMIT))

    overhanging = [p for p in won if won[p] > entitlements(votes, won, other, BASE).get(p, 0)]
    breakdown = sorted(({"party": p, "house": smallest(lambda ent, p=p: ent.get(p, 0) >= won[p])}
                        for p in overhanging), key=lambda r: r["house"])
    n = max([r["house"] for r in breakdown], default=BASE)
    result = outcome(el, votes, won, other, total_seats=n)
    assert result["house"] == n and result["overhang"] == 0
    return {"house": n, "breakdown": breakdown, "result": result}


def coverage(el, votes, won, other):
    ent = entitlements(votes, won, other, BASE)
    by_party = {}
    for e in el.contested():
        w = el.actual_winner(e)
        if w["party"] is not None:
            share = w["votes"] / sum(c["votes"] for c in e["candidates"])
            by_party.setdefault(w["party"], []).append((share, e))
    unrepresented, mps = [], {}
    for p in set(votes) | set(won):
        keep = min(won.get(p, 0), ent.get(p, 0))
        mps[p] = (keep, ent.get(p, 0) - keep)
        for share, e in sorted(by_party.get(p, []), key=lambda x: x[0])[:won.get(p, 0) - keep]:
            unrepresented.append({"id": e["id"], "name": e["name"], "party": p,
                                  "candidate": e["candidates"][0]["name"], "share": round(share, 6)})
    # Who would take the seat if the runners-up could (a note on the site, not the result): the next
    # candidate down whose party has a list seat to give up for it, taking the electorates in order of
    # the winner's share, lowest first. Party totals don't change. None if no party can absorb it.
    room = {q: l for q, (e, l) in mps.items()}
    by_id = {e["id"]: e for e in el.electorates.values()}
    for u in sorted(unrepresented, key=lambda u: u["share"]):
        u["replacement"] = None
        for place, c in enumerate(by_id[u["id"]]["candidates"][1:], start=2):
            if c["party"] is not None and room.get(c["party"], 0) > 0:
                room[c["party"]] -= 1
                u["replacement"] = {"candidate": c["name"], "party": c["party"], "place": place}
                break
    unrepresented.sort(key=lambda u: (u["party"], u["share"]))
    result = outcome(el, votes, won, other, mps=mps)
    assert result["house"] == BASE
    return {"unrepresented": unrepresented, "result": result}


def weighted(el, votes, won, other):
    ent = entitlements(votes, won, other, BASE)
    weights = {p: ent.get(p, 0) / won[p] for p in won if won[p] > ent.get(p, 0)}
    result = outcome(el, votes, won, other, weights={p: round(w, 9) for p, w in weights.items()})
    assert abs(result["votes_in_house"] - BASE) < 1e-6
    return {"result": result}


def split_tables(election, prefix):
    """The Electoral Commission's split-vote tables for this election (data/elections/<election>/raw/csv/,
    downloaded by hand: the site refuses scripts), as {table name: (header, rows)}. Each row is a party
    vote: its party (as in the file), its number of party votes, then the percentage of them whose
    electorate vote went to each column's candidate (or party, in the summary tables)."""
    tables = {}
    directory = os.path.join("data", "elections", election, "raw", "csv")
    if not os.path.isdir(directory):
        return tables
    for filename in sorted(os.listdir(directory)):
        if filename.startswith(prefix) and filename.endswith(".csv"):
            with open(os.path.join(directory, filename), newline="", encoding="utf-8-sig") as f:
                rows = list(csv.reader(f))
            tables[filename[:-4]] = (rows[0], [r for r in rows[1:] if r and not r[0].startswith("Total")])
    return tables


def official_splits(el, P):
    """{electorate id: {party-vote party (pid, "informal" or None for no list): ballots}}: the ballots in each
    electorate P won whose electorate vote went to P's winner, from the official per-electorate split-vote
    tables, or None if there aren't any for this election. Ballots are the party votes times the
    percentage, so they're rounded to the table's two decimal places."""
    tables = split_tables(el.election, "split-votes-electorate-")
    if not tables:
        return None
    by_name = {}
    for header, rows in tables.values():
        by_name[plain(header[0].split("\n")[0].split(" ", 1)[1])] = (header, rows)
    year = el.election[:4]
    result = {}
    for e in el.contested():
        winner = el.actual_winner(e)
        if winner["party"] != P:
            continue
        if plain(e["name"]) not in by_name:
            raise ValueError("no split-vote table for {0}".format(e["name"]))
        header, rows = by_name[plain(e["name"])]
        # The winner's column, by party (a party stands one candidate an electorate; names can be longer here).
        col = [i for i, h in enumerate(header) if h.endswith(")") and " (" in h
               and el.names.ids.get((year, h[h.rindex(" (") + 2:-1].strip())) == P]
        if len(col) != 1:
            raise ValueError("{0}: can't find {1} in the split-vote table".format(e["name"], winner["name"]))
        ballots = Counter()
        for r in rows:
            party = "informal" if r[0].startswith("Informal") else el.names.party_id(year, r[0].strip())
            ballots[party if party == "informal" or party in el.list_parties else None] += \
                int(r[1]) * float(r[col[0]]) / 100
        result[e["id"]] = dict(ballots)
    return result


def split_key(name, election, names, parties=None):
    """The key for a split-vote table's row or column name: a party id ("other" for a party not in
    `parties`, if given), "informal" (informal party votes), "other" (candidates with no party list),
    "none" (no valid electorate vote: informal, or party vote only), or None for a column to skip."""
    name = name.strip()
    if name.startswith("Informal"):
        return "informal"
    if name.startswith("Independents"):
        return "other"
    if name.startswith(("Candidate Informal", "Party Vote Only")):
        return "none"
    if name.startswith(("Total", "General Electorates", "Māori Electorates", "All Electorates")):
        return None
    pid = names.party_id(election, name)
    return pid if parties is None or pid in parties else "other"


def split_matrix(header, rows, election, names, q_parties):
    """A national split-vote table as {row: {column: (votes, rate)}}: rows are party-vote groups (each party
    in q_parties, "other" for the rest together, "informal"), columns as split_key gives them."""
    cols = [(i, split_key(h, election, names)) for i, h in enumerate(header) if i >= 2]
    cols = [(i, k) for i, k in cols if k is not None]
    votes, totals = {}, Counter()
    for row in rows:
        r = split_key(row[0], election, names, q_parties)
        n = int(row[1])
        totals[r] += n
        for i, k in cols:
            votes.setdefault(r, Counter())[k] += n * float(row[i]) / 100
    # Rates are of the row's party votes, not of the percentages' sum (which rounding leaves near, not at, 100).
    return {r: {k: (v, v / totals[r]) for k, v in c.items()} for r, c in votes.items()}


def previous_rates(rates_from, q_parties):
    """{"general"/"maori": {row: {column: rate}}} from an earlier election's national split-vote tables."""
    previous = PartyNames()
    rates = {}
    for kind in ("general", "maori"):
        t = split_tables(rates_from, "split-votes-" + kind)
        if "split-votes-" + kind not in t:
            sys.exit("no {0} split-vote table for {1}: download it into data/elections/{1}/raw/csv/".format(
                kind, rates_from))
        m = split_matrix(*t["split-votes-" + kind], rates_from[:4], previous, q_parties)
        rates[kind] = {r: {k: rate for k, (_, rate) in c.items()} for r, c in m.items()}
    return rates


def estimated_splits(el, P, q_parties, rates):
    """As official_splits, but estimated as the Overhang Transfer's 2026 model does (bjsmith/equalcount,
    model_2026.py), from the previous election's national split-vote rates: of the party-q voters in an
    electorate P won, k * rate[q] voted for P's candidate, where rate[q] is the share of party-q voters who
    did so last time (in the general or Māori electorates, as this one is), and k is set so the ballots add
    up to the winner's candidate vote. Qualifying parties have their own rates; the rest share one, last
    time's non-qualifying parties' together. Returns ({electorate id: {party: ballots}}, {electorate id: k})."""
    splits, ks = {}, {}
    informal = {int(row["elec_id"]): int(row["total_party_informals"]) for row in read_csv(el.election, "electorate_stats.csv")}
    for e in el.contested():
        winner = el.actual_winner(e)
        if winner["party"] != P:
            continue
        r = {q: c.get(P, 0) for q, c in rates["maori" if e["maori"] else "general"].items()}
        pv = Counter()
        for p, v in e["party"].items():
            pv[p if p in q_parties else None] += v
        pv["informal"] = informal[e["id"]]
        base = {q: pv[q] * r["other" if q is None else q] for q in pv}
        lo, hi = 0.0, 100.0
        for _ in range(100):
            k = (lo + hi) / 2
            lo, hi = (k, hi) if sum(min(pv[q], k * base[q]) for q in pv) < winner["votes"] else (lo, k)
        splits[e["id"]] = {q: min(pv[q], hi * base[q]) for q in pv}
        ks[e["id"]] = hi
    return splits, ks


def electorate_votes(el, q_parties, rates, fixed):
    """How each party's voters cast their electorate votes, nationally: {row: {column: votes}}, rows and
    columns as in split_matrix. From the official all-electorates split-vote table if there is one, else
    estimated: in each electorate, a table of party vote (rows) by candidate (columns, plus one for no valid
    electorate vote), started from the earlier election's rates (by the candidate's party) and scaled in
    turn until every row adds up to the party's vote and every column to the candidate's (iterative
    proportional fitting). fixed: {electorate id: {row: ballots}}, the winner's column where the transfer
    already estimated it, kept as it is."""
    official = split_tables(el.election, "split-votes-all")
    if "split-votes-all" in official:
        m = split_matrix(*official["split-votes-all"], el.election[:4], el.names, q_parties)
        return {r: {k: v for k, (v, _) in c.items()} for r, c in m.items()}, "official"
    total_cast = {int(row["elec_id"]): int(row["total_votes_cast"]) for row in read_csv(el.election, "electorate_stats.csv")}
    informal = {int(row["elec_id"]): int(row["total_party_informals"]) for row in read_csv(el.election, "electorate_stats.csv")}
    national = {}
    for e in el.electorates.values():
        r = rates["maori" if e["maori"] else "general"]
        row_target = Counter()
        for p, v in e["party"].items():
            row_target[p if p in q_parties else "other"] += v
        row_target["informal"] = informal[e["id"]]
        rows = sorted(row_target, key=str)
        cands = e["candidates"]
        col_key = [c["party"] if c["party"] is not None and any(c["party"] in r[q] for q in r) else "other" for c in cands]
        col_target = [c["votes"] for c in cands] + [total_cast[e["id"]] - sum(c["votes"] for c in cands)]
        col_key.append("none")
        fixed_col = None
        if e["id"] in fixed:
            fixed_col = cands.index(el.actual_winner(e))
            fx = {("other" if q is None else q): v for q, v in fixed[e["id"]].items()}
        grid = [[r[q].get(k, 0) + 1e-9 for k in col_key] for q in rows]
        rt = [row_target[q] - (fx.get(q, 0) if fixed_col is not None else 0) for q in rows]
        if fixed_col is not None:
            for i in range(len(rows)):
                grid[i][fixed_col] = 0.0
            col_target[fixed_col] = 0
        for _ in range(1000):
            for i, row in enumerate(grid):
                s_ = sum(row)
                if s_ > 0:
                    grid[i] = [x * rt[i] / s_ for x in row]
            worst = 0
            for j in range(len(col_key)):
                s_ = sum(row[j] for row in grid)
                if s_ > 0:
                    for row in grid:
                        row[j] *= col_target[j] / s_
                worst = max(worst, abs(s_ - col_target[j]))
            if worst < 0.01:
                break
        if fixed_col is not None:
            for i, q in enumerate(rows):
                grid[i][fixed_col] = fx.get(q, 0)
        for i, q in enumerate(rows):
            for j, k in enumerate(col_key):
                national.setdefault(q, Counter())[k] += grid[i][j]
    return {q: dict(c) for q, c in national.items()}, "estimate"


def electorate_votes_entry(el, q_parties, rates, fixed):
    """The transfer's electorate_votes (rounded) and their source, if there's any way to get them."""
    if rates is None and "split-votes-all" not in split_tables(el.election, "split-votes-all"):
        return {"electorate_votes": None, "electorate_votes_source": None}
    ev, source = electorate_votes(el, q_parties, rates, fixed)
    return {"electorate_votes": {q: {k: round(v, 1) for k, v in sorted(c.items(), key=lambda x: -x[1])}
                                 for q, c in ev.items()}, "electorate_votes_source": source}


def transfer(el, votes, won, other):
    """The Overhang Transfer (Ben Smith, https://bjsmith.github.io/equalcount/). See the docstring."""
    q_parties = qualified(votes, won)
    ent0 = entitlements(votes, won, other, BASE)
    over = sorted(p for p in won if won[p] > ent0.get(p, 0))
    rates_from = ESTIMATE_FROM.get(el.election)
    rates = previous_rates(rates_from, q_parties) if rates_from else None
    pools, per_electorate, source, fixed = {}, {}, {}, {}
    for P in over:
        splits = official_splits(el, P)
        ks = {}
        source[P] = "official"
        if splits is None:
            if rates is None:
                sys.exit("no split-vote tables for {0}, and no ESTIMATE_FROM".format(el.election))
            splits, ks = estimated_splits(el, P, q_parties, rates)
            source[P] = "estimate"
        fixed.update(splits)
        wasted, split = 0.0, Counter()
        for e_id, b in splits.items():
            for q, n in b.items():
                if q is None or (q != "informal" and q not in q_parties):
                    wasted += n
                elif q not in ("informal", P):
                    split[q] += n
            per_electorate.setdefault(P, []).append({"id": e_id, "ballots": b, "k": ks.get(e_id)})
        pools[P] = {"wasted": wasted, "split": dict(split), "cap": wasted + sum(split.values())}

    def adjusted(t):
        v = {q: float(votes[q]) for q in q_parties}
        for P, amount in t.items():
            pool = pools[P]
            f = max(0.0, amount - pool["wasted"]) / sum(pool["split"].values())
            v[P] += amount
            for q, n in pool["split"].items():
                v[q] -= f * n
        return v

    def entitlement(t):
        # Who qualifies is settled on the actual votes, before anything moves.
        _, to_allocate, quotients = seats._quotients(adjusted(t), won, other, BASE, 0)
        return Counter(p for _, p, _ in quotients[:to_allocate])

    # The smallest transfer that covers each party's electorates, holding the others' fixed, until none changes.
    # A party that all its pool can't cover takes it all and keeps its electorates as overhang.
    t = {P: 0.0 for P in over}
    for _ in range(50):
        previous = dict(t)
        for P in over:
            def ok(amount):
                return entitlement({**t, P: amount})[P] >= won[P]
            if not ok(pools[P]["cap"]):
                t[P] = pools[P]["cap"]
                continue
            # The smallest whole number of votes. (At the exact smallest amount, P's quotient would tie with
            # the one it overtakes.)
            lo, hi = 0, math.ceil(pools[P]["cap"])
            while hi - lo > 1:
                mid = (lo + hi) // 2
                lo, hi = (lo, mid) if ok(min(mid, pools[P]["cap"])) else (mid, hi)
            t[P] = min(hi, pools[P]["cap"]) if not ok(lo) else lo
        if all(abs(t[P] - previous[P]) < 0.5 for P in over):
            break
    else:
        raise ValueError("the transfers didn't settle")

    adj = adjusted(t)
    alloc = seats.allocate(adj, won, other, BASE, threshold=0)
    ent = entitlement(t)
    mps = {p: (e, l) for p, (e, l, _) in alloc.items()}
    result = outcome(el, votes, won, other, mps=mps, ent=dict(ent))
    def needed(P):
        """The votes P would need to gain to cover its electorates, if they cost the others nothing more:
        enough for its last electorate's quotient to beat the others' last quotient it has to displace."""
        if ent[P] >= won[P]:
            return t[P]
        others = {q: v for q, v in adj.items() if q != P}
        _, to_allocate, quotients = seats._quotients(others, won, other, BASE, 0)
        return (2 * won[P] - 1) * quotients[to_allocate - won[P]][0] - (adj[P] - t[P])

    transfers = []
    for P in over:
        pool = pools[P]
        S = sum(pool["split"].values())
        f = max(0.0, t[P] - pool["wasted"]) / S
        transfers.append({
            "party": P, "electorates": won[P], "entitlement_before": ent0.get(P, 0), "source": source[P],
            # Precise enough for the site's slider to find the same seats at f (P's last seat is won by under a vote).
            "wasted": round(pool["wasted"], 3), "wasted_used": round(min(t[P], pool["wasted"]), 3),
            "split": {q: round(n, 3) for q, n in sorted(pool["split"].items(), key=lambda x: -x[1])},
            "f": round(f, 9), "moved": {q: round(f * n, 3) for q, n in sorted(pool["split"].items(), key=lambda x: -x[1])},
            "total": round(t[P], 3), "needed": round(needed(P), 3), "covered": ent[P] >= won[P],
        })
    return {"rates_from": rates_from if "estimate" in source.values() else None, "transfers": transfers,
            "adjusted_votes": {p: round(v, 1) for p, v in sorted(adj.items(), key=lambda x: -x[1])},
            "per_electorate": per_electorate, "result": result,
            **electorate_votes_entry(el, q_parties, rates, fixed)}


def preset_modes(el, preset):
    """The electorates (ids) in candidate mode for a single-vote preset."""
    es = el.contested()
    if preset == "A":
        return sorted(e["id"] for e in es)
    if preset == "B":
        return sorted(e["id"] for e in es if e["maori"])
    if preset == "C":
        return sorted(e["id"] for e in es if el.actual_winner(e)["party"] not in MAJOR)
    if preset == "D":
        return []
    raise ValueError(preset)


def single_vote(el, candidate_mode):
    """Single-vote MMP with the electorates in candidate_mode (ids) following the electorate vote."""
    candidate_mode = set(candidate_mode)
    votes, won, other, other_votes = Counter({p: 0 for p in el.list_parties}), Counter(), 0, 0
    flips = []
    for e in el.electorates.values():
        if e["id"] in candidate_mode:
            # Keyed by party, or by candidate for one with no party list (two independents are different).
            tally = Counter()
            for c in e["candidates"]:
                tally[c["party"] or "~" + c["name"]] += c["votes"]
                if c["party"]:
                    votes[c["party"]] += c["votes"]
                else:
                    other_votes += c["votes"]
        else:
            tally = Counter(e["party"])
            for p, v in e["party"].items():
                votes[p] += v
        if not e["candidates"]:
            continue  # its election was cancelled: it elects no one
        ranked = tally.most_common()
        if len(ranked) > 1 and ranked[0][1] == ranked[1][1]:
            raise seats.TieError("{0}: tie for first".format(e["name"]))
        winner = ranked[0][0]
        if winner.startswith("~"):
            other += 1
            winner = None
        else:
            won[winner] += 1
        actual = el.actual_winner(e)["party"]
        if winner != actual:
            flips.append({"id": e["id"], "name": e["name"], "from": actual, "to": winner,
                          "margin": ranked[0][1] - ranked[1][1],
                          "mode": "candidate" if e["id"] in candidate_mode else "party",
                          # A party-vote winner that stood no candidate here, assumed to have stood one.
                          "no_candidate": winner is not None and all(c["party"] != winner for c in e["candidates"])})
    result = outcome(el, dict(votes), dict(won), other, other_votes=other_votes)
    return {"candidate_mode": sorted(candidate_mode), "flips": flips, "result": result}


# --- output ----------------------------------------------------------------------------------------------

def site_electorates(el):
    return [{"id": e["id"], "name": e["name"], "maori": e["maori"],
             "party": {p: v for p, v in sorted(e["party"].items()) if v},
             "candidates": [{"name": c["name"], "party": c["party"],
                             **({} if c["party"] else {"party_name": c["party_name"]}), "votes": c["votes"]}
                            for c in e["candidates"]],
             **({"winner": el.actual_winner(e)["party"]} if e["candidates"] else {"winner": None, "cancelled": True})}
            for e in sorted(el.electorates.values(), key=lambda e: e["id"])]


def compact(result):
    """A result without the Gallagher working, for test fixtures."""
    return {k: v for k, v in result.items() if not k.endswith("_rows")}


def main(election, outdir, sitedir, n_fixtures):
    el = Election(election)
    el.names.write_site_table()
    votes, won, other = actual_inputs(el)

    actual = outcome(el, votes, won, other)
    check_actual(el, actual)
    fixes = {
        "actual": {"result": actual},
        "enlarge": {"presets": {str(n): {"result": outcome(el, votes, won, other, total_seats=n)}
                                for n in ENLARGE_PRESETS}},
        "balancing": balancing(el, votes, won, other),
        "coverage": coverage(el, votes, won, other),
        "weighted": weighted(el, votes, won, other),
        "transfer": transfer(el, votes, won, other),
        "single_vote": {"presets": {k: single_vote(el, preset_modes(el, k)) for k in "ABCD"}},
    }
    per_electorate = fixes["transfer"].pop("per_electorate")
    # D is the actual party vote: its party totals must be exactly the actual ones.
    assert fixes["single_vote"]["presets"]["D"]["result"]["votes"] == actual["votes"]

    data = {"election": election, "updated": el.updated, "generated": datetime.date.today().isoformat(),
            "base_seats": BASE, "threshold": seats.THRESHOLD, "blocs": el.blocs, "major": sorted(MAJOR),
            "slider": [SLIDER.start, SLIDER.stop - 1], "electorates": site_electorates(el), "fixes": fixes}
    for d in (outdir, os.path.join(sitedir, "src", "lib", "data"), os.path.join(sitedir, "tests", "fixtures")):
        os.makedirs(d, exist_ok=True)
    with open(os.path.join(sitedir, "src", "lib", "data", election + ".json"), "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))

    # Fixtures for the site's JavaScript: every slider House size, and random single-vote toggles.
    rng = random.Random(election)
    ids = sorted(e["id"] for e in el.contested())
    toggles = []
    while len(toggles) < n_fixtures:
        modes = sorted(i for i in ids if rng.random() < rng.choice([0.1, 0.5, 0.9]))
        try:
            toggles.append(compact(single_vote(el, modes)["result"]) | {"candidate_mode": modes})
        except seats.TieError:
            continue
    fixtures = {"election": election, "inputs": {"votes": votes, "won": won, "other": other},
                "sizes": {str(n): compact(outcome(el, votes, won, other, total_seats=n)) for n in SLIDER},
                "single_vote": toggles}
    with open(os.path.join(sitedir, "tests", "fixtures", election + ".json"), "w", encoding="utf-8") as f:
        json.dump(fixtures, f, ensure_ascii=False, separators=(",", ":"))

    rows = [("actual", actual), *(("enlarge " + n, f["result"]) for n, f in fixes["enlarge"]["presets"].items()),
            ("balancing", fixes["balancing"]["result"]), ("coverage", fixes["coverage"]["result"]),
            ("weighted", fixes["weighted"]["result"]), ("transfer", fixes["transfer"]["result"]),
            *(("single vote " + k, f["result"]) for k, f in fixes["single_vote"]["presets"].items())]
    write_summary(el, os.path.join(outdir, "summary.csv"), rows)
    with open(os.path.join(outdir, "flips.csv"), "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["preset", "id", "electorate", "from", "to", "margin", "mode"])
        for k, s in fixes["single_vote"]["presets"].items():
            for fl in s["flips"]:
                w.writerow([k, fl["id"], fl["name"], fl["from"], fl["to"], fl["margin"], fl["mode"]])
    with open(os.path.join(outdir, "transfer.csv"), "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        groups = sorted({q for es in per_electorate.values() for e in es for q in e["ballots"]}, key=str)
        w.writerow(["overhanging party", "id", "electorate", "k", *("other" if q is None else q for q in groups)])
        for P, es in per_electorate.items():
            for e in es:
                w.writerow([P, e["id"], el.electorates[e["id"]]["name"], "" if e["k"] is None else round(e["k"], 4),
                            *(round(e["ballots"].get(q, 0), 1) for q in groups)])
    report(el, fixes, rows)
    print("\nwrote {0}/ and {1}/".format(outdir, sitedir))


SHOWN = ["national", "labour", "green", "act", "nz-first", "top", "te-pati-maori"]


def write_summary(el, filename, rows):
    with open(filename, "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["fix", "house", "votes_in_house", "extra", "overhang", *SHOWN, "other_seats", "left", "right",
                    "unaligned", "majority", "gallagher", "bloc_gallagher"])
        for label, r in rows:
            w.writerow([label, r["house"], r["votes_in_house"], r["extra"], r["overhang"],
                        *(r["seats"].get(p, {}).get("total", 0) for p in SHOWN), r["other_seats"],
                        *(r["blocs"][b]["seats"] for b in ("left", "right", "unaligned")), r["majority"],
                        r["gallagher"], r["bloc_gallagher"]])


def report(el, fixes, rows):
    short = el.names.short_names
    name = lambda p: "other" if p is None else short.get(p, p)
    print("{0} (updated {1})\n".format(el.election, el.updated))
    print("{0:<15}{1:>6}{2:>7}{3:>5}  {4}  {5:>5}{6:>5}{7:>4}{8:>5}{9:>7}{10:>7}".format(
        "fix", "House", "extra", "OH", " ".join("{0:>5}".format(short[p][:5]) for p in SHOWN),
        "left", "right", "un", "maj", "Gall", "bloc G"))
    for label, r in rows:
        fmt_seat = lambda p: ("{0:5.2f}" if "weight" in r["seats"].get(p, {}) else "{0:5d}").format(
            r["seats"].get(p, {}).get("total", 0) * r["seats"].get(p, {}).get("weight", 1))
        b = r["blocs"]
        print("{0:<15}{1:>6}{2:>7}{3:>5}  {4}  {5:>5g}{6:>5g}{7:>4g}{8:>5}{9:>7.2f}{10:>7.2f}".format(
            label, r["house"], r["extra"], r["overhang"], " ".join(fmt_seat(p) for p in SHOWN),
            round(b["left"]["seats"], 2), round(b["right"]["seats"], 2), round(b["unaligned"]["seats"], 2),
            r["majority"], r["gallagher"], r["bloc_gallagher"]))
    print("(weighted: seats are votes in the House, 120 in all; its House is MPs)")

    print("\noverhang in the actual result: " + ", ".join(
        "{0} +{1}".format(name(p), n) for p, n in fixes["actual"]["result"]["overhang_by_party"].items()))
    bal = fixes["balancing"]
    print("balancing: a House of {0}. Each overhanging party alone would need: {1}".format(
        bal["house"], ", ".join("{0} {1}".format(name(r["party"]), r["house"]) for r in bal["breakdown"])))
    print("coverage: unrepresented electorates (lowest candidate-vote share first):")
    for u in fixes["coverage"]["unrepresented"]:
        r = u["replacement"]
        print("  {0:<20} {1:<14} {2:5.1f}%   {3}".format(
            u["name"], name(u["party"]), 100 * u["share"], "no replacement" if r is None else
            "else {0} ({1}, came {2})".format(r["candidate"], name(r["party"]), r["place"])))
    w = fixes["weighted"]["result"]
    print("weighted: " + ", ".join("{0} MPs x{1:.3f}".format(name(p), s["weight"]) for p, s in w["seats"].items()
                                    if "weight" in s))
    tr = fixes["transfer"]
    print("transfer ({0}):".format("split votes estimated from {0}'s rates".format(tr["rates_from"])
                                    if tr["rates_from"] else "official split votes"))
    for x in tr["transfers"]:
        print("  {0}: {1} electorates, entitled to {2}; wasted {3:,.0f} of {4:,.0f}, then f = {5:.4f} of {6:,.0f} split, "
              "{7:,.0f} in all{8}".format(name(x["party"]), x["electorates"], x["entitlement_before"], x["wasted_used"],
                                          x["wasted"], x["f"], sum(x["split"].values()), x["total"],
                                          "" if x["covered"] else ": NOT COVERED, overhang"))
        print("    moved: " + ", ".join("{0} {1:,.0f}".format(name(q), n) for q, n in x["moved"].items()))
    actual_q = set(fixes["actual"]["result"]["qualified"])
    for k, s in fixes["single_vote"]["presets"].items():
        r = s["result"]
        total = sum(r["votes"].values()) + r["other_votes"]
        q = set(r["qualified"])
        print("\nsingle vote {0}: {1} electorates follow the electorate vote; {2} flip".format(
            k, len(s["candidate_mode"]), len(s["flips"])))
        print("  vote: " + ", ".join("{0} {1:.2f}%".format(short[p][:12], 100 * r["votes"].get(p, 0) / total)
                                     for p in SHOWN) + ", other {0:.2f}%".format(100 * r["other_votes"] / total))
        if q != actual_q:
            print("  qualifying changes: " + ", ".join(
                ["{0} out".format(name(p)) for p in sorted(actual_q - q)] +
                ["{0} in".format(name(p)) for p in sorted(q - actual_q)]))
        for fl in s["flips"]:
            print("  {0:<22} {1:>11} -> {2:<11} by {3:>6,}  ({4} vote){5}".format(
                fl["name"], name(fl["from"]), name(fl["to"]), fl["margin"], fl["mode"],
                "  NO CANDIDATE: assumed" if fl["no_candidate"] else ""))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("election", help="a directory name in data/elections/, e.g. 2026")
    parser.add_argument("-o", "--outdir", help="output directory (default: results/overhang-fixes/<election>)")
    parser.add_argument("--sitedir", default=SITEDIR, help="the site (default: {0})".format(SITEDIR))
    parser.add_argument("--fixtures", type=int, default=100, help="random single-vote cases for the site's tests")
    args = parser.parse_args()
    main(args.election, args.outdir or os.path.join("results", "overhang-fixes", args.election), args.sitedir,
         args.fixtures)
