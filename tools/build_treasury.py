#!/usr/bin/env python3
"""Build data/treasury.json — Topical Scripture Promises Treasury for Pad van Genade.

Reads tools/treasury.src.json, resolves every Scripture passage through
tools/verses.fetch_passage (1933/1953 Afrikaans + BSB), validates moods,
uniqueness, HTML-cleanliness, and AF/EN length ratios, and writes data/treasury.json.

Run:  python tools/build_treasury.py
"""

import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import verses  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SRC = os.path.join(HERE, "treasury.src.json")
OUT = os.path.join(ROOT, "data", "treasury.json")

VALID_MOODS = {
    "angs", "rou", "skuld", "eensaam", "druk", "onveilig", "twyfel", "moeg",
}
HTML_RE = re.compile(r"<[^>]+>|&#?\w+;")


def resolve_passage_spec(p):
    """Resolve a passage dict supporting optional vsEnd and AF coordinate overrides."""
    return verses.fetch_passage(
        p["book"],
        int(p["ch"]),
        int(p["vs"]),
        vs_end=p.get("vsEnd"),
        af_ch=p.get("afCh"),
        af_vs=p.get("afVs"),
        af_vs_end=p.get("afVsEnd"),
    )


def main():
    with open(SRC, encoding="utf-8") as fh:
        src = json.load(fh)

    out_collections = []
    seen_slugs = set()
    errors = []
    total_passages = 0

    for col in src.get("collections", []):
        slug = col["slug"]
        cid = col.get("id", slug)
        if slug in seen_slugs:
            errors.append(f"treasury: duplicate collection slug '{slug}'")
            continue
        seen_slugs.add(slug)

        moods = col.get("moods", [])
        bad_moods = [m for m in moods if m not in VALID_MOODS]
        if bad_moods:
            errors.append(f"treasury '{slug}': unknown moods {bad_moods}")
            continue

        passages = []
        seen_coords = set()
        for idx, p in enumerate(col.get("passages", [])):
            book, ch, vs = p["book"], int(p["ch"]), int(p["vs"])
            vs_end = p.get("vsEnd")
            coord = (book, ch, vs, int(vs_end) if vs_end is not None else None)
            if coord in seen_coords:
                errors.append(f"treasury '{slug}'[{idx}]: duplicate passage {coord}")
                continue
            seen_coords.add(coord)

            try:
                text = resolve_passage_spec(p)
            except Exception as exc:  # noqa: BLE001
                errors.append(f"treasury '{slug}'[{idx}] {book} {ch}:{vs} -> {exc}")
                continue

            if not text["af"] or not text["en"]:
                errors.append(f"treasury '{slug}'[{idx}]: empty text")
                continue
            if HTML_RE.search(text["af"]) or HTML_RE.search(text["en"]):
                errors.append(f"treasury '{slug}'[{idx}]: HTML artifact in resolved text")
                continue

            ratio = len(text["af"]) / max(len(text["en"]), 1)
            if ratio < 0.45 or ratio > 2.2:
                errors.append(
                    f"treasury '{slug}'[{idx}] ({text['ref_af']} | {text['ref_en']}): "
                    f"abnormal AF/EN ratio={ratio:.2f}"
                )
                continue

            passages.append(
                {
                    "field": p["field"],
                    "af": {"ref": text["ref_af"], "text": text["af"]},
                    "en": {"ref": text["ref_en"], "text": text["en"]},
                    "loc": text["loc"],
                }
            )
            total_passages += 1

        if not passages:
            errors.append(f"treasury '{slug}': no passages resolved")
            continue

        out_collections.append(
            {
                "id": cid,
                "slug": slug,
                "title": col["title"],
                "subtitle": col["subtitle"],
                "intro": col["intro"],
                "moods": moods,
                "passages": passages,
            }
        )

    if errors:
        print("BUILD FAILED - treasury errors:", file=sys.stderr)
        for e in errors:
            print("  " + e, file=sys.stderr)
        return 1

    bundle = {
        "version": 1,
        "sources": verses.SOURCES,
        "collections": out_collections,
    }

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as fh:
        json.dump(bundle, fh, ensure_ascii=False, indent=1)

    print(
        f"wrote {OUT} ({len(out_collections)} collections, {total_passages} verified passages)"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
