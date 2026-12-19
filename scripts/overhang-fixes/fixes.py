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
per election, from pre-election announcements.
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

# Blocs by election, from pre-election announcements. Party ids are the sections of party_names.toml.
BLOCS = {
    "2026": {"left": ["labour", "green", "te-pati-maori"], "right": ["national", "act", "nz-first"],
             "unaligned": ["top"]},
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


def outcome(el, votes, won, other, total_seats=BASE, other_votes=0, mps=None, weights=None):
    """The result as the site shows it. votes: {pid: party votes}; won: {pid: electorates}; other:
    electorates won by candidates with no party list; total_seats: the House before overhang. mps:
    {pid: (electorate, list)} if not the usual allocation (coverage). weights: {pid: weight} (weighted)."""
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
    name_of = {p.get("p_no"): p.findtext("party_name") for p in ET.parse(os.path.join(raw, "parties.xml")).getroot().iter("party")}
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
    for e in el.electorates.values():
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
    result = outcome(el, votes, won, other, weights={p: round(w, 6) for p, w in weights.items()})
    assert abs(result["votes_in_house"] - BASE) < 1e-6
    return {"result": result}


def preset_modes(el, preset):
    """The electorates (ids) in candidate mode for a single-vote preset."""
    es = el.electorates.values()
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
             "winner": el.actual_winner(e)["party"]}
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
        "single_vote": {"presets": {k: single_vote(el, preset_modes(el, k)) for k in "ABCD"}},
    }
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
    ids = sorted(el.electorates)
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
            ("weighted", fixes["weighted"]["result"]),
            *(("single vote " + k, f["result"]) for k, f in fixes["single_vote"]["presets"].items())]
    write_summary(el, os.path.join(outdir, "summary.csv"), rows)
    with open(os.path.join(outdir, "flips.csv"), "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["preset", "id", "electorate", "from", "to", "margin", "mode"])
        for k, s in fixes["single_vote"]["presets"].items():
            for fl in s["flips"]:
                w.writerow([k, fl["id"], fl["name"], fl["from"], fl["to"], fl["margin"], fl["mode"]])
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
