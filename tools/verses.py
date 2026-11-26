#!/usr/bin/env python3
"""Verse and passage extraction for Pad van Genade.

Two public-domain / freely licensed full-Bible JSON sources:
  Afrikaans: Die Bybel in Afrikaans (1933/1953), via GetBible / Bybelgenootskap van Suid-Afrika.
  English:   Berean Standard Bible, CC0, via scrollmapper/bible_databases.

Both full Bibles are cached on disk under tools/cache/ (aov.json and
bsb-books.json) so builds are deterministic, offline-capable, and free of
HTML scraping or lossy text alterations.
"""

import json
import os
import re
import time
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(HERE, "cache")
os.makedirs(CACHE, exist_ok=True)

AOV_CACHE_PATH = os.path.join(CACHE, "aov.json")
BSB_CACHE_PATH = os.path.join(CACHE, "bsb-books.json")

AOV_JSON_URL = "https://api.getbible.net/v2/aov.json"
BSB_JSON_URL = (
    "https://raw.githubusercontent.com/scrollmapper/bible_databases/"
    "master/sources/en/BSB/BSB.json"
)

SOURCES = {
    "af": {
        "label": "Die Bybel in Afrikaans (1933/1953)",
        "via": "GetBible / Bybelgenootskap van Suid-Afrika",
        "url": "https://getbible.net",
    },
    "en": {
        "label": "Berean Standard Bible (CC0)",
        "via": "scrollmapper/bible_databases",
        "url": "https://github.com/scrollmapper/bible_databases",
    },
}

# slug -> (canonical book number 1..66, 0-based book index 0..65)
BOOKS = {
    "gen": (1, 0), "exo": (2, 1), "lev": (3, 2), "num": (4, 3), "deu": (5, 4),
    "jos": (6, 5), "jdg": (7, 6), "rut": (8, 7), "1sa": (9, 8), "2sa": (10, 9),
    "1ki": (11, 10), "2ki": (12, 11), "1ch": (13, 12), "2ch": (14, 13),
    "ezr": (15, 14), "neh": (16, 15), "est": (17, 16), "job": (18, 17),
    "psa": (19, 18), "pro": (20, 19), "ecc": (21, 20), "sng": (22, 21),
    "isa": (23, 22), "jer": (24, 23), "lam": (25, 24), "ezk": (26, 25),
    "dan": (27, 26), "hos": (28, 27), "jol": (29, 28), "amo": (30, 29),
    "oba": (31, 30), "jon": (32, 31), "mic": (33, 32), "nam": (34, 33),
    "hab": (35, 34), "zep": (36, 35), "hag": (37, 36), "zec": (38, 37),
    "mal": (39, 38), "mat": (40, 39), "mrk": (41, 40), "luk": (42, 41),
    "jhn": (43, 42), "act": (44, 43), "rom": (45, 44), "1co": (46, 45),
    "2co": (47, 46), "gal": (48, 47), "eph": (49, 48), "php": (50, 49),
    "col": (51, 50), "1th": (52, 51), "2th": (53, 52), "1ti": (54, 53),
    "2ti": (55, 54), "tit": (56, 55), "phm": (57, 56), "heb": (58, 57),
    "jas": (59, 58), "1pe": (60, 59), "2pe": (61, 60), "1jn": (62, 61),
    "2jn": (63, 62), "3jn": (64, 63), "jud": (65, 64), "rev": (66, 65),
}

