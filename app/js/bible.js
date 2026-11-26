/* Pad van Genade — Full Bilingual Bible Reader & Scripture Promises Treasury.
   Lazy-loads data/bible/index.json and individual data/bible/{slug}.json books
   on demand, supports offline full-Bible caching (pvg-bible-v1), smart AF/EN
   reference parsing, async keyword search, highlights, bookmarks, and the
   16-collection Scripture Promises Treasury. */

const BIBLE_CACHE_NAME = "pvg-bible-v1";
const MAX_SEARCH_RESULTS = 100;

/* Canonical alias table for all 66 Bible books (Afrikaans + English + abbreviations).
   Keys are normalized lowercase ASCII without periods or extra whitespace. */
const RAW_BOOK_ALIASES = {
  gen: ["gen", "genesis", "ge", "gn"],
  exo: ["exo", "eks", "eksodus", "exod", "exodus", "ex"],
  lev: ["lev", "levitikus", "leviticus", "le", "lv"],
  num: ["num", "numeri", "numbers", "nu", "nm"],
  deu: ["deu", "deut", "deuteronomium", "deuteronomy", "dt"],
  jos: ["jos", "josua", "josh", "joshua"],
  jdg: ["jdg", "rig", "rigters", "judg", "judges"],
  rut: ["rut", "ruth", "ru"],
  "1sa": ["1sa", "1 sa", "1 sam", "1sam", "1 samuel", "1samuel"],
  "2sa": ["2sa", "2 sa", "2 sam", "2sam", "2 samuel", "2samuel"],
  "1ki": ["1ki", "1 ki", "1 kon", "1kon", "1 konings", "1konings", "1 kings", "1kings", "1 kgs", "1kgs"],
  "2ki": ["2ki", "2 ki", "2 kon", "2kon", "2 konings", "2konings", "2 kings", "2kings", "2 kgs", "2kgs"],
  "1ch": ["1ch", "1 ch", "1 kron", "1kron", "1 kronieke", "1kronieke", "1 chr", "1chr", "1 chron", "1 chronicles"],
  "2ch": ["2ch", "2 ch", "2 kron", "2kron", "2 kronieke", "2kronieke", "2 chr", "2chr", "2 chron", "2 chronicles"],
  ezr: ["ezr", "esr", "esra", "ezra"],
  neh: ["neh", "nehemia", "nehemiah", "ne"],
  est: ["est", "ester", "esther"],
  job: ["job", "jb"],
  psa: ["psa", "ps", "psalm", "psalms"],
  pro: ["pro", "spr", "spreuke", "prov", "proverbs", "pr"],
  ecc: ["ecc", "pred", "prediker", "eccl", "ecclesiastes"],
  sng: ["sng", "hoog", "hooglied", "song", "song of songs", "song of solomon", "sos"],
  isa: ["isa", "jes", "jesaja", "isaiah", "is"],
  jer: ["jer", "jeremia", "jeremiah", "je"],
  lam: ["lam", "klaag", "klaagliedere", "lamentations"],
  ezk: ["ezk", "eseg", "esegiel", "ezek", "ezekiel"],
  dan: ["dan", "daniel", "da"],
  hos: ["hos", "hosea", "ho"],
  jol: ["jol", "joel"],
  amo: ["amo", "amos", "am"],
  oba: ["oba", "obad", "obadja", "obadiah", "ob"],
  jon: ["jon", "jona", "jonah"],
  mic: ["mic", "mig", "miga", "micah"],
  nam: ["nam", "nah", "nahum"],
  hab: ["hab", "habakuk", "habakkuk"],
  zep: ["zep", "sef", "sefanja", "zeph", "zephaniah"],
  hag: ["hag", "haggai"],
  zec: ["zec", "sag", "sagaria", "zech", "zechariah"],
  mal: ["mal", "malachi", "maleagi"],
  mat: ["mat", "matt", "matteus", "matthew", "mt"],
  mrk: ["mrk", "mark", "markus", "mk"],
  luk: ["luk", "luke", "lukas", "lk"],
  jhn: ["jhn", "joh", "johannes", "john", "jn"],
  act: ["act", "hand", "handelinge", "acts", "ac"],
  rom: ["rom", "romeine", "romans", "ro"],
  "1co": ["1co", "1 co", "1 kor", "1kor", "1 korintiers", "1korintiers", "1 cor", "1cor", "1 corinthians"],
  "2co": ["2co", "2 co", "2 kor", "2kor", "2 korintiers", "2korintiers", "2 cor", "2cor", "2 corinthians"],
  gal: ["gal", "galasiers", "galatians", "ga"],
  eph: ["eph", "ef", "eff", "effesiers", "ephesians"],
  php: ["php", "fil", "filippense", "phil", "philippians"],
  col: ["col", "kol", "kolossense", "colossians"],
  "1th": ["1th", "1 th", "1 tess", "1tess", "1 tessalonisense", "1 thess", "1thess", "1 thessalonians"],
  "2th": ["2th", "2 th", "2 tess", "2tess", "2 tessalonisense", "2 thess", "2thess", "2 thessalonians"],
  "1ti": ["1ti", "1 ti", "1 tim", "1tim", "1 timoteus", "1 timothy"],
  "2ti": ["2ti", "2 ti", "2 tim", "2tim", "2 timoteus", "2 timothy"],
  tit: ["tit", "titus"],
  phm: ["phm", "filem", "filemon", "philem", "philemon"],
  heb: ["heb", "hebreers", "hebrews"],
  jas: ["jas", "jak", "jakobus", "james", "jam"],
  "1pe": ["1pe", "1 pe", "1 pet", "1pet", "1 petrus", "1 peter", "1pt"],
  "2pe": ["2pe", "2 pe", "2 pet", "2pet", "2 petrus", "2 peter", "2pt"],
  "1jn": ["1jn", "1 jn", "1 joh", "1joh", "1 johannes", "1 john"],
  "2jn": ["2jn", "2 jn", "2 joh", "2joh", "2 johannes", "2 john"],
  "3jn": ["3jn", "3 jn", "3 joh", "3joh", "3 johannes", "3 john"],
  jud: ["jud", "judas", "jude"],
  rev: ["rev", "openb", "openbaring", "op", "revelation", "revelations"],
};

const ALIAS_TO_SLUG = (() => {
  const map = new Map();
  for (const [slug, aliases] of Object.entries(RAW_BOOK_ALIASES)) {
    for (const alias of aliases) {
      map.set(alias, slug);
    }
  }
  return map;
})();

let indexPromise = null;
let indexData = null;
let treasuryPromise = null;
let treasuryData = null;
const bookCache = new Map();

const bibleState = {
  testament: "all", // all | ot | nt
  selectedBookSlug: null,
  searchQuery: "",
  searchToken: 0,
  scanning: false,
  scanProgress: 0,
  scanTotal: 66,
  searchResults: [],
  activeVerse: null,
  journalVerse: null,
  offlineCount: null,
  downloading: false,
  downloadDone: 0,
  downloadTotal: 66,
  downloadError: "",
  treasuryQuery: "",
};

let searchTimer = null;
let ctxRef = null;
let eventsBound = false;

