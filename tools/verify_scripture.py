#!/usr/bin/env python3
"""Independent Scripture integrity verifier for Pad van Genade.

Loads tools/cache/aov.json and tools/cache/bsb-books.json directly (without
importing tools/verses.py) and verifies:
  1. Every verse in data/bible/*.json (66 books, 1,189 chapters) matches the raw
     source JSON verbatim (with whitespace normalized identically).
  2. Every passage in data/content.json, data/daily.json, data/journeys.json,
     data/prayers.json, and (when present) data/treasury.json matches the exact
     reconstructed verbatim text from aov.json and bsb-books.json.
  3. Zero HTML artifacts, zero empty texts, and flags abnormal AF/EN length
     ratios (< 0.45 or > 2.2) for editorial/alignment inspection.
  4. Reports daily.json uniqueness (--strict-daily enforces 365 distinct entries
     and requires loc + exact match on daily.json).

Run:  python tools/verify_scripture.py [--strict-daily]
"""

import argparse
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
CACHE = os.path.join(HERE, "cache")
DATA = os.path.join(ROOT, "data")
BIBLE_DIR = os.path.join(DATA, "bible")

SLUGS = [
    "gen", "exo", "lev", "num", "deu", "jos", "jdg", "rut", "1sa", "2sa",
    "1ki", "2ki", "1ch", "2ch", "ezr", "neh", "est", "job", "psa", "pro",
    "ecc", "sng", "isa", "jer", "lam", "ezk", "dan", "hos", "jol", "amo",
    "oba", "jon", "mic", "nam", "hab", "zep", "hag", "zec", "mal", "mat",
    "mrk", "luk", "jhn", "act", "rom", "1co", "2co", "gal", "eph", "php",
    "col", "1th", "2th", "1ti", "2ti", "tit", "phm", "heb", "jas", "1pe",
    "2pe", "1jn", "2jn", "3jn", "jud", "rev",
]

HTML_RE = re.compile(r"<[^>]+>|&#?\w+;")


def norm(text):
    return re.sub(r"\s+", " ", text).strip()


def load_raw_sources():
    with open(os.path.join(CACHE, "aov.json"), encoding="utf-8") as fh:
        aov_raw = json.load(fh)
    with open(os.path.join(CACHE, "bsb-books.json"), encoding="utf-8") as fh:
        bsb_raw = json.load(fh)

    by_nr = {int(b["nr"]): b for b in aov_raw["books"]}
    af = {}
    en = {}
    for idx, slug in enumerate(SLUGS):
        nr = idx + 1
        af_book = {}
        for c in by_nr[nr]["chapters"]:
            af_book[int(c["chapter"])] = {
                int(v["verse"]): norm(v["text"])
                for v in c["verses"]
            }
        af[slug] = af_book

        en_book = {}
        for ch_k, vs_map in bsb_raw[idx].items():
            en_book[int(ch_k)] = {
                int(vk): norm(vt)
                for vk, vt in vs_map.items()
            }
        en[slug] = en_book
    return af, en


def verify_bible_files(af_raw, en_raw, errors, flags):
    index_path = os.path.join(BIBLE_DIR, "index.json")
    if not os.path.exists(index_path):
        errors.append(f"Missing {index_path}")
        return

    with open(index_path, encoding="utf-8") as fh:
        idx_data = json.load(fh)

    books = idx_data.get("books", [])
    if len(books) != 66:
        errors.append(f"data/bible/index.json expected 66 books, got {len(books)}")

    tot_ch = 0
    tot_af = 0
    tot_en = 0
    for slug in SLUGS:
        p = os.path.join(BIBLE_DIR, f"{slug}.json")
        if not os.path.exists(p):
            errors.append(f"Missing {p}")
            continue
        with open(p, encoding="utf-8") as fh:
            bdata = json.load(fh)

        if bdata.get("slug") != slug:
            errors.append(f"{p}: slug mismatch {bdata.get('slug')} != {slug}")

        chs = bdata.get("chapters", {})
        if set(int(k) for k in chs.keys()) != set(af_raw[slug].keys()):
            errors.append(f"{p}: chapter set mismatch")
            continue

        for ch_str, ch_obj in chs.items():
            ch = int(ch_str)
            tot_ch += 1
            af_pairs = ch_obj.get("af", [])
            en_pairs = ch_obj.get("en", [])

            af_expected = [[v, af_raw[slug][ch][v]] for v in sorted(af_raw[slug][ch].keys())]
            en_expected = [[v, en_raw[slug][ch][v]] for v in sorted(en_raw[slug][ch].keys())]

            if af_pairs != af_expected:
                errors.append(f"{slug} {ch}: AF verse list differs from raw aov.json")
            if en_pairs != en_expected:
                errors.append(f"{slug} {ch}: EN verse list differs from raw bsb-books.json")

            for v, txt in af_pairs:
                if not txt:
                    errors.append(f"{slug} {ch}:{v}: empty AF text in bible file")
                if HTML_RE.search(txt):
                    errors.append(f"{slug} {ch}:{v}: HTML artifact in AF text: {txt[:60]}")
            for v, txt in en_pairs:
                if HTML_RE.search(txt):
                    errors.append(f"{slug} {ch}:{v}: HTML artifact in EN text: {txt[:60]}")

            tot_af += len(af_pairs)
            tot_en += len(en_pairs)

    totals = idx_data.get("totals", {})
    if totals.get("chapters") != tot_ch or totals.get("afVerses") != tot_af or totals.get("enVerses") != tot_en:
        errors.append(
            f"index.json totals mismatch: got {totals}, "
            f"actual ch={tot_ch} af={tot_af} en={tot_en}"
        )


