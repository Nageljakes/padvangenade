/* Pad van Genade — local store.
   Wraps localStorage so private browsing, full quota, or corrupt JSON degrades
   gracefully instead of breaking the app. Nothing here ever leaves the device. */

const NAMESPACE = "pvg:";
const THEMES = new Set(["auto", "light", "dark", "sepia"]);
const TEXT_SIZES = new Set(["sm", "md", "lg"]);
const MAX_ITEMS = 500;

function safeGet(key) {
  try {
    return localStorage.getItem(NAMESPACE + key);
  } catch {
    return null;
  }
}

function safeSet(key, value) {
  try {
    localStorage.setItem(NAMESPACE + key, value);
    return true;
  } catch {
    return false;
  }
}

function safeRemove(key) {
  try {
    localStorage.removeItem(NAMESPACE + key);
    return true;
  } catch {
    return false;
  }
}

function readJSON(key, fallback) {
  const raw = safeGet(key);
  if (raw === null) return fallback;
  try {
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function writeJSON(key, value) {
  return safeSet(key, JSON.stringify(value));
}

function makeId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/* ---------------------------------------------------------------- language */

export function getLang() {
  const stored = safeGet("lang");
  if (stored === "af" || stored === "en") return stored;
  // Match <html lang="af"> by default on first visit so Afrikaans-first readers
  // and browsers with generic en-US OS locales land on Pad van Genade in Afrikaans,
  // while an explicit choice via setLang() is always honoured.
  return "af";
}

export const setLang = (lang) =>
  lang === "af" || lang === "en" ? safeSet("lang", lang) : false;

/* --------------------------------------------------------- reading comfort */

export function getTheme() {
  const stored = safeGet("theme");
  return THEMES.has(stored) ? stored : "auto";
}

export function setTheme(theme) {
  const next = THEMES.has(theme) ? theme : "auto";
  return safeSet("theme", next);
}

export function getTextSize() {
  const stored = safeGet("textSize");
  return TEXT_SIZES.has(stored) ? stored : "md";
}

export function setTextSize(size) {
  const next = TEXT_SIZES.has(size) ? size : "md";
  return safeSet("textSize", next);
}

/* ------------------------------------------------------------------- saved */

const validIds = (ids, allowed) =>
  Array.isArray(ids) ? ids.filter((id) => typeof id === "string" && allowed.has(id)) : [];

export function loadSaved(validTopicIds = []) {
  const allowed = new Set(validTopicIds);
  const rawJournal = readJSON("journal", []);
  const rawPositions = readJSON("positions", {});
  const rawStreak = readJSON("streak", { count: 0, last: "" });

  return {
    saved: validIds(readJSON("savedTopics", []), allowed),
    journal: Array.isArray(rawJournal) ? rawJournal : [],
    positions: rawPositions && typeof rawPositions === "object" && !Array.isArray(rawPositions) ? rawPositions : {},
    streak:
      rawStreak && typeof rawStreak === "object" && typeof rawStreak.count === "number"
        ? { count: rawStreak.count, last: String(rawStreak.last || "") }
        : { count: 0, last: "" },
    seenIntro: safeGet("seenIntro") === "1",
    theme: getTheme(),
    textSize: getTextSize(),
    journeys: getJourneys(),
    prayers: getPrayers(),
    savedPrayers: getSavedPrayers(),
    lastMood: getLastMood(),
  };
}

export function toggleSavedTopic(id, current) {
  const base = Array.isArray(current) ? current : readJSON("savedTopics", []);
  const next = base.includes(id) ? base.filter((x) => x !== id) : [...base, id];
  writeJSON("savedTopics", next);
  return next;
}

export const savePositions = (positions) =>
  writeJSON("positions", positions && typeof positions === "object" ? positions : {});

export const saveStreak = (streak) =>
  writeJSON("streak", streak && typeof streak === "object" ? streak : { count: 0, last: "" });

export const markIntroSeen = () => safeSet("seenIntro", "1");

/* ----------------------------------------------------------------- journal */

export function addEntry(text, meta = {}) {
  const trimmed = String(text || "").trim();
  if (!trimmed) return [];
  const topicSlug = typeof meta?.topicSlug === "string" && meta.topicSlug.trim() ? meta.topicSlug.trim() : undefined;
  const mood = typeof meta?.mood === "string" && meta.mood.trim() ? meta.mood.trim() : undefined;
  const entry = {
    id: makeId(),
    at: new Date().toISOString(),
    text: trimmed,
    ...(topicSlug ? { topicSlug } : {}),
    ...(mood ? { mood } : {}),
  };
  const existing = readJSON("journal", []);
  const next = [entry, ...(Array.isArray(existing) ? existing : [])].slice(0, MAX_ITEMS);
  return writeJSON("journal", next) ? next : null;
}

export function removeEntry(id) {
  const existing = readJSON("journal", []);
  const next = (Array.isArray(existing) ? existing : []).filter((e) => e.id !== id);
  return writeJSON("journal", next) ? next : null;
}

/* ---------------------------------------------------------------- journeys */

function normalizeJourneys(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const clean = {};
  for (const [slug, days] of Object.entries(raw)) {
    if (typeof slug !== "string" || !Array.isArray(days)) continue;
    const nums = [...new Set(days.map(Number).filter((n) => Number.isInteger(n) && n >= 1 && n <= 31))].sort(
      (a, b) => a - b
    );
    if (nums.length) clean[slug] = nums;
  }
  return clean;
}

export function getJourneys() {
  return normalizeJourneys(readJSON("journeys", {}));
}

export function toggleJourneyDay(slug, dayNum) {
  if (typeof slug !== "string" || !slug.trim()) return getJourneys();
  const day = Number(dayNum);
  if (!Number.isInteger(day) || day < 1) return getJourneys();
  const all = getJourneys();
  const current = all[slug] || [];
  const nextDays = current.includes(day)
    ? current.filter((d) => d !== day)
    : [...current, day].sort((a, b) => a - b);
  if (nextDays.length) all[slug] = nextDays;
  else delete all[slug];
  writeJSON("journeys", all);
  return all;
}

export function resetJourney(slug) {
  const all = getJourneys();
  if (slug in all) {
    delete all[slug];
    writeJSON("journeys", all);
  }
  return all;
}

/* --------------------------------------------------------- personal prayers */

function normalizePrayers(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item) => item && typeof item === "object" && typeof item.text === "string" && item.text.trim())
    .slice(0, MAX_ITEMS)
    .map((item) => ({
      id: typeof item.id === "string" && item.id ? item.id : makeId(),
      at: typeof item.at === "string" && item.at ? item.at : new Date().toISOString(),
      text: item.text.trim(),
      category: typeof item.category === "string" && item.category ? item.category : "algemeen",
      answered: Boolean(item.answered),
      ...(item.answered && typeof item.answeredAt === "string" ? { answeredAt: item.answeredAt } : {}),
      ...(typeof item.note === "string" && item.note.trim() ? { note: item.note.trim() } : {}),
    }));
}