NAMES_AF = {
    "gen": "Genesis", "exo": "Eksodus", "lev": "Levitikus", "num": "Numeri",
    "deu": "Deuteronomium", "jos": "Josua", "jdg": "Rigters", "rut": "Rut",
    "1sa": "1 Samuel", "2sa": "2 Samuel", "1ki": "1 Konings", "2ki": "2 Konings",
    "1ch": "1 Kronieke", "2ch": "2 Kronieke", "ezr": "Esra", "neh": "Nehemia",
    "est": "Ester", "job": "Job", "psa": "Psalms", "pro": "Spreuke",
    "ecc": "Prediker", "sng": "Hooglied", "isa": "Jesaja", "jer": "Jeremia",
    "lam": "Klaagliedere", "ezk": "Esegiël", "dan": "Daniël", "hos": "Hosea",
    "jol": "Joël", "amo": "Amos", "oba": "Obadja", "jon": "Jona", "mic": "Miga",
    "nam": "Nahum", "hab": "Habakuk", "zep": "Sefanja", "hag": "Haggai",
    "zec": "Sagaria", "mal": "Maleagi", "mat": "Matteus", "mrk": "Markus",
    "luk": "Lukas", "jhn": "Johannes", "act": "Handelinge", "rom": "Romeine",
    "1co": "1 Korintiërs", "2co": "2 Korintiërs", "gal": "Galasiërs",
    "eph": "Effesiërs", "php": "Filippense", "col": "Kolossense",
    "1th": "1 Tessalonisense", "2th": "2 Tessalonisense", "1ti": "1 Timoteus",
    "2ti": "2 Timoteus", "tit": "Titus", "phm": "Filemon", "heb": "Hebreërs",
    "jas": "Jakobus", "1pe": "1 Petrus", "2pe": "2 Petrus", "1jn": "1 Johannes",
    "2jn": "2 Johannes", "3jn": "3 Johannes", "jud": "Judas", "rev": "Openbaring",
}

NAMES_EN = {
    "gen": "Genesis", "exo": "Exodus", "lev": "Leviticus", "num": "Numbers",
    "deu": "Deuteronomy", "jos": "Joshua", "jdg": "Judges", "rut": "Ruth",
    "1sa": "1 Samuel", "2sa": "2 Samuel", "1ki": "1 Kings", "2ki": "2 Kings",
    "1ch": "1 Chronicles", "2ch": "2 Chronicles", "ezr": "Ezra",
    "neh": "Nehemiah", "est": "Esther", "job": "Job", "psa": "Psalms",
    "pro": "Proverbs", "ecc": "Ecclesiastes", "sng": "Song of Songs",
    "isa": "Isaiah", "jer": "Jeremiah", "lam": "Lamentations",
    "ezk": "Ezekiel", "dan": "Daniel", "hos": "Hosea", "jol": "Joel",
    "amo": "Amos", "oba": "Obadiah", "jon": "Jonah", "mic": "Micah",
    "nam": "Nahum", "hab": "Habakkuk", "zep": "Zephaniah", "hag": "Haggai",
    "zec": "Zechariah", "mal": "Malachi", "mat": "Matthew", "mrk": "Mark",
    "luk": "Luke", "jhn": "John", "act": "Acts", "rom": "Romans",
    "1co": "1 Corinthians", "2co": "2 Corinthians", "gal": "Galatians",
    "eph": "Ephesians", "php": "Philippians", "col": "Colossians",
    "1th": "1 Thessalonians", "2th": "2 Thessalonians", "1ti": "1 Timothy",
    "2ti": "2 Timothy", "tit": "Titus", "phm": "Philemon",
    "heb": "Hebrews", "jas": "James", "1pe": "1 Peter", "2pe": "2 Peter",
    "1jn": "1 John", "2jn": "2 John", "3jn": "3 John", "jud": "Jude",
    "rev": "Revelation",
}

UA = {"User-Agent": "Mozilla/5.0 (compatible; PadVanGenade/1.0)"}

# In Die Bybel in Afrikaans (1933/1953, Masoretic versification), 62 Psalms
# place the Hebrew superscription in verse 1 (58 Psalms) or verses 1-2 (4 Psalms),
# shifting subsequent verses until the final verse merges the tail.
PSA_SHIFT_1 = frozenset({
    3, 4, 5, 6, 7, 8, 9, 12, 13, 19, 20, 21, 22, 30, 31, 34, 36, 38, 39, 40,
    41, 42, 44, 45, 46, 47, 48, 49, 53, 55, 56, 57, 58, 59, 61, 62, 63, 64,
    65, 67, 68, 69, 70, 75, 76, 77, 80, 81, 83, 84, 85, 88, 89, 92, 102, 108,
    140, 142,
})
PSA_SHIFT_2 = frozenset({51, 52, 54, 60})

