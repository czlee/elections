"""Exports the "no Māori electorates" analysis (maori_to_general.py) as JSON for
the site in sites/maori-to-general/, in sites/maori-to-general/src/lib/data/:

  national.json     seats as counted and with no Māori electorates, the
                    Sainte-Laguë entitlements, where the Māori-roll votes went
                    and a sensitivity table for the share of Te Pāti Māori
                    votes that go to Labour
  electorates.json  the 64 general electorates: candidates' votes
                    as counted, the Māori-roll votes added to each, the new
                    result and the Labour break-even

Run maori_to_general.py's inputs first (download.py, download_maori_places.py).
The JSON is committed, since CI can't regenerate it.
"""
import csv
import json
import os
import re
import sys
import unicodedata
from collections import Counter, defaultdict

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))  # shared modules are in scripts/
import maori_to_general as m
from parties import PartyNames
from seats import TOTAL_SEATS, _quotients, allocate

OUTDIR = "sites/maori-to-general/src/lib/data"
SHARES = [0, 0.25, 0.5, 0.75, 1]
RESULTS = "https://www.electionresults.govt.nz/"
LABOUR, TPM = "Labour Party", "Te Pāti Māori"
FERRIS_ID = "takuta-ferris"


def slugify(name):
    s = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def read_rows():
    """Returns ({e_no: name}, {e_no: [(candidate, party, votes)]}) for every
    electorate, Māori and general."""
    names, rows = {}, defaultdict(list)
    with open(os.path.join(m.DATA, "candidate_votes.csv"), encoding="utf-8") as f:
        for r in csv.DictReader(f):
            e = int(r["elec_id"])
            names[e] = r["elec_name"]
            rows[e].append((r["candidate"], r["party"], int(r["votes"])))
    return names, rows


def winner_of(votes):
    ranked = sorted(votes.items(), key=lambda x: -x[1])
    return ranked[0][0]