export function getPrayers() {
  return normalizePrayers(readJSON("prayers", []));
}

export function addPrayer({ text, category = "algemeen" } = {}) {
  const trimmed = String(text || "").trim();
  if (!trimmed) return null;
  const item = {
    id: makeId(),
    at: new Date().toISOString(),
    text: trimmed,
    category: typeof category === "string" && category.trim() ? category.trim() : "algemeen",
    answered: false,
  };
  const next = [item, ...getPrayers()].slice(0, MAX_ITEMS);
  return writeJSON("prayers", next) ? next : null;
}

export function togglePrayerAnswered(id, note) {
  const list = getPrayers();
  const next = list.map((item) => {
    if (item.id !== id) return item;
    const nowAnswered = !item.answered;
    const cleanNote = typeof note === "string" ? note.trim() : item.note;
    if (nowAnswered) {
      return {
        ...item,
        answered: true,
        answeredAt: new Date().toISOString(),
        ...(cleanNote ? { note: cleanNote } : {}),
      };
    }
    const reopened = {
      id: item.id,
      at: item.at,
      text: item.text,
      category: item.category,
      answered: false,
    };
    if (note !== null && cleanNote) reopened.note = cleanNote;
    return reopened;
  });
  return writeJSON("prayers", next) ? next : null;
}

export function deletePrayer(id) {
  const next = getPrayers().filter((item) => item.id !== id);
  return writeJSON("prayers", next) ? next : null;
}

/* ----------------------------------------------------------- saved prayers */

export function getSavedPrayers() {
  const raw = readJSON("savedPrayers", []);
  return Array.isArray(raw) ? raw.filter((id) => typeof id === "string" && id.trim()) : [];
}

export function toggleSavedPrayer(id, current) {
  if (typeof id !== "string" || !id.trim()) return getSavedPrayers();
  const base = Array.isArray(current) ? current : getSavedPrayers();
  const next = base.includes(id) ? base.filter((x) => x !== id) : [...base, id];
  writeJSON("savedPrayers", next);
  return next;
}

/* -------------------------------------------------------------------- mood */

export function getLastMood() {
  const stored = safeGet("mood");
  return typeof stored === "string" && stored.trim() ? stored.trim() : "";
}

export function setLastMood(id) {
  if (!id || typeof id !== "string" || !id.trim()) {
    safeRemove("mood");
    return true;
  }
  return safeSet("mood", id.trim());
}

/* ---------------------------------------------------- backup / clear / misc */