_AOV_DATA = None
_BSB_DATA = None


def _fetch(url, tries=3):
    last = None
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers=UA)
            with urllib.request.urlopen(req, timeout=60) as r:
                return r.read().decode("utf-8", "replace")
        except Exception as exc:  # noqa: BLE001
            last = exc
            time.sleep(1.5 * (i + 1))
    raise RuntimeError(f"fetch failed: {url}: {last}")


def normalize_text(text):
    """Normalize outer and internal whitespace without altering any words or digits."""
    return re.sub(r"\s+", " ", text).strip()


def _load_aov():
    """Load cached aov.json (downloading once if absent) into {slug: {ch: {vs: text}}}."""
    global _AOV_DATA  # noqa: PLW0603
    if _AOV_DATA is not None:
        return _AOV_DATA

    if not os.path.exists(AOV_CACHE_PATH):
        raw = _fetch(AOV_JSON_URL)
        with open(AOV_CACHE_PATH, "w", encoding="utf-8") as fh:
            fh.write(raw)
        data = json.loads(raw)
    else:
        with open(AOV_CACHE_PATH, encoding="utf-8") as fh:
            data = json.load(fh)

    by_nr = {int(b["nr"]): b for b in data["books"]}
    out = {}
    for slug, (nr, _) in BOOKS.items():
        book = by_nr[nr]
        chapters = {}
        for ch_obj in book["chapters"]:
            ch_num = int(ch_obj["chapter"])
            verses = {
                int(v["verse"]): normalize_text(v["text"])
                for v in ch_obj["verses"]
            }
            chapters[ch_num] = verses
        out[slug] = chapters
    _AOV_DATA = out
    return _AOV_DATA


def _load_bsb():
    """Load cached bsb-books.json (downloading once if absent) into {slug: {ch: {vs: text}}}."""
    global _BSB_DATA  # noqa: PLW0603
    if _BSB_DATA is not None:
        return _BSB_DATA

    if not os.path.exists(BSB_CACHE_PATH):
        raw = _fetch(BSB_JSON_URL)
        books = json.loads(raw)["books"]
        compact = []
        for b in books:
            chapters = {}
            for c in b["chapters"]:
                verses = {str(v["verse"]): normalize_text(v["text"]) for v in c["verses"]}
                chapters[str(c["chapter"])] = verses
            compact.append(chapters)
        with open(BSB_CACHE_PATH, "w", encoding="utf-8") as fh:
            json.dump(compact, fh, ensure_ascii=False)
        raw_books = compact
    else:
        with open(BSB_CACHE_PATH, encoding="utf-8") as fh:
            raw_books = json.load(fh)

    out = {}
    for slug, (_, idx) in BOOKS.items():
        book = raw_books[idx]
        chapters = {}
        for ch_key, vs_map in book.items():
            chapters[int(ch_key)] = {
                int(vk): normalize_text(vt)
                for vk, vt in vs_map.items()
            }
        out[slug] = chapters
    _BSB_DATA = out
    return _BSB_DATA


def af_chapter(book_slug, chapter):
    """Return {verse_number: text} for one chapter of Die Bybel in Afrikaans (1933/1953)."""
    if book_slug not in BOOKS:
        raise KeyError(f"Unknown book slug: {book_slug}")
    chapters = _load_aov()[book_slug]
    ch_num = int(chapter)
    if ch_num not in chapters:
        raise KeyError(f"Afrikaans chapter not found: {book_slug} {ch_num}")
    return dict(chapters[ch_num])


