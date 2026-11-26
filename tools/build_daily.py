#!/usr/bin/env python3
"""Build data/daily.json — a year of readings for the Today screen.

Picks well-known passages for comfort, courage and honest struggle. Text is
resolved from the same two public-domain sources as everything else, so the
daily screen cannot drift out of sync with the topic library.

Run:  python3 tools/build_daily.py
"""

import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import verses  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
OUT = os.path.join(ROOT, "data", "daily.json")

# (book, chapter, verse, short label per language)
DAILY = [
    ("psa", 34, 18, {"af": "Naby die gebroke hart", "en": "Near the brokenhearted"}),
    ("jhn", 3, 16, {"af": "God se liefde", "en": "God’s love"}),
    ("php", 4, 13, {"af": "Krag in Christus", "en": "Strength in Christ"}),
    ("psa", 46, 1, {"af": "God is ons toevlug", "en": "God is our refuge"}),
    ("isa", 41, 10, {"af": "Moenie bevrees wees nie", "en": "Do not be afraid"}),
    ("rom", 8, 28, {"af": "Alles werk ten goede mee", "en": "All things work together for good"}),
    ("psa", 23, 1, {"af": "Die Here is my herder", "en": "The LORD is my shepherd"}),
    ("mat", 11, 28, {"af": "Kom na My toe", "en": "Come to me"}),
    ("eph", 2, 8, {"af": "Uit genade gered", "en": "Saved by grace"}),
    ("1co", 13, 4, {"af": "Die liefde", "en": "Love"}),
    ("psa", 51, 10, {"af": "’n Rein hart", "en": "A clean heart"}),
    ("jhn", 14, 27, {"af": "Sy vrede vir jou hart", "en": "His peace for your heart"}),
    ("pro", 3, 5, {"af": "Vertrou op die Here", "en": "Trust in the LORD"}),
    ("rom", 12, 2, {"af": "Vernuwing van jou gemoed", "en": "Renewing of your mind"}),
    ("psa", 119, 105, {"af": "U Woord is ’n lamp", "en": "Your word is a lamp"}),
    ("2ti", 1, 7, {"af": "Krag, liefde en selfbeheersing", "en": "Power, love and self-control"}),
    ("luk", 12, 34, {"af": "Waar jou skat is", "en": "Where your treasure is"}),
    ("heb", 12, 1, {"af": "Volharding in die wedloop", "en": "Endurance in the race"}),
    ("psa", 55, 22, {"af": "Werp jou sorg op die Here", "en": "Cast your burden on the LORD"}),
    ("1pe", 5, 7, {"af": "Werp al julle bekommernis op Hom", "en": "Cast all your anxiety on Him"}),
    ("mrk", 10, 27, {"af": "By God is alles moontlik", "en": "With God all is possible"}),
    ("psa", 37, 4, {"af": "Verlustig jou in die Here", "en": "Delight in the LORD"}),
    ("jhn", 8, 36, {"af": "Die Seun maak waarlik vry", "en": "The Son sets truly free"}),
    ("col", 3, 23, {"af": "Werk van harte vir die Here", "en": "Work heartily for the Lord"}),
    ("psa", 13, 1, {"af": "Hoe lank, Here?", "en": "How long, LORD?"}),
    ("gen", 15, 6, {"af": "Geloof as geregtigheid gereken", "en": "Faith credited as righteousness"}),
    ("luk", 18, 27, {"af": "Moontlik by God", "en": "Possible with God"}),
    ("1jn", 4, 19, {"af": "Hy het ons eerste liefgehad", "en": "He first loved us"}),
    ("psa", 121, 1, {"af": "My hulp kom van die Here", "en": "My help comes from the LORD"}),
    ("rom", 15, 13, {"af": "Vreugde, vrede en hoop", "en": "Joy, peace and hope"}),
    ("mat", 5, 14, {"af": "Julle is die lig van die wêreld", "en": "You are the light of the world"}),
    ("psa", 42, 11, {"af": "Hoop op God, o my siel", "en": "Put your hope in God"}),
    ("eph", 4, 32, {"af": "Vriendelik en vergewensgesind", "en": "Kind and forgiving"}),
    ("jhn", 16, 33, {"af": "Vrede midde-in verdrukking", "en": "Peace in trouble"}),
    ("pro", 22, 6, {"af": "Die pad van ’n kind", "en": "Train up a child"}),
    ("psa", 90, 12, {"af": "Leer ons ons dae tel", "en": "Teach us to number our days"}),
    ("act", 16, 31, {"af": "Glo in die Here Jesus", "en": "Believe in the Lord Jesus"}),
    ("mat", 6, 33, {"af": "Soek eers die Koninkryk", "en": "Seek first the kingdom"}),
    ("1pe", 5, 8, {"af": "Wees nugter en waaksaam", "en": "Be sober-minded and alert"}),
    ("psa", 147, 3, {"af": "Hy genees gebroke harte", "en": "He heals the brokenhearted"}),
    ("rom", 5, 8, {"af": "God bewys sy liefde aan ons", "en": "God shows His love for us"}),
    ("pro", 4, 23, {"af": "Bewaak jou hart", "en": "Guard your heart"}),
    ("jhn", 1, 5, {"af": "Die lig skyn in die duisternis", "en": "Light shines in darkness"}),
    ("gal", 5, 1, {"af": "Vas in die vryheid van Christus", "en": "Stand firm in Christ’s freedom"}),
    ("psa", 62, 5, {"af": "Wees stil tot God, my siel", "en": "Rest in God alone, my soul"}),
    ("jhn", 15, 5, {"af": "Bly in My", "en": "Remain in Me"}),
    ("psa", 103, 1, {"af": "Loof die Here, o my siel", "en": "Praise the LORD, O my soul"}),
    ("heb", 11, 1, {"af": "Vaste vertroue in geloof", "en": "Assurance of faith"}),
    ("lam", 3, 22, {"af": "Sy goedertierenheid eindig nooit", "en": "His mercies never fail"}),
    ("psa", 27, 1, {"af": "Die Here is my lig en heil", "en": "The LORD is my light"}),
    ("psa", 91, 1, {"af": "Skuil by die Allerhoogste", "en": "Shelter of the Most High"}),
    ("psa", 121, 7, {"af": "Die Here bewaar jou siel", "en": "The LORD guards your life"}),
    ("isa", 43, 1, {"af": "By jou naam geroep", "en": "Called by your name"}),
    ("isa", 43, 2, {"af": "Deur die waters gaan Hy saam", "en": "Through the waters with you"}),
    ("isa", 40, 31, {"af": "Nuwe krag vir wie wag", "en": "Renewed strength for those who wait"}),
    ("jer", 29, 11, {"af": "Gedagtes van vrede en hoop", "en": "Plans for hope and a future"}),
    ("jos", 1, 9, {"af": "Wees sterk en vol moed", "en": "Be strong and courageous"}),
    ("deu", 31, 6, {"af": "Hy sal jou nooit verlaat nie", "en": "He will never leave you"}),
    ("rom", 8, 1, {"af": "Geen veroordeling in Christus", "en": "No condemnation in Christ"}),
    ("rom", 8, 38, {"af": "Niks kan ons skei van Sy liefde", "en": "Nothing can separate us"}),
    ("2co", 1, 3, {"af": "Die God van alle vertroosting", "en": "The God of all comfort"}),
    ("2co", 4, 8, {"af": "Verdruk, maar nie radeloos nie", "en": "Hard pressed, not in despair"}),
    ("2co", 4, 16, {"af": "Innerlik dag vir dag vernuwe", "en": "Renewed day by day"}),
    ("2co", 12, 9, {"af": "My genade is vir jou genoeg", "en": "My grace is sufficient"}),
    ("gal", 6, 9, {"af": "Moenie moeg word om goed te doen", "en": "Do not grow weary of doing good"}),
    ("php", 4, 6, {"af": "Gebed en danksegging", "en": "Prayer and thanksgiving"}),
    ("php", 4, 7, {"af": "Die vrede van God bewaar julle", "en": "God’s peace guards your heart"}),
    ("heb", 4, 16, {"af": "Genade op die regte tyd", "en": "Grace to help in time of need"}),
    ("heb", 13, 5, {"af": "Ek sal jou nooit begewe nie", "en": "I will never forsake you"}),
    ("1jn", 1, 9, {"af": "Hy vergewe en reinig", "en": "He forgives and cleanses"}),
    ("rev", 21, 4, {"af": "Elke traan afgedroog", "en": "Every tear wiped away"}),
    ("mic", 6, 8, {"af": "Reg doen, liefde en nederigheid", "en": "Act justly, love mercy"}),
    ("neh", 8, 10, {"af": "Die blydskap in die Here", "en": "The joy of the LORD is your strength"}),
]


