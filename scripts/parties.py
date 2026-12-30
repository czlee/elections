"""Links parties across elections using party_names.toml.

party_names.toml has one table per party, keyed by a stable party_id, with a
short_name for display. Under it, each election year gives the name (or list
of names) the party appears under in that election's data, and `part_of`
gives, for each year, the party_id of an umbrella party whose votes included
this party's (e.g. Vision New Zealand was part of Freedoms NZ in 2023).

The optional plural, prose_name, adjective and former keys are for the sites' running text
(write_site_table() exports them, with short_name, for the sites to look up by
party_id).

Every name in the data must be in the file, so a new election makes you decide
explicitly how its parties link to earlier ones.
"""
import json
import os
import re
import tomllib
from collections import Counter

PARTY_NAMES_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "party_names.toml")
SITE_TABLE_FILE = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
                               "sites", "common", "data", "parties.json")


class PartyNames:

    def __init__(self, filename=PARTY_NAMES_FILE):
        self.filename = filename
        self.ids = {}       # (election, name) -> party_id
        self.part_of = {}   # (election, party_id) -> umbrella party_id
        self.short_names = {}  # party_id -> short name, for display
        self.plural = set()    # party_ids whose short name is plural ("Greens")
        self.prose_names = {}  # party_id -> name in running text, if not the short name ("the Greens")
        self.adjectives = {}   # party_id -> name before a noun, if not the short name ("a Green hold")
        self.former = {}       # party_id -> [{"years", "short", and "plural"/"prose"/"adjective" if set}]
        with open(filename, "rb") as f:
            data = tomllib.load(f)
        for party_id, entry in data.items():
            if "short_name" not in entry:
                raise ValueError("{0}: no short_name in {1}".format(party_id, filename))
            for key, value in entry.items():
                if key == "short_name":
                    self.short_names[party_id] = value
                elif key == "plural":
                    if value is not True:
                        raise ValueError("{0}: plural must be true if given, in {1}".format(party_id, filename))
                    self.plural.add(party_id)
                elif key == "prose_name":
                    self.prose_names[party_id] = value
                elif key == "adjective":
                    self.adjectives[party_id] = value
                elif key == "former":
                    self.former[party_id] = [self._former(party_id, names) for names in value]
                    years = [y for names in self.former[party_id] for y in names["years"]]
                    if len(set(years)) != len(years):
                        raise ValueError("{0}: a year is listed twice under former, in {1}".format(party_id, filename))
                elif key == "part_of":
                    for election, umbrella in value.items():
                        if umbrella not in data:
                            raise ValueError("{0}: unknown part_of party {1!r}".format(party_id, umbrella))
                        self.part_of[(election, party_id)] = umbrella
                elif re.fullmatch(r"\d{4}", key):
                    for name in [value] if isinstance(value, str) else value:
                        if (key, name) in self.ids:
                            raise ValueError("{0!r} ({1}) is listed under both {2} and {3}".format(
                                name, key, self.ids[(key, name)], party_id))
                        self.ids[(key, name)] = party_id
                else:
                    raise ValueError("{0}: unknown key {1!r} in {2}".format(party_id, key, filename))

    def _former(self, party_id, names):
        """One of a party's former names, as the sites' table has it."""
        keys = {"years": "years", "short_name": "short", "plural": "plural", "prose_name": "prose",
                "adjective": "adjective"}
        if not {"years", "short_name"} <= set(names) <= set(keys):
            raise ValueError("{0}: a former name needs years and short_name, and can only have {1}, in {2}".format(
                party_id, ", ".join(keys), self.filename))
        return {keys[k]: names[k] for k in keys if k in names}

    def party_id(self, election, name):
        try:
            return self.ids[(election, name)]
        except KeyError:
            raise KeyError("{0!r} ({1}) isn't in {2}".format(name, election, self.filename)) from None

    def to_ids(self, election, totals):
        """Converts {name: votes} to {party_id: votes}."""
        result = Counter()
        for name, votes in totals.items():
            result[self.party_id(election, name)] += votes
        return result

    def counterpart(self, party_id, election, totals):
        """Returns the party_id in `election` to compare `party_id` with: itself
        if it has votes in `totals` (that election's {party_id: votes}), else
        the umbrella party it was part of, else None."""
        if party_id in totals:
            return party_id
        umbrella = self.part_of.get((election, party_id))
        if umbrella in totals:
            return umbrella
        return None

    def site_table(self):
        """{party_id: {"short", and "plural"/"prose"/"adjective"/"former" if set}}, for the sites to look names up by id."""
        table = {}
        for party_id in sorted(self.short_names):
            entry = {"short": self.short_names[party_id]}
            if party_id in self.plural:
                entry["plural"] = True
            if party_id in self.prose_names:
                entry["prose"] = self.prose_names[party_id]
            if party_id in self.adjectives:
                entry["adjective"] = self.adjectives[party_id]
            if party_id in self.former:
                entry["former"] = self.former[party_id]
            table[party_id] = entry
        return table

    def write_site_table(self, filename=SITE_TABLE_FILE):
        """Writes site_table() as sites/common/data/parties.json. Every site export calls this, so the
        sites' names can't fall behind party_names.toml."""
        table = self.site_table()
        with open(filename, "w", encoding="utf-8") as f:  # one party per line
            f.write("{\n" + ",\n".join(" {0}: {1}".format(json.dumps(k), json.dumps(v, ensure_ascii=False))
                                          for k, v in table.items()) + "\n}\n")


if __name__ == "__main__":
    # python3 scripts/parties.py: rewrite sites/common/data/parties.json after editing party_names.toml.
    PartyNames().write_site_table()
    print("wrote", os.path.relpath(SITE_TABLE_FILE))