def en_chapter(book_slug, chapter):
    """Return {verse_number: text} for one chapter of the Berean Standard Bible."""
    if book_slug not in BOOKS:
        raise KeyError(f"Unknown book slug: {book_slug}")
    chapters = _load_bsb()[book_slug]
    ch_num = int(chapter)
    if ch_num not in chapters:
        raise KeyError(f"English chapter not found: {book_slug} {ch_num}")
    return dict(chapters[ch_num])


def en_verse(book_slug, chapter, verse):
    """Return the single English BSB verse string."""
    return en_chapter(book_slug, chapter)[int(verse)]


def _map_en_coord_to_af(book_slug, ch, vs):
    """Map one English (BSB) coordinate (ch, vs) to Afrikaans 1953 (af_ch, af_vs)."""
    af_book = _load_aov()[book_slug]

    if book_slug == "psa":
        shift = 2 if ch in PSA_SHIFT_2 else (1 if ch in PSA_SHIFT_1 else 0)
        if shift:
            max_v = max(af_book[ch].keys())
            return ch, min(vs + shift, max_v)
        return ch, vs

    if book_slug == "exo" and ch == 6:
        return (5, 23) if vs == 1 else (6, vs - 1)

    if book_slug == "1sa":
        if ch == 23 and vs == 29:
            return 24, 1
        if ch == 24:
            return 24, min(vs + 1, max(af_book[24].keys()))

    if book_slug == "job":
        if ch == 38 and vs >= 39:
            return 39, vs - 38
        if ch == 39:
            return 39, min(vs + 3, max(af_book[39].keys()))
        if ch == 40:
            return (40, 1) if vs <= 5 else (40, vs - 5)
        if ch == 41:
            if vs <= 2:
                return 40, 19 + vs
            if vs == 3:
                return 40, 22
            if vs == 4:
                return 40, 23
            if vs <= 9:
                return 40, 24
            return 41, vs - 9

    if book_slug == "ecc" and ch == 5:
        return (4, 16) if vs == 1 else (5, vs - 1)

    if book_slug == "isa" and ch == 9:
        return (8, 22) if vs == 1 else (9, vs - 1)

    if book_slug == "dan":
        if ch == 5 and vs == 31:
            return 6, 1
        if ch == 6:
            return 6, min(vs + 1, max(af_book[6].keys()))

    if book_slug == "hos":
        if ch == 2:
            return (1, 11) if vs == 1 else (2, vs - 1)
        if ch == 11 and vs == 12:
            return 12, 1
        if ch == 12:
            return 12, min(vs + 1, max(af_book[12].keys()))
        if ch == 13 and vs == 16:
            return 14, 1
        if ch == 14:
            return 14, min(vs + 1, max(af_book[14].keys()))

    if book_slug == "mic" and ch == 5:
        return (4, 13) if vs == 1 else (5, vs - 1)

    if book_slug == "act" and ch == 19 and vs == 41:
        return 19, 40

    if book_slug == "2co" and ch == 13:
        if vs == 13:
            return 13, 12
        if vs == 14:
            return 13, 13

    return ch, vs


def align_af(book_slug, ch, vs, vs_end=None, af_ch=None, af_vs=None, af_vs_end=None):
    """Resolve Afrikaans 1953 coordinates from English BSB coordinates or explicit overrides."""
    if af_ch is not None and af_vs is not None:
        res_ch = int(af_ch)
        res_vs = int(af_vs)
        res_end = int(af_vs_end) if af_vs_end is not None else None
        if res_end is not None and res_end == res_vs:
            res_end = None
        if res_end is not None and res_end < res_vs:
            raise ValueError(f"Invalid AF verse range {res_vs}-{res_end} in {book_slug} {res_ch}")
        return res_ch, res_vs, res_end

    start_ch, start_vs = _map_en_coord_to_af(book_slug, ch, vs)
    if vs_end is None:
        end_ch, end_vs = start_ch, None
    else:
        end_ch, mapped_end_vs = _map_en_coord_to_af(book_slug, ch, vs_end)
        if af_ch is None and end_ch != start_ch:
            raise ValueError(
                f"Range {book_slug} {ch}:{vs}-{vs_end} crosses chapters in AF "
                f"({start_ch}:{start_vs} to {end_ch}:{mapped_end_vs}); pass explicit af_ch/af_vs/af_vs_end."
            )
        end_vs = None if mapped_end_vs == start_vs else mapped_end_vs

    final_ch = int(af_ch) if af_ch is not None else start_ch
    final_vs = int(af_vs) if af_vs is not None else start_vs
    final_end = int(af_vs_end) if af_vs_end is not None else (end_vs if af_vs is None else None)
    if final_end is not None and final_end == final_vs:
        final_end = None
    if final_end is not None and final_end < final_vs:
        raise ValueError(f"Invalid AF verse range {final_vs}-{final_end} in {book_slug} {final_ch}")
    return final_ch, final_vs, final_end