def reconstruct_from_loc(loc, af_raw, en_raw):
    slug = loc["book"]
    ch = int(loc["ch"])
    vs = int(loc["vs"])
    vs_end = int(loc["vsEnd"]) if loc.get("vsEnd") is not None else vs
    af_ch = int(loc.get("afCh", ch))
    af_vs = int(loc.get("afVs", vs))
    af_vs_end = int(loc["afVsEnd"]) if loc.get("afVsEnd") is not None else af_vs

    en_text = " ".join(
        en_raw[slug][ch][v]
        for v in range(vs, vs_end + 1)
        if en_raw[slug][ch].get(v)
    )
    af_text = " ".join(
        af_raw[slug][af_ch][v]
        for v in range(af_vs, af_vs_end + 1)
    )
    return af_text, en_text


def check_passage(label, p, af_raw, en_raw, errors, flags, require_loc=True):
    af_obj = p.get("af", {})
    en_obj = p.get("en", {})
    af_txt = af_obj.get("text", "")
    en_txt = en_obj.get("text", "")

    if not af_txt or not en_txt:
        errors.append(f"{label}: empty passage text")
        return
    if HTML_RE.search(af_txt) or HTML_RE.search(en_txt):
        errors.append(f"{label}: HTML artifact in passage text")

    ratio = len(af_txt) / max(len(en_txt), 1)
    if ratio < 0.45 or ratio > 2.2:
        flags.append(
            f"{label} ({af_obj.get('ref')} | {en_obj.get('ref')}): "
            f"AF/EN ratio={ratio:.2f} (af_len={len(af_txt)}, en_len={len(en_txt)})"
        )

    loc = p.get("loc")
    if not loc:
        if require_loc:
            errors.append(f"{label}: missing loc metadata")
        return

    exp_af, exp_en = reconstruct_from_loc(loc, af_raw, en_raw)
    if af_txt != exp_af:
        errors.append(
            f"{label}: AF text mismatch vs aov.json at {loc}: "
            f"got {af_txt[:60]!r} != expected {exp_af[:60]!r}"
        )
    if en_txt != exp_en:
        errors.append(
            f"{label}: EN text mismatch vs bsb-books.json at {loc}: "
            f"got {en_txt[:60]!r} != expected {exp_en[:60]!r}"
        )