function normalizeText(str) {
  return String(str || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\./g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function fmt(template, vars = {}) {
  return String(template || "").replace(/\{(\w+)\}/g, (_, k) =>
    vars[k] !== undefined ? String(vars[k]) : `{${k}}`
  );
}

export function buildBibleDeepLink(loc, lang = "af") {
  if (!loc || !loc.book) return "#bible";
  const ch = lang === "af" ? loc.afCh ?? loc.ch : loc.ch;
  const vs = lang === "af" ? loc.afVs ?? loc.vs : loc.vs;
  if (ch && vs) return `#bible/${encodeURIComponent(loc.book)}/${ch}/${vs}`;
  if (ch) return `#bible/${encodeURIComponent(loc.book)}/${ch}`;
  return `#bible/${encodeURIComponent(loc.book)}`;
}

export async function loadBibleIndex() {
  if (indexData) return indexData;
  if (!indexPromise) {
    indexPromise = fetch("data/bible/index.json")
      .then((res) => {
        if (!res.ok) throw new Error(`Bible index load failed (${res.status})`);
        return res.json();
      })
      .then((json) => {
        indexData = json;
        return json;
      })
      .catch((err) => {
        indexPromise = null;
        throw err;
      });
  }
  return indexPromise;
}

export async function loadBibleBook(slug) {
  const clean = String(slug || "").toLowerCase();
  if (!clean) throw new Error("Missing book slug");
  if (bookCache.has(clean)) return bookCache.get(clean);
  const p = fetch(`data/bible/${encodeURIComponent(clean)}.json`)
    .then((res) => {
      if (!res.ok) throw new Error(`Book ${clean} failed (${res.status})`);
      return res.json();
    })
    .catch((err) => {
      bookCache.delete(clean);
      throw err;
    });
  bookCache.set(clean, p);
  return p;
}

export async function loadTreasury() {
  if (treasuryData) return treasuryData;
  if (!treasuryPromise) {
    treasuryPromise = fetch("data/treasury.json")
      .then((res) => {
        if (!res.ok) throw new Error(`Treasury load failed (${res.status})`);
        return res.json();
      })
      .then((json) => {
        treasuryData = json;
        return json;
      })
      .catch((err) => {
        treasuryPromise = null;
        throw err;
      });
  }
  return treasuryPromise;
}

/**
 * Parse a user-entered reference in Afrikaans or English, e.g.:
 * "Ps 23", "Psalm 91:1", "Joh 3:16", "1 Kor 13", "Fil 4:6", "Judas 24".
 */
export function parseReference(input, index) {
  const norm = normalizeText(input);
  if (!norm || !index?.books?.length) return null;

  const m = norm.match(/^((?:[1-3]\s*)?[a-z]+(?:\s+of\s+[a-z]+)?)\s+(\d+)(?:[:.,\s](\d+)(?:\s*[-–]\s*\d+)?)?$/);
  let bookPart = "";
  let ch = 1;
  let vs = null;

  if (m) {
    bookPart = m[1].trim();
    ch = Number(m[2]);
    vs = m[3] ? Number(m[3]) : null;
  } else {
    bookPart = norm;
  }

  let slug = ALIAS_TO_SLUG.get(bookPart) || ALIAS_TO_SLUG.get(bookPart.replace(/\s+/g, ""));
  if (!slug) {
    const found = index.books.find(
      (b) => normalizeText(b.af) === bookPart || normalizeText(b.en) === bookPart
    );
    if (found) slug = found.slug;
  }
  if (!slug) return null;

  const bookMeta = index.books.find((b) => b.slug === slug);
  if (!bookMeta) return null;

  if (!m) {
    return { book: bookMeta, ch: 1, vs: null, wholeBook: true };
  }

  // Handle single-chapter books where user wrote "Judas 24" meaning Judas 1:24
  if (bookMeta.chapters === 1 && ch > 1 && vs === null) {
    vs = ch;
    ch = 1;
  }

  if (ch < 1 || ch > bookMeta.chapters) return null;
  if (vs !== null && vs < 1) return null;

  return { book: bookMeta, ch, vs, wholeBook: false };
}

async function countOfflineBooks() {
  if (!("caches" in window)) return 0;
  try {
    const cache = await caches.open(BIBLE_CACHE_NAME);
    const keys = await cache.keys();
    return keys.filter((req) => {
      const p = new URL(req.url).pathname;
      return p.includes("/data/bible/") && !p.endsWith("/data/bible/index.json");
    }).length;
  } catch {
    return 0;
  }
}

async function refreshOfflineCount(ctx) {
  bibleState.offlineCount = await countOfflineBooks();
  if (ctx.state.page === "bible" && !ctx.state.bibleBook) {
    updateOfflineCardDOM(ctx);
  }
}

async function startOfflineDownload(ctx) {
  if (bibleState.downloading) return;
  if (!("caches" in window)) {
    ctx.toast(ctx.t("bibleOfflineError"));
    return;
  }

  let index;
  try {
    index = await loadBibleIndex();
  } catch {
    ctx.toast(ctx.t("bibleOfflineError"));
    return;
  }

  const books = index.books || [];
  bibleState.downloading = true;
  bibleState.downloadDone = 0;
  bibleState.downloadTotal = books.length;
  bibleState.downloadError = "";
  updateOfflineCardDOM(ctx);

  try {
    const cache = await caches.open(BIBLE_CACHE_NAME);
    const BATCH = 4;
    for (let i = 0; i < books.length; i += BATCH) {
      const slice = books.slice(i, i + BATCH);
      await Promise.all(
        slice.map(async (b) => {
          const url = `data/bible/${encodeURIComponent(b.slug)}.json`;
          const res = await fetch(url);
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          await cache.put(new Request(url), res);
          bibleState.downloadDone += 1;
        })
      );
      updateOfflineCardDOM(ctx);
    }
    bibleState.offlineCount = books.length;
    ctx.toast(fmt(ctx.t("bibleOfflineReady"), { done: books.length, total: books.length }));
  } catch {
    bibleState.downloadError = ctx.t("bibleOfflineError");
    bibleState.offlineCount = await countOfflineBooks();
  } finally {
    bibleState.downloading = false;
    updateOfflineCardDOM(ctx);
  }
}

async function clearOfflineBible(ctx) {
  if (!("caches" in window)) return;
  try {
    await caches.delete(BIBLE_CACHE_NAME);
    bibleState.offlineCount = 0;
    bibleState.downloadDone = 0;
    bibleState.downloadError = "";
    updateOfflineCardDOM(ctx);
    ctx.toast(ctx.t("bibleOfflineCleared"));
  } catch {
    /* ignore */
  }
}

function updateOfflineCardDOM(ctx) {
  const card = document.getElementById("bible-offline-card");
  if (card) card.outerHTML = renderOfflineCardHTML(ctx);
}

function highlightMatch(text, query, esc) {
  const q = query.trim();
  if (!q) return esc(text);
  const idx = text.toLowerCase().indexOf(q.toLowerCase());
  if (idx < 0) return esc(text);
  const before = text.slice(0, idx);
  const hit = text.slice(idx, idx + q.length);
  const after = text.slice(idx + q.length);
  return `${esc(before)}<mark>${esc(hit)}</mark>${esc(after)}`;
}

async function runKeywordSearch(query, ctx) {
  const token = ++bibleState.searchToken;
  const trimmed = query.trim();
  const resultsEl = document.getElementById("bible-search-results");
  if (!resultsEl) return;

  let index;
  try {
    index = await loadBibleIndex();
  } catch {
    return;
  }
  if (token !== bibleState.searchToken) return;

  const refMatch = parseReference(trimmed, index);

  if (!trimmed) {
    bibleState.scanning = false;
    bibleState.searchResults = [];
    resultsEl.innerHTML = "";
    return;
  }

  if (trimmed.length < 3) {
    bibleState.scanning = false;
    bibleState.searchResults = [];
    resultsEl.innerHTML = renderSearchResultsHTML(ctx, trimmed, refMatch, []);
    return;
  }

  bibleState.scanning = true;
  bibleState.scanProgress = 0;
  bibleState.scanTotal = index.books.length;
  bibleState.searchResults = [];
  resultsEl.innerHTML = renderSearchResultsHTML(ctx, trimmed, refMatch, []);

  const needle = trimmed.toLowerCase();
  const langKey = ctx.state.lang === "en" ? "en" : "af";
  const otherKey = langKey === "af" ? "en" : "af";
  const hits = [];
  const books = index.books || [];
  const BATCH = 4;

  for (let i = 0; i < books.length; i += BATCH) {
    if (token !== bibleState.searchToken) return;
    const slice = books.slice(i, i + BATCH);
    const loaded = await Promise.all(
      slice.map((meta) => loadBibleBook(meta.slug).then((data) => ({ meta, data })).catch(() => null))
    );
    if (token !== bibleState.searchToken) return;

    for (const item of loaded) {
      if (!item || hits.length >= MAX_SEARCH_RESULTS) continue;
      const { meta, data } = item;
      const bookName = meta[langKey] || meta.af;
      for (const [chNum, chObj] of Object.entries(data.chapters || {})) {
        if (hits.length >= MAX_SEARCH_RESULTS) break;
        const primaryRows = chObj[langKey] || [];
        for (const [vsNum, vsText] of primaryRows) {
          if (vsText && vsText.toLowerCase().includes(needle)) {
            hits.push({
              slug: meta.slug,
              bookName,
              ch: chNum,
              vs: vsNum,
              text: vsText,
            });
            if (hits.length >= MAX_SEARCH_RESULTS) break;
          }
        }
        if (hits.length < MAX_SEARCH_RESULTS) {
          const secondaryRows = chObj[otherKey] || [];
          for (const [vsNum, vsText] of secondaryRows) {
            if (vsText && vsText.toLowerCase().includes(needle)) {
              const already = hits.some(
                (h) => h.slug === meta.slug && h.ch === chNum && h.vs === vsNum
              );
              if (!already) {
                hits.push({
                  slug: meta.slug,
                  bookName: meta[otherKey] || bookName,
                  ch: chNum,
                  vs: vsNum,
                  text: vsText,
                });
              }
              if (hits.length >= MAX_SEARCH_RESULTS) break;
            }
          }
        }
      }
    }

    bibleState.scanProgress = Math.min(books.length, i + slice.length);
    bibleState.searchResults = hits;
    const target = document.getElementById("bible-search-results");
    if (target) {
      target.innerHTML = renderSearchResultsHTML(ctx, trimmed, refMatch, hits);
    }
    if (hits.length >= MAX_SEARCH_RESULTS) break;
    await new Promise((r) => setTimeout(r, 0));
  }

  if (token === bibleState.searchToken) {
    bibleState.scanning = false;
    const target = document.getElementById("bible-search-results");
    if (target) {
      target.innerHTML = renderSearchResultsHTML(ctx, trimmed, refMatch, hits);
    }
  }
}

function renderSearchResultsHTML(ctx, query, refMatch, hits) {
  const { esc, state, t } = ctx;
  const parts = [];

  if (refMatch) {
    const bookName = state.lang === "en" ? refMatch.book.en : refMatch.book.af;
    const refLabel = refMatch.wholeBook
      ? `${bookName} 1`
      : refMatch.vs
      ? `${bookName} ${refMatch.ch}:${refMatch.vs}`
      : `${bookName} ${refMatch.ch}`;
    const href = refMatch.vs
      ? `#bible/${refMatch.book.slug}/${refMatch.ch}/${refMatch.vs}`
      : `#bible/${refMatch.book.slug}/${refMatch.ch}`;
    parts.push(`
      <div class="bible-search-jump">
        <strong>${esc(refLabel)}</strong>
        <a class="btn btn--primary btn--sm" href="${esc(href)}" data-bible-nav="${esc(href)}">
          ${esc(fmt(t("bibleSearchJump"), { ref: refLabel }))} →
        </a>
      </div>
    `);
  }

  if (query.trim().length < 3 && !refMatch) {
    parts.push(`<p class="bible-search-status">${esc(t("bibleSearchMinChars"))}</p>`);
    return parts.join("");
  }

  if (bibleState.scanning) {
    const pct = Math.round((bibleState.scanProgress / bibleState.scanTotal) * 100);
    parts.push(`
      <div class="bible-search-progress">
        <div class="progress-meta">
          <span>${esc(fmt(t("bibleSearchScanning"), { done: bibleState.scanProgress, total: bibleState.scanTotal }))}</span>
          <span>${pct}%</span>
        </div>
        <div class="progress-bar" aria-hidden="true">
          <div class="progress-bar__fill" style="width:${pct}%"></div>
        </div>
      </div>
    `);
  }

  if (hits.length) {
    parts.push(`
      <p class="bible-search-status">
        ${esc(fmt(t("bibleSearchMatches"), { n: hits.length }))}
        ${hits.length >= MAX_SEARCH_RESULTS ? ` · ${esc(fmt(t("bibleSearchMoreLimit"), { n: MAX_SEARCH_RESULTS }))}` : ""}
      </p>
      <div class="bible-search-results">
        ${hits
          .map((h) => {
            const href = `#bible/${h.slug}/${h.ch}/${h.vs}`;
            return `
              <a class="bible-search-hit" href="${esc(href)}" data-bible-nav="${esc(href)}">
                <span class="bible-search-hit__ref">${esc(h.bookName)} ${esc(h.ch)}:${esc(h.vs)}</span>
                <span class="bible-search-hit__text">${highlightMatch(h.text, query, esc)}</span>
              </a>
            `;
          })
          .join("")}
      </div>
    `);
  } else if (!bibleState.scanning && query.trim().length >= 3 && !refMatch) {
    parts.push(`<p class="bible-search-status">${esc(t("bibleSearchNone"))}</p>`);
  }

  return parts.join("");
}

function renderOfflineCardHTML(ctx) {
  const { esc, t } = ctx;
  const cached = bibleState.offlineCount;
  const total = bibleState.downloadTotal || 66;
  const isComplete = typeof cached === "number" && cached >= total;
  const pct = bibleState.downloading
    ? Math.round((bibleState.downloadDone / total) * 100)
    : isComplete
    ? 100
    : typeof cached === "number"
    ? Math.round((cached / total) * 100)
    : 0;

  return `
    <div class="bible-offline-card" id="bible-offline-card">
      <div class="bible-offline-card__top">
        <div>
          <h2 style="font-size:1.08rem;margin:0 0 .2rem">${esc(t("bibleOfflineTitle"))}</h2>
          <p class="muted" style="margin:0;font-size:.88rem">${esc(t("bibleOfflineDesc"))}</p>
        </div>
        ${
          isComplete
            ? `<span class="bible-offline-badge is-ready">${esc(fmt(t("bibleOfflineReady"), { done: total, total }))}</span>`
            : typeof cached === "number" && cached > 0
            ? `<span class="bible-offline-badge">${esc(fmt(t("bibleOfflinePartial"), { done: cached, total }))}</span>`
            : ""
        }
      </div>

      ${
        bibleState.downloading || (typeof cached === "number" && cached > 0 && !isComplete)
          ? `<div>
               <div class="progress-meta">
                 <span>${
                   bibleState.downloading
                     ? esc(fmt(t("bibleOfflineDownloading"), { done: bibleState.downloadDone, total }))
                     : esc(fmt(t("bibleOfflinePartial"), { done: cached, total }))
                 }</span>
                 <span>${pct}%</span>
               </div>
               <div class="progress-bar" aria-hidden="true">
                 <div class="progress-bar__fill" style="width:${pct}%"></div>
               </div>
             </div>`
          : ""
      }

      ${
        bibleState.downloadError
          ? `<p class="muted" style="color:var(--danger);margin:0;font-size:.86rem">${esc(bibleState.downloadError)}</p>`
          : ""
      }

      <div class="btn-row">
        ${
          !isComplete
            ? `<button type="button" class="btn btn--primary btn--sm" id="bible-download-btn" ${bibleState.downloading ? "disabled" : ""}>
                 ${
                   bibleState.downloading
                     ? esc(fmt(t("bibleOfflineDownloading"), { done: bibleState.downloadDone, total }))
                     : esc(t("bibleOfflineDownloadBtn"))
                 }
               </button>`
            : ""
        }
        ${
          typeof cached === "number" && cached > 0 && !bibleState.downloading
            ? `<button type="button" class="btn btn--quiet btn--sm" id="bible-clear-cache-btn">
                 ${esc(t("bibleOfflineClearBtn"))}
               </button>`
            : ""
        }
      </div>
    </div>
  `;
}

export async function renderBibleView(ctx) {
  ctxRef = ctx;
  const host = document.getElementById("page-bible");
  if (!host) return;

  const { state, esc, store, t } = ctx;

  if (state.bibleBook && state.bibleCh) {
    await renderChapterReader(host, ctx);
    return;
  }

  host.innerHTML = `<div class="card center"><p class="muted">${esc(t("loadingText"))}</p></div>`;

  let index;
  try {
    index = await loadBibleIndex();
  } catch {
    host.innerHTML = `
      <div class="card measure--center center">
        <p class="muted">${esc(t("bibleOfflineError"))}</p>
      </div>`;
    return;
  }

  const books = index.books || [];
  const lastRead = store.getBibleLastRead();
  const lastBookMeta = books.find((b) => b.slug === lastRead.book) || books.find((b) => b.slug === "jhn") || books[0];
  const lastBookName = state.lang === "en" ? lastBookMeta.en : lastBookMeta.af;

  const filteredBooks = books.filter((b) =>
    bibleState.testament === "all" ? true : b.testament === bibleState.testament
  );
  const selectedBook = bibleState.selectedBookSlug
    ? books.find((b) => b.slug === bibleState.selectedBookSlug)
    : null;

  host.innerHTML = `
    <div class="page-head">
      <p class="eyebrow">Die Bybel (1933/1953) · Berean Standard Bible (CC0)</p>
      <h1>${esc(t("bibleHeading"))}</h1>
      <p>${esc(t("bibleIntro"))}</p>
    </div>

    <div class="bible-hub">
      <div class="bible-continue-card">
        <div class="bible-continue-card__copy">
          <p class="eyebrow" style="margin:0">${esc(t("bibleContinue"))}</p>
          <h2>${esc(lastBookName)} ${esc(lastRead.ch)}</h2>
        </div>
        <div class="bible-continue-card__actions">
          <a class="btn btn--primary btn--sm" href="#bible/${esc(lastBookMeta.slug)}/${esc(lastRead.ch)}" data-bible-nav="#bible/${esc(lastBookMeta.slug)}/${esc(lastRead.ch)}">
            ${esc(lastBookName)} ${esc(lastRead.ch)} →
          </a>
          <a class="btn btn--soft btn--sm" href="#treasury" data-route="treasury">
            ${esc(t("treasuryHeading"))}
          </a>
        </div>
      </div>

      <div class="bible-search-panel">
        <label class="field__label" for="bible-search-input">${esc(t("bibleSearchLabel"))}</label>
        <div class="bible-search-row">
          <input class="search" id="bible-search-input" type="search" autocomplete="off"
                 placeholder="${esc(t("bibleSearchPlaceholder"))}" value="${esc(bibleState.searchQuery)}">
          ${
            bibleState.searchQuery
              ? `<button type="button" class="btn btn--quiet btn--sm" id="bible-search-clear">${esc(t("bibleSearchClear"))}</button>`
              : ""
          }
        </div>
        <div id="bible-search-results"></div>
      </div>

      ${renderOfflineCardHTML(ctx)}

      <section class="section-block" style="margin-top:.25rem">
        <div class="testament-tabs" style="margin-bottom:.85rem">
          <h2 style="margin:0;font-size:1.25rem">${esc(t("bibleBookPicker"))}</h2>
          <div class="chips" style="margin:0" role="group" aria-label="${esc(t("bibleBookPicker"))}">
            <button type="button" class="chip" data-bible-testament="all" aria-pressed="${bibleState.testament === "all"}">
              ${esc(t("filterAll"))} (66)
            </button>
            <button type="button" class="chip" data-bible-testament="ot" aria-pressed="${bibleState.testament === "ot"}">
              ${esc(t("bibleOt"))} (39)
            </button>
            <button type="button" class="chip" data-bible-testament="nt" aria-pressed="${bibleState.testament === "nt"}">
              ${esc(t("bibleNt"))} (27)
            </button>
          </div>
        </div>

        ${
          selectedBook
            ? `<div class="chapter-panel" id="bible-chapter-picker" style="margin-bottom:1.15rem">
                 <div class="chapter-panel__head">
                   <div>
                     <p class="eyebrow" style="margin:0">${esc(selectedBook.testament === "ot" ? t("bibleOt") : t("bibleNt"))}</p>
                     <h3 style="margin:.15rem 0 0">${esc(state.lang === "en" ? selectedBook.en : selectedBook.af)}</h3>
                   </div>
                   <button type="button" class="btn btn--quiet btn--sm" id="bible-close-picker">${esc(t("closeLabel"))}</button>
                 </div>
                 <div class="chapter-grid">
                   ${Array.from({ length: selectedBook.chapters }, (_, i) => i + 1)
                     .map(
                       (ch) => `
                       <a class="chapter-pill" href="#bible/${esc(selectedBook.slug)}/${ch}" data-bible-nav="#bible/${esc(selectedBook.slug)}/${ch}">
                         ${ch}
                       </a>`
                     )
                     .join("")}
                 </div>
               </div>`
            : ""
        }

        <div class="book-grid">
          ${filteredBooks
            .map((b) => {
              const primary = state.lang === "en" ? b.en : b.af;
              const isSelected = bibleState.selectedBookSlug === b.slug;
              return `
                <button type="button" class="book-card${isSelected ? " is-active" : ""}" data-select-book="${esc(b.slug)}" aria-pressed="${isSelected}">
                  <span class="book-card__name">${esc(primary)}</span>
                  <span class="book-card__meta">${esc(fmt(t("bibleChaptersCount"), { n: b.chapters }))}</span>
                </button>`;
            })
            .join("")}
        </div>
      </section>
    </div>
  `;

  if (bibleState.searchQuery.trim()) {
    runKeywordSearch(bibleState.searchQuery, ctx);
  }
  refreshOfflineCount(ctx);
}

async function renderChapterReader(host, ctx) {
  const { state, esc, store, t } = ctx;
  const slug = state.bibleBook;
  const ch = Number(state.bibleCh) || 1;
  const targetVs = state.bibleVs ? Number(state.bibleVs) : null;

  host.innerHTML = `<div class="card measure--center center"><p class="muted">${esc(t("loadingText"))}</p></div>`;

  let index;
  let book;
  try {
    [index, book] = await Promise.all([loadBibleIndex(), loadBibleBook(slug)]);
  } catch {
    host.innerHTML = `
      <div class="card measure--center center">
        <p class="muted">${esc(t("bibleOfflineError"))}</p>
        <div class="btn-row" style="justify-content:center;margin-top:1rem">
          <a class="btn btn--primary" href="#bible" data-route="bible">← ${esc(t("bibleAllBooks"))}</a>
        </div>
      </div>`;
    return;
  }

  const books = index.books || [];
  const bookIdx = books.findIndex((b) => b.slug === book.slug);
  const bookMeta = books[bookIdx] || { slug: book.slug, chapters: Object.keys(book.chapters || {}).length, af: book.af, en: book.en };
  const safeCh = Math.min(Math.max(1, ch), bookMeta.chapters);
  const chapterData = book.chapters?.[String(safeCh)];

  if (!chapterData) {
    ctx.navigateTo({ page: "bible" }, { replace: true });
    return;
  }

  store.setBibleLastRead({ book: book.slug, ch: safeCh });
  const mode = store.getBibleMode(); // "single" | "parallel"
  const langKey = state.lang === "en" ? "en" : "af";
  const primaryTitle = state.lang === "en" ? book.en : book.af;
  const secondaryTitle = state.lang === "en" ? book.af : book.en;

  let prevHref = "";
  if (safeCh > 1) {
    prevHref = `#bible/${book.slug}/${safeCh - 1}`;
  } else if (bookIdx > 0) {
    const prevBook = books[bookIdx - 1];
    prevHref = `#bible/${prevBook.slug}/${prevBook.chapters}`;
  }

  let nextHref = "";
  if (safeCh < bookMeta.chapters) {
    nextHref = `#bible/${book.slug}/${safeCh + 1}`;
  } else if (bookIdx >= 0 && bookIdx < books.length - 1) {
    const nextBook = books[bookIdx + 1];
    nextHref = `#bible/${nextBook.slug}/1`;
  }

  const bookmarks = store.getBibleBookmarks();
  const bookmarkSet = new Set(bookmarks.map((b) => b.key));
  const highlights = store.getBibleHighlights();

  const afRows = chapterData.af || [];
  const enRows = chapterData.en || [];
  const afMap = new Map(afRows);
  const enMap = new Map(enRows);
  const versificationDiffers = mode === "parallel" && afRows.length !== enRows.length;

  const verseNumbers =
    mode === "parallel"
      ? [...new Set([...afRows.map((r) => r[0]), ...enRows.map((r) => r[0])])].sort((a, b) => a - b)
      : (langKey === "af" ? afRows : enRows).map((r) => r[0]);

  host.innerHTML = `
    <div class="bible-reader">
      <div class="bible-toolbar">
        <div class="bible-toolbar__nav">
          <a class="btn btn--quiet btn--sm" href="#bible" data-route="bible">← ${esc(t("bibleAllBooks"))}</a>
          <div class="bible-toolbar__selects">
            <label class="sr-only" for="bible-book-select">${esc(t("bibleBookPicker"))}</label>
            <select id="bible-book-select" class="bible-select">
              ${books
                .map(
                  (b) => `<option value="${esc(b.slug)}" ${b.slug === book.slug ? "selected" : ""}>${esc(state.lang === "en" ? b.en : b.af)}</option>`
                )
                .join("")}
            </select>
            <label class="sr-only" for="bible-ch-select">${esc(t("bibleChapterLabel"))}</label>
            <select id="bible-ch-select" class="bible-select" data-book="${esc(book.slug)}">
              ${Array.from({ length: bookMeta.chapters }, (_, i) => i + 1)
                .map((n) => `<option value="${n}" ${n === safeCh ? "selected" : ""}>${esc(t("bibleChapterLabel"))} ${n}</option>`)
                .join("")}
            </select>
          </div>
        </div>

        <div class="bible-mode-toggle seg-control" role="group" aria-label="${esc(t("bibleModeAria"))}">
          <button type="button" class="seg-btn" data-bible-mode="single" aria-pressed="${mode === "single"}">
            ${esc(t("bibleModeSingle"))}
          </button>
          <button type="button" class="seg-btn" data-bible-mode="parallel" aria-pressed="${mode === "parallel"}">
            ${esc(t("bibleModeParallel"))}
          </button>
        </div>
      </div>

      <header class="bible-chapter-head">
        <p class="eyebrow" style="margin-bottom:.25rem">
          ${mode === "parallel" ? `${esc(book.af)} · ${esc(book.en)}` : esc(secondaryTitle)} · ${esc(fmt(t("bibleChapterOf"), { ch: safeCh, total: bookMeta.chapters }))}
        </p>
        <h1>${esc(primaryTitle)} ${safeCh}</h1>
        ${versificationDiffers ? `<p class="bible-chapter-note">${esc(t("bibleChapterFallbackNote"))}</p>` : ""}
      </header>

      <div class="${mode === "parallel" ? "bible-verses bible-verses--parallel" : "bible-verses"}" id="bible-verses-list">
        ${
          mode === "parallel"
            ? `<div class="bible-parallel__head" aria-hidden="true">
                 <span>${esc(t("bibleParallelHeadingAf"))}</span>
                 <span>${esc(t("bibleParallelHeadingEn"))}</span>
               </div>`
            : ""
        }
        ${verseNumbers
          .map((vNum) => {
            const vKey = `${book.slug}:${safeCh}:${vNum}`;
            const hl = highlights[vKey] || "";
            const isBookmarked = bookmarkSet.has(vKey);
            const isSelected = bibleState.activeVerse === vNum;
            const isTarget = targetVs === vNum;
            const afText = afMap.get(vNum) || "";
            const enText = enMap.get(vNum) || "";
            const primaryText = langKey === "af" ? afText : enText;

            const classes = [
              "bible-verse",
              hl ? `hl-${hl}` : "",
              isSelected ? "is-selected" : "",
              isTarget ? "is-target" : "",
            ]
              .filter(Boolean)
              .join(" ");

            return `
              <div class="${classes}" id="vs-${vNum}" data-verse-num="${vNum}" tabindex="0" role="button" aria-expanded="${isSelected}">
                ${
                  mode === "parallel"
                    ? `<div class="bible-parallel">
                         <div class="bible-parallel__col" lang="af">
                           <span class="bible-parallel__lang">${esc(t("bibleParallelHeadingAf"))}</span>
                           <sup class="bible-vnum">${vNum}</sup>
                           <span class="bible-vtext">${afText ? esc(afText) : "—"}</span>
                           ${isBookmarked ? ` <span aria-label="${esc(t("bibleBookmarked"))}">★</span>` : ""}
                         </div>
                         <div class="bible-parallel__col" lang="en">
                           <span class="bible-parallel__lang">${esc(t("bibleParallelHeadingEn"))}</span>
                           <sup class="bible-vnum">${vNum}</sup>
                           <span class="bible-vtext">${enText ? esc(enText) : "—"}</span>
                         </div>
                       </div>`
                    : `<div>
                         <sup class="bible-vnum">${vNum}</sup>
                         <span class="bible-vtext">${esc(primaryText)}</span>
                         ${isBookmarked ? ` <span aria-label="${esc(t("bibleBookmarked"))}">★</span>` : ""}
                       </div>`
                }
              </div>
              ${isSelected ? renderVerseActionsBarHTML(ctx, { book, ch: safeCh, vNum, afText, enText, hl, isBookmarked }) : ""}
            `;
          })
          .join("")}
      </div>

      <nav class="pager bible-chapter-pager" aria-label="${esc(t("bibleChapterLabel"))}">
        ${
          prevHref
            ? `<a class="btn" href="${esc(prevHref)}" data-bible-nav="${esc(prevHref)}">← ${esc(t("biblePrevChapter"))}</a>`
            : `<button type="button" class="btn" disabled>← ${esc(t("biblePrevChapter"))}</button>`
        }
        <span class="pager__pos">${esc(primaryTitle)} ${safeCh} / ${bookMeta.chapters}</span>
        ${
          nextHref
            ? `<a class="btn" href="${esc(nextHref)}" data-bible-nav="${esc(nextHref)}">${esc(t("bibleNextChapter"))} →</a>`
            : `<button type="button" class="btn" disabled>${esc(t("bibleNextChapter"))} →</button>`
        }
      </nav>
    </div>
  `;

  if (targetVs) {
    requestAnimationFrame(() => {
      const targetEl = document.getElementById(`vs-${targetVs}`);
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    });
  }
}