def reference(book_slug, chapter, verse, lang, vs_end=None):
    """Format a human-readable reference with en-dash for ranges (e.g. 'Filippense 4:6\u20137')."""
    names = NAMES_AF if lang == "af" else NAMES_EN
    name = names[book_slug]
    if vs_end is not None and int(vs_end) != int(verse):
        return f"{name} {int(chapter)}:{int(verse)}\u2013{int(vs_end)}"
    return f"{name} {int(chapter)}:{int(verse)}"


def fetch_passage(book_slug, ch, vs, vs_end=None, af_ch=None, af_vs=None, af_vs_end=None):
    """Fetch synchronized Afrikaans 1953 + English BSB passage and location metadata."""
    if book_slug not in BOOKS:
        raise KeyError(f"Unknown book slug: {book_slug}")
    ch = int(ch)
    vs = int(vs)
    vs_end_norm = int(vs_end) if vs_end is not None else None
    if vs_end_norm is not None:
        if vs_end_norm < vs:
            raise ValueError(f"Invalid EN verse range {vs}-{vs_end_norm} in {book_slug} {ch}")
        if vs_end_norm == vs:
            vs_end_norm = None

    en_chap = en_chapter(book_slug, ch)
    en_parts = []
    for v_num in range(vs, (vs_end_norm or vs) + 1):
        if v_num not in en_chap:
            raise KeyError(f"English verse not found: {book_slug} {ch}:{v_num}")
        txt = en_chap[v_num]
        if txt:
            en_parts.append(txt)
    if not en_parts:
        raise ValueError(f"English passage is empty in BSB (omitted critical-text verse): {book_slug} {ch}:{vs}")
    en_text = " ".join(en_parts)

    res_af_ch, res_af_vs, res_af_end = align_af(
        book_slug, ch, vs, vs_end=vs_end_norm,
        af_ch=af_ch, af_vs=af_vs, af_vs_end=af_vs_end,
    )
    af_chap = af_chapter(book_slug, res_af_ch)
    af_parts = []
    for v_num in range(res_af_vs, (res_af_end or res_af_vs) + 1):
        if v_num not in af_chap:
            raise KeyError(f"Afrikaans verse not found: {book_slug} {res_af_ch}:{v_num}")
        txt = af_chap[v_num]
        if not txt:
            raise ValueError(f"Afrikaans verse is empty: {book_slug} {res_af_ch}:{v_num}")
        af_parts.append(txt)
    af_text = " ".join(af_parts)

    return {
        "af": af_text,
        "en": en_text,
        "ref_af": reference(book_slug, res_af_ch, res_af_vs, "af", vs_end=res_af_end),
        "ref_en": reference(book_slug, ch, vs, "en", vs_end=vs_end_norm),
        "loc": {
            "book": book_slug,
            "ch": ch,
            "vs": vs,
            "vsEnd": vs_end_norm,
            "afCh": res_af_ch,
            "afVs": res_af_vs,
            "afVsEnd": res_af_end,
        },
    }


def fetch_verse(book_slug, chapter, verse):
    """Backward-compatible wrapper returning fetch_passage for a single verse."""
    return fetch_passage(book_slug, chapter, verse)