def verify_bundles(af_raw, en_raw, errors, warnings, flags, strict_daily=False):
    # 1. data/content.json
    content_path = os.path.join(DATA, "content.json")
    with open(content_path, encoding="utf-8") as fh:
        content = json.load(fh)
    content_count = 0
    for t in content.get("topics", []):
        for idx, p in enumerate(t.get("passages", [])):
            content_count += 1
            check_passage(f"content:{t['slug']}[{idx}]", p, af_raw, en_raw, errors, flags, require_loc=True)

    # 2. data/journeys.json
    journeys_path = os.path.join(DATA, "journeys.json")
    with open(journeys_path, encoding="utf-8") as fh:
        journeys = json.load(fh)
    journeys_count = 0
    for j in journeys.get("journeys", []):
        for d in j.get("days", []):
            journeys_count += 1
            check_passage(
                f"journey:{j['slug']}:d{d['day']}",
                d["passage"],
                af_raw,
                en_raw,
                errors,
                flags,
                require_loc=True,
            )

    # 3. data/prayers.json
    prayers_path = os.path.join(DATA, "prayers.json")
    with open(prayers_path, encoding="utf-8") as fh:
        prayers = json.load(fh)
    prayers_ref_count = 0
    breath_count = 0
    for pr in prayers.get("prayers", []):
        if pr.get("ref"):
            prayers_ref_count += 1
            loc = pr.get("loc")
            if not loc:
                errors.append(f"prayer:{pr['id']}: missing loc metadata")
            else:
                slug = loc["book"]
                ch = int(loc["ch"])
                vs = int(loc["vs"])
                af_ch = int(loc.get("afCh", ch))
                af_vs = int(loc.get("afVs", vs))
                if vs not in en_raw[slug][ch] or not en_raw[slug][ch][vs]:
                    errors.append(f"prayer:{pr['id']}: EN ref {loc} missing/empty in BSB")
                if af_vs not in af_raw[slug][af_ch] or not af_raw[slug][af_ch][af_vs]:
                    errors.append(f"prayer:{pr['id']}: AF ref {loc} missing/empty in AOV")
    for bp in prayers.get("breathPrayers", []):
        breath_count += 1
        check_passage(
            f"breath:{bp['id']}",
            bp["passage"],
            af_raw,
            en_raw,
            errors,
            flags,
            require_loc=True,
        )

    # 4. data/daily.json
    daily_path = os.path.join(DATA, "daily.json")
    with open(daily_path, encoding="utf-8") as fh:
        daily = json.load(fh)
    entries = daily.get("entries", [])
    distinct_refs = set()
    daily_missing_loc = 0
    for i, entry in enumerate(entries):
        distinct_refs.add((entry["en"]["ref"], entry["af"]["ref"]))
        if entry.get("loc"):
            check_passage(f"daily[{i}]", entry, af_raw, en_raw, errors, flags, require_loc=True)
        else:
            daily_missing_loc += 1
            if strict_daily:
                errors.append(f"daily[{i}]: missing loc metadata")
            else:
                check_passage(f"daily[{i}]", entry, af_raw, en_raw, errors, flags, require_loc=False)

    if daily_missing_loc and not strict_daily:
        warnings.append(
            f"data/daily.json: {daily_missing_loc}/{len(entries)} entries lack 'loc' "
            f"(awaiting @scripture-curator Wave B update to tools/build_daily.py)"
        )
    if len(distinct_refs) < len(entries):
        msg = f"data/daily.json uniqueness: {len(distinct_refs)} distinct / {len(entries)} total entries"
        if strict_daily:
            errors.append(msg)
        else:
            warnings.append(msg)

    # 5. data/treasury.json (optional until Wave B)
    treasury_path = os.path.join(DATA, "treasury.json")
    treasury_count = 0
    if os.path.exists(treasury_path):
        with open(treasury_path, encoding="utf-8") as fh:
            treasury = json.load(fh)
        collections = treasury.get("collections") if isinstance(treasury, dict) else None
        if collections is not None:
            for col in collections:
                cid = col.get("id", col.get("slug", "unknown"))
                for idx, item in enumerate(col.get("passages", [])):
                    treasury_count += 1
                    check_passage(
                        f"treasury:{cid}[{idx}]",
                        item,
                        af_raw,
                        en_raw,
                        errors,
                        flags,
                        require_loc=True,
                    )
        else:
            items = treasury if isinstance(treasury, list) else treasury.get("items", treasury.get("verses", []))
            for idx, item in enumerate(items):
                treasury_count += 1
                check_passage(f"treasury[{idx}]", item, af_raw, en_raw, errors, flags, require_loc=True)

    return {
        "content": content_count,
        "journeys": journeys_count,
        "prayers_ref": prayers_ref_count,
        "breath": breath_count,
        "daily_total": len(entries),
        "daily_distinct": len(distinct_refs),
        "treasury": treasury_count,
    }


def main():
    parser = argparse.ArgumentParser(description="Verify Pad van Genade Scripture integrity.")
    parser.add_argument(
        "--strict-daily",
        action="store_true",
        help="Fail if data/daily.json lacks loc metadata or has fewer distinct entries than total.",
    )
    args = parser.parse_args()

    af_raw, en_raw = load_raw_sources()
    errors = []
    warnings = []
    flags = []

    verify_bible_files(af_raw, en_raw, errors, flags)
    counts = verify_bundles(af_raw, en_raw, errors, warnings, flags, strict_daily=args.strict_daily)

    print("=== verify_scripture.py SUMMARY ===")
    print(f"Verified counts: {counts}")
    if warnings:
        print(f"Warnings ({len(warnings)}):")
        for w in warnings:
            print(f"  [WARN] {w}")
    if flags:
        print(f"Ratio / alignment flags ({len(flags)}):")
        for f in flags:
            print(f"  [FLAG] {f}")
    if errors:
        print(f"ERRORS ({len(errors)}):", file=sys.stderr)
        for e in errors[:50]:
            print(f"  [ERR] {e}", file=sys.stderr)
        if len(errors) > 50:
            print(f"  ... and {len(errors) - 50} more errors", file=sys.stderr)
        return 1

    print("PASS: All Bible files and loc-resolved passages match raw sources character-for-character.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
