#!/usr/bin/env python3
"""Build data/journeys.json and data/prayers.json for Pad van Genade.

Reads tools/journeys.src.json and tools/prayers.src.json, resolves every
Scripture passage and reference via tools/verses.py (1933/1953 Afrikaans + BSB),
and fails loudly on any missing or invalid verse.

Run:  python tools/build_extras.py
"""

import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import verses  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
JOURNEYS_SRC = os.path.join(HERE, "journeys.src.json")
PRAYERS_SRC = os.path.join(HERE, "prayers.src.json")
JOURNEYS_OUT = os.path.join(ROOT, "data", "journeys.json")
PRAYERS_OUT = os.path.join(ROOT, "data", "prayers.json")

VALID_MOODS = {
    "angs", "rou", "skuld", "eensaam", "druk", "onveilig", "twyfel", "moeg",
}


def resolve_passage_spec(p):
    """Resolve a passage/ref spec supporting optional vsEnd and AF coordinate overrides."""
    return verses.fetch_passage(
        p["book"],
        int(p["ch"]),
        int(p["vs"]),
        vs_end=p.get("vsEnd"),
        af_ch=p.get("afCh"),
        af_vs=p.get("afVs"),
        af_vs_end=p.get("afVsEnd"),
    )


def build_journeys(errors):
    with open(JOURNEYS_SRC, encoding="utf-8") as fh:
        src = json.load(fh)

    out_journeys = []
    seen_slugs = set()
    total_days = 0

    for j in src["journeys"]:
        slug = j["slug"]
        if slug in seen_slugs:
            errors.append(f"journeys: duplicate slug '{slug}'")
            continue
        seen_slugs.add(slug)

        bad_moods = [m for m in j.get("moods", []) if m not in VALID_MOODS]
        if bad_moods:
            errors.append(f"journey '{slug}': unknown moods {bad_moods}")
            continue

        out_days = []
        for d in j["days"]:
            p = d["passage"]
            book, ch, vs = p["book"], int(p["ch"]), int(p["vs"])
            try:
                text = resolve_passage_spec(p)
            except Exception as exc:  # noqa: BLE001
                errors.append(f"journey '{slug}' day {d['day']}: {book} {ch}:{vs} -> {exc}")
                continue
            day_obj = {
                "day": int(d["day"]),
                "title": d["title"],
                "passage": {
                    "field": p["field"],
                    "af": {"ref": text["ref_af"], "text": text["af"]},
                    "en": {"ref": text["ref_en"], "text": text["en"]},
                    "loc": text["loc"],
                },
                "reflect": d["reflect"],
                "prayer": d["prayer"],
                "step": d["step"],
            }
            if d.get("topicSlug"):
                day_obj["topicSlug"] = d["topicSlug"]
            out_days.append(day_obj)
            total_days += 1

        out_journeys.append(
            {
                "id": j.get("id", slug),
                "slug": slug,
                "title": j["title"],
                "summary": j["summary"],
                "daysCount": len(out_days),
                "hero": j.get("hero", "karoo-sunrise"),
                "moods": j.get("moods", []),
                "days": out_days,
            }
        )

    return {"version": 1, "sources": verses.SOURCES, "journeys": out_journeys}, total_days


def build_prayers(errors):
    with open(PRAYERS_SRC, encoding="utf-8") as fh:
        src = json.load(fh)

    categories = [
        {"id": c["id"], "af": c["af"], "en": c["en"]}
        for c in src["categories"]
    ]
    cat_ids = {c["id"] for c in categories}

    out_prayers = []
    seen_ids = set()
    for p in src["prayers"]:
        pid = p["id"]
        if pid in seen_ids:
            errors.append(f"prayers: duplicate id '{pid}'")
            continue
        seen_ids.add(pid)
        if p["category"] not in cat_ids:
            errors.append(f"prayer '{pid}': unknown category '{p['category']}'")
            continue
        bad_moods = [m for m in p.get("moods", []) if m not in VALID_MOODS]
        if bad_moods:
            errors.append(f"prayer '{pid}': unknown moods {bad_moods}")
            continue

        ref_spec = p.get("ref")
        ref_out = None
        loc_out = None
        if ref_spec:
            book, ch, vs = ref_spec["book"], int(ref_spec["ch"]), int(ref_spec["vs"])
            try:
                text = resolve_passage_spec(ref_spec)
                ref_out = {"af": text["ref_af"], "en": text["ref_en"]}
                loc_out = text["loc"]
            except Exception as exc:  # noqa: BLE001
                errors.append(f"prayer '{pid}' ref: {book} {ch}:{vs} -> {exc}")
                continue

        prayer_obj = {
            "id": pid,
            "category": p["category"],
            "moods": p.get("moods", []),
            "title": p["title"],
            "subtitle": p["subtitle"],
            "text": p["text"],
        }
        if ref_out:
            prayer_obj["ref"] = ref_out
            prayer_obj["loc"] = loc_out
        if p.get("topicSlug"):
            prayer_obj["topicSlug"] = p["topicSlug"]
        out_prayers.append(prayer_obj)

    out_breath = []
    seen_breath = set()
    for bp in src["breathPrayers"]:
        bid = bp["id"]
        if bid in seen_breath:
            errors.append(f"breathPrayers: duplicate id '{bid}'")
            continue
        seen_breath.add(bid)

        p = bp["passage"]
        book, ch, vs = p["book"], int(p["ch"]), int(p["vs"])
        try:
            text = resolve_passage_spec(p)
        except Exception as exc:  # noqa: BLE001
            errors.append(f"breathPrayer '{bid}': {book} {ch}:{vs} -> {exc}")
            continue

        out_breath.append(
            {
                "id": bid,
                "title": bp["title"],
                "inhale": bp["inhale"],
                "exhale": bp["exhale"],
                "passage": {
                    "field": p["field"],
                    "af": {"ref": text["ref_af"], "text": text["af"]},
                    "en": {"ref": text["ref_en"], "text": text["en"]},
                    "loc": text["loc"],
                },
            }
        )

    return {
        "version": 1,
        "sources": verses.SOURCES,
        "categories": categories,
        "prayers": out_prayers,
        "breathPrayers": out_breath,
    }


def main():
    errors = []
    journeys_bundle, total_days = build_journeys(errors)
    prayers_bundle = build_prayers(errors)

    if errors:
        print("BUILD FAILED - unresolved references or validation errors:", file=sys.stderr)
        for e in errors:
            print("  " + e, file=sys.stderr)
        return 1

    with open(JOURNEYS_OUT, "w", encoding="utf-8") as fh:
        json.dump(journeys_bundle, fh, ensure_ascii=False, indent=1)
    print(f"wrote {JOURNEYS_OUT} ({len(journeys_bundle['journeys'])} journeys, {total_days} days)")

    with open(PRAYERS_OUT, "w", encoding="utf-8") as fh:
        json.dump(prayers_bundle, fh, ensure_ascii=False, indent=1)
    print(
        f"wrote {PRAYERS_OUT} ({len(prayers_bundle['categories'])} categories, "
        f"{len(prayers_bundle['prayers'])} prayers, {len(prayers_bundle['breathPrayers'])} breath prayers)"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