function renderVerseActionsBarHTML(ctx, { book, ch, vNum, afText, enText, hl, isBookmarked }) {
  const { esc, t } = ctx;
  const key = `${book.slug}:${ch}:${vNum}`;
  const isJournaling = bibleState.journalVerse === key;

  return `
    <div class="verse-actions-bar" data-verse-actions="${vNum}">
      <div class="verse-actions-bar__btns">
        <button type="button" class="btn btn--sm" data-bv-copy="${vNum}">${esc(t("bibleVerseCopy"))}</button>

        <div class="hl-swatches" role="group" aria-label="${esc(t("bibleHighlightAria"))}">
          <button type="button" class="hl-swatch hl-swatch--gold" data-bv-hl="gold" data-bv-vs="${vNum}" aria-pressed="${hl === "gold"}" title="${esc(t("bibleHighlightGold"))}"></button>
          <button type="button" class="hl-swatch hl-swatch--sage" data-bv-hl="sage" data-bv-vs="${vNum}" aria-pressed="${hl === "sage"}" title="${esc(t("bibleHighlightSage"))}"></button>
          <button type="button" class="hl-swatch hl-swatch--rose" data-bv-hl="rose" data-bv-vs="${vNum}" aria-pressed="${hl === "rose"}" title="${esc(t("bibleHighlightRose"))}"></button>
          ${
            hl
              ? `<button type="button" class="hl-swatch hl-swatch--clear" data-bv-hl="" data-bv-vs="${vNum}" title="${esc(t("bibleHighlightClear"))}">✕</button>`
              : ""
          }
        </div>

        <button type="button" class="btn btn--sm" data-bv-bookmark="${vNum}" aria-pressed="${isBookmarked}">
          ${isBookmarked ? "★ " : "☆ "}${esc(isBookmarked ? t("bibleBookmarked") : t("bibleBookmark"))}
        </button>

        <button type="button" class="btn btn--primary btn--sm" data-bv-share="${vNum}">
          ${esc(t("bibleShareCard"))}
        </button>

        <button type="button" class="btn btn--soft btn--sm" data-bv-journal-toggle="${vNum}">
          ${esc(t("bibleAddToJournal"))}
        </button>
      </div>

      ${
        isJournaling
          ? `<div class="inline-journal" style="width:100%;margin-top:.55rem">
               <label class="field__label" for="bv-journal-input">${esc(ctx.state.lang === "en" ? book.en : book.af)} ${ch}:${vNum}</label>
               <div class="field" style="margin-bottom:.6rem">
                 <textarea id="bv-journal-input" style="min-height:5.5rem">${esc(
                   `${ctx.state.lang === "en" ? enText : afText} — ${ctx.state.lang === "en" ? book.en : book.af} ${ch}:${vNum}\n\n`
                 )}</textarea>
               </div>
               <div class="btn-row">
                 <button type="button" class="btn btn--primary btn--sm" id="bv-journal-save">${esc(t("quickJournalSave"))}</button>
                 <button type="button" class="btn btn--quiet btn--sm" id="bv-journal-cancel">${esc(t("prayerCancel"))}</button>
               </div>
             </div>`
          : ""
      }
    </div>
  `;
}

