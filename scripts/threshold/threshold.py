"""What an election would have looked like with a different party vote threshold, with or without coattailing.

Input is data/elections/<election>/, e.g. `threshold.py 2008 2011 2014 2017 2020 2023 2026`: from download.py for 2017
on, and before that, raw/csv/e9_part1.csv, the Electoral Commission's "Summary of Overall Results", which has to be
downloaded by hand (see NOTES.md) and has national totals only. Writes, for each:

  sites/threshold/src/lib/data/<election>.json   national party votes, electorates won and blocs: all that
      the site needs, since it works out the seats in the browser (sites/common/seats.js)
  sites/threshold/tests/fixtures/<election>.json the result for every setting of the site's controls, for
      checking the site's JavaScript against this script

and prints a summary. Everyone votes as they did, and the electorates are as they were.

The threshold is the share of the party vote that entitles a party to its Sainte-Laguë share of the 120 seats
(5% in reality). Coattailing is the rule that winning an electorate does too. Without it, a party below the
threshold keeps the electorates it won, but gets no list seats, and those electorates come out of the 120 before
the rest are allocated, just as an independent's do. So they aren't overhang. A party that qualifies can still
be in overhang, in the usual way.

Blocs, and the treatment of electorates and candidates, are fixes.py's (scripts/overhang-fixes/).
"""
import argparse
import csv
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(HERE, ".."), os.path.join(HERE, "..", "overhang-fixes")]
import seats
from fixes import BLOCS, Election, actual_inputs, check_actual
from parties import PartyNames

SITEDIR = "sites/threshold"
TENTHS = range(0, 101)  # the slider: 0 to 10%, in tenths of a percentage point


def result(el, votes, won, other, threshold=seats.THRESHOLD, coattailing=True):
    alloc = seats.allocate(votes, won, other, threshold=threshold, coattailing=coattailing)
    qualified, to_allocate, quotients = seats._quotients(votes, won, other, seats.TOTAL_SEATS, threshold,
                                                         coattailing=coattailing)
    entitlement = {}
    for _, p, _ in quotients[:to_allocate]:
        entitlement[p] = entitlement.get(p, 0) + 1
    party_seats = {p: {"electorate": e, "list": l, "total": t} for p, (e, l, t) in sorted(alloc.items()) if t}
    house = sum(s["total"] for s in party_seats.values()) + other
    blocs = {}
    for p, s in party_seats.items():
        blocs[el.bloc(p)] = blocs.get(el.bloc(p), 0) + s["total"]
    overhang = {p: won[p] - entitlement.get(p, 0) for p in won
                if p in qualified and won[p] > entitlement.get(p, 0)}
    assert house == seats.TOTAL_SEATS + sum(overhang.values())
    return {"house": house, "majority": house // 2 + 1, "overhang_by_party": overhang, "seats": party_seats,
            "blocs": blocs, "qualified": sorted(qualified)}


class Summary:
    """An election's national totals, from e9_part1.csv: party votes, and electorates and seats won. For the
    elections before 2017, which have no XML feed. Has what result() and main() use of fixes.Election."""

    def __init__(self, election):
        self.names = PartyNames()
        self.blocs = BLOCS[election]
        self.updated = "(unknown)"  # not in the file
        self.votes, self.won, self.other, self.expected = {}, {}, 0, {}
        section, totals = None, []
        with open(summary_file(election), newline="", encoding="utf-8-sig") as f:
            for row in csv.reader(f):
                if len(row) == 1:
                    section = row[0]
                elif section == "Registered Parties with List":
                    p = self.names.party_id(election, row[0])
                    self.votes[p] = int(row[2])
                    if int(row[5]):
                        self.won[p] = int(row[5])
                elif section == "State of the Parties":
                    if row[0]:
                        self.expected[self.names.party_id(election, row[0])] = tuple(int(x) for x in row[2:])
                    else:
                        self.expected_total = tuple(int(x) for x in row[2:])
                elif section == "Unregistered Parties" and not row[0]:  # the totals follow the last party
                    totals.append(row)
                elif section in ("Registered Parties, no List", "Unregistered Parties"):  # and independents
                    self.other += int(row[5])
        # The totals: seats, valid votes, informal votes.
        assert int(totals[0][6]) == sum(self.won.values()) + self.other
        assert int(totals[1][3]) == sum(self.votes.values())

    def bloc(self, pid):
        return next((b for b, parties in self.blocs.items() if pid in parties), "other")

    def check_actual(self, actual):
        """The actual allocation must match the file's seats (list, electorate, total)."""
        got = {p: (s["list"], s["electorate"], s["total"]) for p, s in actual["seats"].items()}
        if got != self.expected or actual["house"] != self.expected_total[2]:
            raise AssertionError("got {0}, the summary has {1}".format(got, self.expected))


def summary_file(election):
    return os.path.join("data", "elections", election, "raw", "csv", "e9_part1.csv")


def main(election):
    if os.path.exists(summary_file(election)):
        el = Summary(election)
        votes, won, other = el.votes, el.won, el.other
        actual = result(el, votes, won, other)
        el.check_actual(actual)
    else:
        el = Election(election)
        votes, won, other = actual_inputs(el)
        actual = result(el, votes, won, other)
        check_actual(el, actual)
    el.names.write_site_table()

    data = {"election": election, "updated": el.updated, "blocs": el.blocs, "votes": votes, "won": won,
            "other": other}
    fixtures = {"actual": actual, "settings": [
        {"tenths": t, "coattailing": c} | result(el, votes, won, other, t / 1000, c)
        for c in (True, False) for t in TENTHS]}
    for path, content in ((("src", "lib", "data"), data), (("tests", "fixtures"), fixtures)):
        d = os.path.join(SITEDIR, *path)
        os.makedirs(d, exist_ok=True)
        with open(os.path.join(d, election + ".json"), "w", encoding="utf-8") as f:
            json.dump(content, f, ensure_ascii=False, separators=(",", ":"))

    print(election)
    for c in (True, False):
        previous = None
        for t in TENTHS:
            r = result(el, votes, won, other, t / 1000, c)
            if r["seats"] != previous:
                print("  {0:4.1f}% {1:<14} {2} seats, overhang {3}: {4}".format(
                    t / 10, "coattailing" if c else "no coattailing", r["house"], sum(r["overhang_by_party"].values()),
                    ", ".join("{0} {1}".format(p, s["total"])
                              for p, s in sorted(r["seats"].items(), key=lambda x: -x[1]["total"]))))
                previous = r["seats"]


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("elections", nargs="+", metavar="election", help="directory name in data/elections/, e.g. 2026")
    for e in parser.parse_args().elections:
        main(e)