export function exportAllData() {
  return {
    app: "pad-van-genade",
    version: 2,
    exportedAt: new Date().toISOString(),
    data: {
      lang: getLang(),
      theme: getTheme(),
      textSize: getTextSize(),
      savedTopics: readJSON("savedTopics", []),
      journal: readJSON("journal", []),
      positions: readJSON("positions", {}),
      streak: readJSON("streak", { count: 0, last: "" }),
      seenIntro: safeGet("seenIntro") === "1",
      journeys: getJourneys(),
      prayers: getPrayers(),
      savedPrayers: getSavedPrayers(),
      mood: getLastMood(),
    },
  };
}

export function importAllData(payload) {
  let parsed = payload;
  if (typeof payload === "string") {
    try {
      parsed = JSON.parse(payload);
    } catch {
      return { ok: false, error: "invalid_json" };
    }
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { ok: false, error: "invalid_format" };
  }

  const src =
    parsed.data && typeof parsed.data === "object" && !Array.isArray(parsed.data)
      ? parsed.data
      : parsed;

  const hasKnownField = [
    "journal",
    "savedTopics",
    "journeys",
    "prayers",
    "savedPrayers",
    "positions",
    "streak",
    "lang",
    "theme",
    "textSize",
  ].some((k) => k in src);

  if (!hasKnownField) {
    return { ok: false, error: "invalid_format" };
  }

  let wrote = true;

  if (src.lang === "af" || src.lang === "en") wrote = setLang(src.lang) && wrote;
  if (THEMES.has(src.theme)) wrote = setTheme(src.theme) && wrote;
  if (TEXT_SIZES.has(src.textSize)) wrote = setTextSize(src.textSize) && wrote;

  if (Array.isArray(src.savedTopics)) {
    const cleanTopics = [...new Set(src.savedTopics.filter((s) => typeof s === "string" && s.trim()))];
    wrote = writeJSON("savedTopics", cleanTopics) && wrote;
  }

  if (Array.isArray(src.journal)) {
    const cleanJournal = src.journal
      .filter((e) => e && typeof e === "object" && typeof e.text === "string" && e.text.trim())
      .slice(0, MAX_ITEMS)
      .map((e) => ({
        id: typeof e.id === "string" && e.id ? e.id : makeId(),
        at: typeof e.at === "string" && e.at ? e.at : new Date().toISOString(),
        text: e.text.trim(),
        ...(typeof e.topicSlug === "string" && e.topicSlug.trim() ? { topicSlug: e.topicSlug.trim() } : {}),
        ...(typeof e.mood === "string" && e.mood.trim() ? { mood: e.mood.trim() } : {}),
      }));
    wrote = writeJSON("journal", cleanJournal) && wrote;
  }

  if (src.positions && typeof src.positions === "object" && !Array.isArray(src.positions)) {
    const cleanPos = {};
    for (const [k, v] of Object.entries(src.positions)) {
      if (typeof k === "string" && Number.isInteger(Number(v)) && Number(v) >= 0) {
        cleanPos[k] = Number(v);
      }
    }
    wrote = writeJSON("positions", cleanPos) && wrote;
  }

  if (src.streak && typeof src.streak === "object" && !Array.isArray(src.streak)) {
    const count = Math.max(0, Number(src.streak.count) || 0);
    const last = typeof src.streak.last === "string" ? src.streak.last : "";
    wrote = writeJSON("streak", { count, last }) && wrote;
  }

  if (src.seenIntro === true) wrote = markIntroSeen() && wrote;

  if (src.journeys && typeof src.journeys === "object") {
    wrote = writeJSON("journeys", normalizeJourneys(src.journeys)) && wrote;
  }

  if (Array.isArray(src.prayers)) {
    wrote = writeJSON("prayers", normalizePrayers(src.prayers)) && wrote;
  }

  if (Array.isArray(src.savedPrayers)) {
    const cleanSavedPrayers = [...new Set(src.savedPrayers.filter((s) => typeof s === "string" && s.trim()))];
    wrote = writeJSON("savedPrayers", cleanSavedPrayers) && wrote;
  }

  if (typeof src.mood === "string") {
    wrote = setLastMood(src.mood) && wrote;
  }

  if (!wrote) return { ok: false, error: "storage_failed" };

  return {
    ok: true,
    counts: {
      journal: readJSON("journal", []).length,
      savedTopics: readJSON("savedTopics", []).length,
      prayers: getPrayers().length,
      journeys: Object.keys(getJourneys()).length,
    },
  };
}

export function clearAllData() {
  try {
    const toRemove = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(NAMESPACE)) toRemove.push(k);
    }
    toRemove.forEach((k) => localStorage.removeItem(k));
    return true;
  } catch {
    return false;
  }
}

export function storageWorks() {
  try {
    const k = NAMESPACE + "probe";
    localStorage.setItem(k, "1");
    localStorage.removeItem(k);
    return true;
  } catch {
    return false;
  }
}