export async function renderTreasuryView(ctx) {
  ctxRef = ctx;
  const host = document.getElementById("page-treasury");
  if (!host) return;
  const { state, esc, L, t } = ctx;

  host.innerHTML = `<div class="card center"><p class="muted">${esc(t("loadingText"))}</p></div>`;

  let data;
  try {
    data = await loadTreasury();
  } catch {
    host.innerHTML = `
      <div class="card measure--center center">
        <p class="muted">${esc(t("bibleOfflineError"))}</p>
        <a class="btn btn--primary" href="#bible" data-route="bible">← ${esc(t("navBible"))}</a>
      </div>`;
    return;
  }

  const collections = data.collections || [];
  if (state.treasurySlug) {
    const col = collections.find((c) => c.slug === state.treasurySlug);
    if (!col) {
      ctx.navigateTo({ page: "treasury" }, { replace: true });
      return;
    }
    renderTreasuryCollection(host, ctx, col);
    return;
  }

  const q = bibleState.treasuryQuery.trim().toLowerCase();
  const filteredCollections = collections.filter((c) => {
    if (!q) return true;
    const hay = [
      c.title?.af,
      c.title?.en,
      c.subtitle?.af,
      c.subtitle?.en,
      c.intro?.af,
      c.intro?.en,
      ...(c.passages || []).flatMap((p) => [p.field?.af, p.field?.en, p.af?.ref, p.en?.ref, p.af?.text, p.en?.text]),
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return hay.includes(q);
  });

  const totalPassages = collections.reduce((acc, c) => acc + (c.passages?.length || 0), 0);

  host.innerHTML = `
    <div class="page-head">
      <div style="margin-bottom:.65rem">
        <a class="btn btn--quiet btn--sm" href="#bible" data-route="bible">← ${esc(t("navBible"))}</a>
      </div>
      <p class="eyebrow">${esc(fmt(t("treasuryCollectionsCount"), { n: collections.length }))} · ${esc(fmt(t("treasuryPassagesCount"), { n: totalPassages }))}</p>
      <h1>${esc(t("treasuryHeading"))}</h1>
      <p>${esc(t("treasuryIntro"))}</p>
    </div>

    <div class="treasury-controls search-panel">
      <label class="field__label" for="treasury-search-input">${esc(t("treasuryAllCollections"))}</label>
      <input class="search" id="treasury-search-input" type="search" autocomplete="off"
             placeholder="${esc(t("treasuryFilterPlaceholder"))}" value="${esc(bibleState.treasuryQuery)}">
    </div>

    <div id="treasury-results">
      ${renderTreasuryGridHTML(ctx, filteredCollections)}
    </div>
  `;
}

function renderTreasuryGridHTML(ctx, collections) {
  const { esc, L, t } = ctx;
  if (!collections.length) {
    return `<p class="muted center" style="padding:2rem 0">${esc(t("treasuryNoMatches"))}</p>`;
  }

  return `
    <div class="treasury-grid">
      ${collections
        .map((c) => {
          const count = c.passages?.length || 0;
          return `
            <a class="collection-card" href="#treasury/${esc(c.slug)}" data-open-treasury="${esc(c.slug)}">
              <h2 class="collection-card__title">${esc(L(c.title))}</h2>
              <p class="collection-card__desc">${esc(L(c.subtitle || c.intro))}</p>
              <span class="collection-card__meta">${esc(fmt(t("treasuryPassagesCount"), { n: count }))} →</span>
            </a>`;
        })
        .join("")}
    </div>
  `;
}

function renderTreasuryPassagesListHTML(ctx, passages) {
  const { state, esc, L, t } = ctx;
  if (!passages.length) {
    return `<p class="muted center" style="padding:2rem 0">${esc(t("treasuryNoMatches"))}</p>`;
  }
  return passages
    .map((p, idx) => {
      const primary = L(p);
      const otherLang = state.lang === "af" ? "en" : "af";
      const other = p[otherLang];
      const chapterHref = buildBibleDeepLink(p.loc, state.lang);
      return `
        <article class="promise-card">
          ${p.field ? `<span class="verse__field">${esc(L(p.field))}</span>` : ""}
          <span class="promise-card__ref">${esc(primary.ref)}</span>
          <p class="promise-card__text">${esc(primary.text)}</p>
          ${
            other
              ? `<div class="promise-card__alt">
                   <span class="promise-card__ref" lang="${otherLang}">${esc(other.ref)}</span>
                   <p style="margin:0" lang="${otherLang}">${esc(other.text)}</p>
                 </div>`
              : ""
          }
          <div class="promise-card__actions">
            <button type="button" class="btn btn--primary btn--sm" data-treasury-share="${idx}">${esc(t("treasuryShareCard"))}</button>
            <button type="button" class="btn btn--sm" data-treasury-copy="${idx}">${esc(t("treasuryCopy"))}</button>
            ${
              p.loc
                ? `<a class="chapter-link" href="${esc(chapterHref)}" data-bible-nav="${esc(chapterHref)}">
                     ${esc(t("treasuryReadChapter"))} →
                   </a>`
                : ""
            }
          </div>
        </article>`;
    })
    .join("");
}

function renderTreasuryCollection(host, ctx, col) {
  const { esc, L, t } = ctx;
  const passages = filterTreasuryPassages(col, bibleState.treasuryQuery);

  host.innerHTML = `
    <div class="measure--center">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:.5rem;margin-bottom:1rem;flex-wrap:wrap">
        <a class="btn btn--quiet btn--sm" href="#treasury" data-route="treasury">← ${esc(t("treasuryBackToAll"))}</a>
        <a class="btn btn--quiet btn--sm" href="#bible" data-route="bible">${esc(t("navBible"))}</a>
      </div>

      <header class="page-head" style="margin-bottom:1.25rem">
        <p class="eyebrow">${esc(fmt(t("treasuryPassagesCount"), { n: col.passages?.length || 0 }))}</p>
        <h1>${esc(L(col.title))}</h1>
        <p>${esc(L(col.intro || col.subtitle))}</p>
      </header>

      <div class="treasury-controls search-panel">
        <label class="field__label" for="treasury-search-input">${esc(t("treasuryFilterPlaceholder"))}</label>
        <input class="search" id="treasury-search-input" type="search" autocomplete="off"
               placeholder="${esc(t("treasuryFilterPlaceholder"))}" value="${esc(bibleState.treasuryQuery)}">
      </div>

      <div class="treasury-passages" id="treasury-passages-list">
        ${renderTreasuryPassagesListHTML(ctx, passages)}
      </div>
    </div>
  `;
}

export function bindBibleEvents(ctx) {
  ctxRef = ctx;
  if (eventsBound) return;
  eventsBound = true;

  document.addEventListener("click", async (e) => {
    const c = ctxRef;
    if (!c) return;

    const bibleNav = e.target.closest("[data-bible-nav]");
    if (bibleNav) {
      e.preventDefault();
      const href = bibleNav.dataset.bibleNav || "";
      const parts = href.replace(/^#\/?/, "").split("/");
      bibleState.activeVerse = null;
      bibleState.journalVerse = null;
      c.navigateTo({
        page: "bible",
        book: parts[1] ? decodeURIComponent(parts[1]) : null,
        ch: parts[2] ? Number(parts[2]) : null,
        vs: parts[3] ? Number(parts[3]) : null,
      });
      return;
    }

    const openTreasury = e.target.closest("[data-open-treasury]");
    if (openTreasury) {
      e.preventDefault();
      bibleState.treasuryQuery = "";
      c.navigateTo({
        page: "treasury",
        slug: openTreasury.dataset.openTreasury,
      });
      return;
    }

    if (e.target.closest("#bible-download-btn")) {
      startOfflineDownload(c);
      return;
    }
    if (e.target.closest("#bible-clear-cache-btn")) {
      clearOfflineBible(c);
      return;
    }

    if (e.target.closest("#bible-search-clear")) {
      bibleState.searchQuery = "";
      bibleState.searchToken += 1;
      bibleState.scanning = false;
      bibleState.searchResults = [];
      renderBibleView(c);
      return;
    }

    const testChip = e.target.closest("[data-bible-testament]");
    if (testChip) {
      bibleState.testament = testChip.dataset.bibleTestament;
      renderBibleView(c);
      return;
    }

    const bookBtn = e.target.closest("[data-select-book]");
    if (bookBtn) {
      const slug = bookBtn.dataset.selectBook;
      bibleState.selectedBookSlug = bibleState.selectedBookSlug === slug ? null : slug;
      await renderBibleView(c);
      if (bibleState.selectedBookSlug) {
        document.getElementById("bible-chapter-picker")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
      return;
    }

    if (e.target.closest("#bible-close-picker")) {
      bibleState.selectedBookSlug = null;
      renderBibleView(c);
      return;
    }

    const modeBtn = e.target.closest("[data-bible-mode]");
    if (modeBtn) {
      c.store.setBibleMode(modeBtn.dataset.bibleMode);
      renderBibleView(c);
      return;
    }

    const hlBtn = e.target.closest("[data-bv-hl]");
    if (hlBtn) {
      const vs = Number(hlBtn.dataset.bvVs);
      const color = hlBtn.dataset.bvHl;
      const key = `${c.state.bibleBook}:${c.state.bibleCh}:${vs}`;
      c.store.setBibleHighlight(key, color);
      renderBibleView(c);
      return;
    }

    const copyBtn = e.target.closest("[data-bv-copy]");
    if (copyBtn) {
      const vs = Number(copyBtn.dataset.bvCopy);
      const book = await loadBibleBook(c.state.bibleBook);
      const chObj = book.chapters?.[String(c.state.bibleCh)];
      const afText = chObj?.af?.find((r) => r[0] === vs)?.[1] || "";
      const enText = chObj?.en?.find((r) => r[0] === vs)?.[1] || "";
      const mode = c.store.getBibleMode();
      if (mode === "parallel" && afText && enText) {
        c.copyText(`${afText}\n— ${book.af} ${c.state.bibleCh}:${vs}\n\n${enText}\n— ${book.en} ${c.state.bibleCh}:${vs}`);
      } else {
        const isEn = c.state.lang === "en";
        c.copyText(`${isEn ? enText : afText}\n— ${isEn ? book.en : book.af} ${c.state.bibleCh}:${vs}`);
      }
      return;
    }

    const bmBtn = e.target.closest("[data-bv-bookmark]");
    if (bmBtn) {
      const vs = Number(bmBtn.dataset.bvBookmark);
      const book = await loadBibleBook(c.state.bibleBook);
      const chObj = book.chapters?.[String(c.state.bibleCh)];
      const afText = chObj?.af?.find((r) => r[0] === vs)?.[1] || "";
      const enText = chObj?.en?.find((r) => r[0] === vs)?.[1] || "";
      const key = `${book.slug}:${c.state.bibleCh}:${vs}`;
      const before = c.store.getBibleBookmarks().some((b) => b.key === key);
      c.store.toggleBibleBookmark({
        key,
        book: book.slug,
        ch: Number(c.state.bibleCh),
        vs,
        refAf: `${book.af} ${c.state.bibleCh}:${vs}`,
        refEn: `${book.en} ${c.state.bibleCh}:${vs}`,
        textAf: afText,
        textEn: enText,
      });
      c.toast(before ? c.t("bibleBookmarkRemoved") : c.t("bibleBookmarkAdded"));
      renderBibleView(c);
      return;
    }

    const shareBtn = e.target.closest("[data-bv-share]");
    if (shareBtn) {
      const vs = Number(shareBtn.dataset.bvShare);
      const book = await loadBibleBook(c.state.bibleBook);
      const chObj = book.chapters?.[String(c.state.bibleCh)];
      const afText = chObj?.af?.find((r) => r[0] === vs)?.[1] || "";
      const enText = chObj?.en?.find((r) => r[0] === vs)?.[1] || "";
      c.openVerseCard({
        af: { ref: `${book.af} ${c.state.bibleCh}:${vs}`, text: afText },
        en: { ref: `${book.en} ${c.state.bibleCh}:${vs}`, text: enText },
      });
      return;
    }

    const jToggleBtn = e.target.closest("[data-bv-journal-toggle]");
    if (jToggleBtn) {
      const vs = Number(jToggleBtn.dataset.bvJournalToggle);
      const key = `${c.state.bibleBook}:${c.state.bibleCh}:${vs}`;
      bibleState.journalVerse = bibleState.journalVerse === key ? null : key;
      await renderBibleView(c);
      if (bibleState.journalVerse) {
        document.getElementById("bv-journal-input")?.focus();
      }
      return;
    }

    if (e.target.closest("#bv-journal-cancel")) {
      bibleState.journalVerse = null;
      renderBibleView(c);
      return;
    }

    if (e.target.closest("#bv-journal-save")) {
      const input = document.getElementById("bv-journal-input");
      const text = input?.value.trim();
      if (!text) return;
      const next = c.store.addEntry(text);
      if (next) {
        c.state.journal = next;
        bibleState.journalVerse = null;
        renderBibleView(c);
        c.toast(c.t("bibleAddedToJournal"));
      } else {
        c.toast(c.t("saveFailed"));
      }
      return;
    }

    const verseEl = e.target.closest(".bible-verse[data-verse-num]");
    if (verseEl && !e.target.closest(".verse-actions-bar")) {
      const num = Number(verseEl.dataset.verseNum);
      bibleState.activeVerse = bibleState.activeVerse === num ? null : num;
      bibleState.journalVerse = null;
      renderBibleView(c);
      return;
    }

    const tCopy = e.target.closest("[data-treasury-copy]");
    if (tCopy && treasuryData) {
      const col = (treasuryData.collections || []).find((x) => x.slug === c.state.treasurySlug);
      const list = filterTreasuryPassages(col, bibleState.treasuryQuery);
      const p = list[Number(tCopy.dataset.treasuryCopy)];
      if (p) {
        const v = c.L(p);
        c.copyText(`${v.text}\n— ${v.ref}`);
      }
      return;
    }

    const tShare = e.target.closest("[data-treasury-share]");
    if (tShare && treasuryData) {
      const col = (treasuryData.collections || []).find((x) => x.slug === c.state.treasurySlug);
      const list = filterTreasuryPassages(col, bibleState.treasuryQuery);
      const p = list[Number(tShare.dataset.treasuryShare)];
      if (p) {
        c.openVerseCard(p, p.field);
      }
    }
  });

  document.addEventListener("change", (e) => {
    const c = ctxRef;
    if (!c) return;
    if (e.target.id === "bible-book-select") {
      const book = e.target.value;
      bibleState.activeVerse = null;
      bibleState.journalVerse = null;
      c.navigateTo({ page: "bible", book, ch: 1 });
      return;
    }
    if (e.target.id === "bible-ch-select") {
      const book = e.target.dataset.book;
      const ch = Number(e.target.value) || 1;
      bibleState.activeVerse = null;
      bibleState.journalVerse = null;
      c.navigateTo({ page: "bible", book, ch });
    }
  });

  document.addEventListener("input", (e) => {
    const c = ctxRef;
    if (!c) return;

    if (e.target.id === "bible-search-input") {
      bibleState.searchQuery = e.target.value;
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => runKeywordSearch(bibleState.searchQuery, c), 180);
      return;
    }

    if (e.target.id === "treasury-search-input") {
      bibleState.treasuryQuery = e.target.value;
      if (c.state.treasurySlug && treasuryData) {
        const col = (treasuryData.collections || []).find((x) => x.slug === c.state.treasurySlug);
        const listHost = document.getElementById("treasury-passages-list");
        if (col && listHost) {
          listHost.innerHTML = renderTreasuryPassagesListHTML(
            c,
            filterTreasuryPassages(col, bibleState.treasuryQuery)
          );
        }
      } else if (treasuryData) {
        const resHost = document.getElementById("treasury-results");
        if (resHost) {
          const q = bibleState.treasuryQuery.trim().toLowerCase();
          const filteredCols = (treasuryData.collections || []).filter((col) => {
            if (!q) return true;
            const hay = [
              col.title?.af,
              col.title?.en,
              col.subtitle?.af,
              col.subtitle?.en,
              col.intro?.af,
              col.intro?.en,
              ...(col.passages || []).flatMap((p) => [p.field?.af, p.field?.en, p.af?.ref, p.en?.ref, p.af?.text, p.en?.text]),
            ]
              .filter(Boolean)
              .join(" ")
              .toLowerCase();
            return hay.includes(q);
          });
          resHost.innerHTML = renderTreasuryGridHTML(c, filteredCols);
        }
      }
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const verseEl = e.target.closest(".bible-verse[data-verse-num]");
    if (verseEl && !e.target.closest(".verse-actions-bar")) {
      e.preventDefault();
      verseEl.click();
    }
  });
}

function filterTreasuryPassages(col, query) {
  if (!col) return [];
  const q = String(query || "").trim().toLowerCase();
  return (col.passages || []).filter((p) => {
    if (!q) return true;
    const hay = [p.field?.af, p.field?.en, p.af?.ref, p.en?.ref, p.af?.text, p.en?.text]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return hay.includes(q);
  });
}