def main():
    # A year of readings (365 = 73 * 5). The 73 verses above are curated for
    # comfort, courage, and honest South African life, resolved from the two
    # public-domain sources via tools/verses.py.
    entries = []
    seen = set()
    errors = []

    total = 365
    n = len(DAILY)
    for i in range(total):
        book, ch, vs, field = DAILY[i % n]
        try:
            text = verses.fetch_verse(book, ch, vs)
        except Exception as exc:  # noqa: BLE001
            errors.append(f"{book} {ch}:{vs} -> {exc}")
            continue
        # Same shape as a topic passage in content.json, so the renderer has
        # one code path for daily and topic verses.
        entries.append(
            {
                "field": dict(field),
                "af": {"ref": text["ref_af"], "text": text["af"]},
                "en": {"ref": text["ref_en"], "text": text["en"]},
            }
        )
        seen.add((book, ch, vs))

    if errors:
        print("BUILD FAILED - unresolved references:", file=sys.stderr)
        for e in errors:
            print("  " + e, file=sys.stderr)
        return 1

    with open(OUT, "w", encoding="utf-8") as fh:
        json.dump({"entries": entries}, fh, ensure_ascii=False, indent=1)

    print(f"wrote {OUT} with {len(entries)} entries ({len(seen)} distinct verses)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
