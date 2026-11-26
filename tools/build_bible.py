#!/usr/bin/env python3
"""Build offline Bible reader bundles under data/bible/ for Pad van Genade.

Outputs:
  data/bible/index.json        Metadata, sources, totals, and all 66 books.
  data/bible/{slug}.json       66 minified per-book chapter/verse bundles
                               combining Afrikaans (1933/1953) and English (BSB).

Run:  python tools/build_bible.py
"""

import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import verses  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
OUT_DIR = os.path.join(ROOT, "data", "bible")


def main():
    os.makedirs(OUT_DIR, exist_ok=True)

    aov_all = verses._load_aov()  # noqa: SLF001
    bsb_all = verses._load_bsb()  # noqa: SLF001

    books_index = []
    total_chapters = 0
    total_af_verses = 0
    total_en_verses = 0

    ordered_books = sorted(verses.BOOKS.items(), key=lambda item: item[1][0])
    for slug, (nr, _) in ordered_books:
        af_book = aov_all[slug]
        en_book = bsb_all[slug]

        all_chs = sorted(set(af_book.keys()) | set(en_book.keys()))
        if set(af_book.keys()) != set(en_book.keys()):
            raise ValueError(
                f"Chapter mismatch in {slug}: AF={sorted(af_book.keys())} EN={sorted(en_book.keys())}"
            )

        chapters_out = {}
        book_af_verses = 0
        book_en_verses = 0

        for ch_num in all_chs:
            af_vs_map = af_book[ch_num]
            en_vs_map = en_book[ch_num]
            af_list = [[v, af_vs_map[v]] for v in sorted(af_vs_map.keys())]
            en_list = [[v, en_vs_map[v]] for v in sorted(en_vs_map.keys())]
            book_af_verses += len(af_list)
            book_en_verses += len(en_list)
            chapters_out[str(ch_num)] = {
                "af": af_list,
                "en": en_list,
            }

        book_bundle = {
            "slug": slug,
            "nr": nr,
            "af": verses.NAMES_AF[slug],
            "en": verses.NAMES_EN[slug],
            "chapters": chapters_out,
        }
        book_path = os.path.join(OUT_DIR, f"{slug}.json")
        with open(book_path, "w", encoding="utf-8") as fh:
            json.dump(book_bundle, fh, ensure_ascii=False, separators=(",", ":"))

        total_chapters += len(all_chs)
        total_af_verses += book_af_verses
        total_en_verses += book_en_verses

        books_index.append(
            {
                "slug": slug,
                "nr": nr,
                "testament": "ot" if nr <= 39 else "nt",
                "af": verses.NAMES_AF[slug],
                "en": verses.NAMES_EN[slug],
                "chapters": len(all_chs),
                "afVerses": book_af_verses,
                "enVerses": book_en_verses,
            }
        )

    index_bundle = {
        "version": 1,
        "sources": verses.SOURCES,
        "totals": {
            "books": len(books_index),
            "chapters": total_chapters,
            "afVerses": total_af_verses,
            "enVerses": total_en_verses,
        },
        "books": books_index,
    }
    index_path = os.path.join(OUT_DIR, "index.json")
    with open(index_path, "w", encoding="utf-8") as fh:
        json.dump(index_bundle, fh, ensure_ascii=False, separators=(",", ":"))

    total_bytes = sum(
        os.path.getsize(os.path.join(OUT_DIR, fn))
        for fn in os.listdir(OUT_DIR)
        if fn.endswith(".json")
    )
    print(
        f"wrote {OUT_DIR}: {len(books_index)} books, {total_chapters} chapters, "
        f"afVerses={total_af_verses}, enVerses={total_en_verses} "
        f"({total_bytes:,} bytes / {total_bytes / (1024 * 1024):.2f} MiB)"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