def main():
    pn = PartyNames()
    pn.write_site_table()  # the site looks party names up there by id

    # Parties that only stood electorate candidates (small ones) aren't in party_names.toml; they get
    # an id from their name, and the site takes their names from extra_names.
    unlisted = {}

    def pid(party):
        if party == m.INDEPENDENT:
            return None
        if party == m.FERRIS:
            return FERRIS_ID
        try:
            return pn.party_id("2026", party)
        except KeyError:
            unlisted[slugify(party)] = party.strip()
            return slugify(party)
    c_party = m.read_candidates()
    gnames, general = m.read_general()
    ordinary = m.read_places(c_party)
    places, specials = m.add_specials(ordinary, c_party)
    special_by_home = Counter()
    for _, home, t in places[len(ordinary):]:
        special_by_home[home] += sum(t.values())
    names, rows = read_rows()
    maori_names = {e: names[e] for e in m.MAORI}

    new, log, detail = m.project(general, places)
    without_specials = m.project(general, ordinary)[0]
    by_share = {s: m.project(general, places, s)[0] for s in SHARES}

    # Seats.
    party_votes = Counter()
    with open(os.path.join(m.DATA, "party_votes.csv"), encoding="utf-8") as f:
        for r in csv.DictReader(f):
            party_votes[r["party"]] += int(r["votes"])
    all_votes = {e: {} for e in rows}
    for e, rs in rows.items():
        for _, party, v in rs:
            all_votes[e][party] = all_votes[e].get(party, 0) + v
    counted_won = Counter(winner_of(v) for v in all_votes.values())
    none_won = Counter(winner_of(v) for v in new.values())

    def seats(won, waived=()):
        eligible = {p: n for p, n in won.items() if p in party_votes}
        other = sum(n for p, n in won.items() if p not in party_votes)
        res = allocate(party_votes, eligible, other, waived=waived)
        _, to_allocate, quotients = _quotients(party_votes, eligible, other, TOTAL_SEATS, 0.05, waived)
        ent = Counter(p for _, p, _ in quotients[:to_allocate])
        out = {pid(p): {"electorate": e, "list": l, "total": t}
               for p, (e, l, t) in sorted(res.items(), key=lambda x: (-x[1][2], x[0])) if t > 0}
        other_out = {"electorate": other, "list": 0, "total": other}
        return out, {pid(p): n for p, n in ent.items()}, sum(r[2] for r in res.values()) + other, other_out

    seats_c, ent_c, house_c, other_c = seats(counted_won)
    seats_n, ent_n, house_n, other_n = seats(none_won, m.THRESHOLD_WAIVED)
    seats_nw, ent_nw, house_nw, _ = seats(none_won)  # the same without the waiver
    assert other_c["total"] == 0 and other_n["total"] == 0, "independents won electorates; handle them"
    total_party = sum(party_votes.values())

    # Electorates.
    electorates, flips = [], []
    for e in sorted(gnames):
        counted = general[e]
        w0 = winner_of(counted)
        votes_new = new[e]
        w1 = winner_of(votes_new)
        # Labour break-even on the share of Te Pāti Māori votes going to Labour.
        l0 = by_share[0][e][LABOUR]
        t = by_share[1][e][LABOUR] - l0
        rival = max(v for p, v in votes_new.items() if p != LABOUR)
        breakeven = (rival - l0) / t if t > 0 else None
        cands = []
        for cand, party, v in rows[e]:
            added = votes_new.get(party, 0) - counted.get(party, 0) if party != m.INDEPENDENT else 0
            cands.append({"candidate": cand, "party": pid(party), "counted": v, "added": added, "total": v + added})
        cands.sort(key=lambda c: -c["total"])
        added_rows = [
            {"from": maori_names[mo], "from_slug": slugify(maori_names[mo]), "party": pid(party), "how": how,
             "to": pid(target) if target else None, "votes": n}
            for (home, mo, party, how, target), n in sorted(detail.items(), key=lambda x: (x[0][1], -x[1]))
            if home == e and n > 0]
        top_counted = sorted(counted.items(), key=lambda x: -x[1])
        second_counted = top_counted[1]
        top_new = sorted(votes_new.items(), key=lambda x: -x[1])
        entry = {
            "id": e, "name": gnames[e], "slug": slugify(gnames[e]),
            "candidates": cands, "added_rows": added_rows,
            "added_total": sum(r["votes"] for r in added_rows),
            "maori_votes": sum(r["votes"] for r in added_rows),
            "special_votes": special_by_home[e],  # estimated, included in added_total
            "winner_counted": pid(w0), "winner_new": pid(w1), "flips": w0 != w1,
            "margin_counted": top_counted[0][1] - second_counted[1],
            "margin_new": top_new[0][1] - top_new[1][1],
            "margin_counted_pct": (top_counted[0][1] - second_counted[1]) / sum(counted.values()),
            "margin_new_pct": (top_new[0][1] - top_new[1][1]) / sum(votes_new.values()),
            "runner_up_counted": pid(second_counted[0]),
            "runner_up_new": pid(top_new[1][0]),
            "labour_breakeven": breakeven,
            "tpm_votes": t,
            "links": {"final_2026": {"url": RESULTS + "electionresults_2026/",
                                      "xml": RESULTS + "electionresults_2026/xml/e{0:02d}/e{0:02d}.xml".format(e)}},
        }
        # Candidate names of the winners (an independent has party None).
        entry["winner_new_candidate"] = next(c["candidate"] for c in cands if c["party"] == entry["winner_new"])
        entry["winner_counted_candidate"] = next(c["candidate"] for c in cands if c["party"] == entry["winner_counted"])
        electorates.append(entry)
        if w0 != w1:
            flips.append(entry["slug"])

    # Sensitivity: which electorates flip as the share of TPM+ votes that go to Labour rises. An
    # electorate's flip status only changes at its Labour break-even, so the ranges between
    # the break-evens (0 to 1) each have one set of flips. Each row is one such range.
    cuts = sorted({round(e["labour_breakeven"], 9) for e in electorates
                   if e["labour_breakeven"] is not None and 0 < e["labour_breakeven"] < 1})
    bounds = [0.0] + cuts + [1.0]
    sensitivity, seen = [], set()
    for lo, hi in zip(bounds, bounds[1:]):
        mid = (lo + hi) / 2
        proj = m.project(general, places, mid)[0]
        won = Counter(winner_of(v) for v in proj.values())
        fl = [gnames[e] for e in sorted(gnames) if winner_of(general[e]) != winner_of(proj[e])]
        sensitivity.append({"from": lo, "to": hi, "flips": fl, "new": [f for f in fl if f not in seen],
                            "labour": won[LABOUR], "national": won["National Party"]})
        seen |= set(fl)

    maori_summary = [
        {"party": pid(party), "how": how, "votes": v}
        for (party, how), v in sorted(log.items(), key=lambda x: -x[1])]
    parties = {pid(p) for p in set(party_votes) | {party for rs in rows.values() for _, party, _ in rs}
               if p != m.INDEPENDENT}
    # Names the site can't find in sites/common/data/parties.json: those parties, and Ferris (not a party).
    extra_names = dict(sorted(unlisted.items()), **{FERRIS_ID: "Tākuta Ferris (independent)"})
    parties |= set(extra_names)
    maori_total = sum(sum(t.values()) for _, _, t in places)
    national = {
        "parties": sorted(parties, key=lambda i: extra_names.get(i) or pn.short_names[i]),
        "extra_names": extra_names,
        "seats": {"counted": seats_c, "none": seats_n, "none_no_waiver": seats_nw},
        "waived": sorted(pid(p) for p in m.THRESHOLD_WAIVED),
        "entitlement": {"counted": ent_c, "none": ent_n, "none_no_waiver": ent_nw},
        "house": {"counted": house_c, "none": house_n, "none_no_waiver": house_nw},
        "party_vote_total": total_party,
        "tpm_party_share": party_votes[TPM] / total_party,
        "flips": flips,
        "maori_candidate_votes": maori_total,
        "moved": maori_summary,
        "sensitivity": sensitivity,
        "maori_electorates": [{"id": e, "name": n, "slug": slugify(n)} for e, n in sorted(maori_names.items())],
        "voting_places": len(ordinary),
        # Special votes have no voting place, so they're estimated (m.add_specials()). differ: the
        # electorates whose winner is different without them.
        "specials": {"votes": specials,
                     "differ": [{"name": gnames[e], "slug": slugify(gnames[e]), "winner": pid(winner_of(without_specials[e]))}
                                for e in sorted(gnames) if winner_of(without_specials[e]) != winner_of(new[e])]},
        "general_electorates": len(gnames),
        "sources": {
            "final_2026": {"label": "2026 final count", "url": RESULTS + "electionresults_2026/",
                            "xml": RESULTS + "electionresults_2026/xml/election.xml"}},
    }
    os.makedirs(OUTDIR, exist_ok=True)
    for name, obj in [("national.json", national), ("electorates.json", electorates)]:
        path = os.path.join(OUTDIR, name)
        with open(path, "w", encoding="utf-8") as f:
            json.dump(obj, f, ensure_ascii=False, separators=(",", ":"))
        print("wrote {0} ({1:,} bytes)".format(path, os.path.getsize(path)))
    print("flips:", flips)
    print("sensitivity:", [(round(x["from"], 3), round(x["to"], 3), len(x["flips"]), x["new"]) for x in sensitivity])
    print("houses:", house_c, house_n, "breakevens:",
          sorted((round(e["labour_breakeven"], 2), e["name"]) for e in electorates if e["labour_breakeven"] is not None)[-14:-4])


if __name__ == "__main__":
    main()
