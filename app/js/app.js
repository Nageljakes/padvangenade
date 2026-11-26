/* Pad van Genade — application shell.
   Zero-dependency, offline-first vanilla ES module SPA. */

import { STRINGS, ABOUT, CREATOR } from "./i18n.js";
import * as store from "./store.js";
import { createBreatheController } from "./breathe.js";
import { openShareCardModal } from "./share-card.js";
import {
  renderBibleView,
  renderTreasuryView,
  bindBibleEvents,
  buildBibleDeepLink,
} from "./bible.js";

const DEFAULT_HEROES = [
  "karoo-sunrise",
  "fynbos-dawn",
  "highveld-clearing",
  "sanctuary-light",
  "drakensberg",
  "tablemount",
  "sunflowers",
  "springbok",
];

const state = {
  lang: store.getLang(),
  theme: store.getTheme(),
  textSize: store.getTextSize(),
  content: null,
  daily: null,
  journeysData: null,
  prayersData: null,
  help: null,
  credits: null,

  page: "today", // today | struggles | topic | bible | treasury | journeys | journey | prayer | breathe | mypath | help | about
  topicSlug: null,
  passageIdx: 0,
  journeySlug: null,
  journeyDay: 1,
  bibleBook: null,
  bibleCh: null,
  bibleVs: null,
  treasurySlug: null,
  breatheIdx: 0,

  // Struggles filters
  group: "all",
  saOnly: false,
  query: "",

  // Mood triage
  lastMood: store.getLastMood(),

  // Prayer room
  prayerTab: "library", // library | personal | breathe
  prayerCategory: "all", // all | saved | <catId>
  personalPrayerFilter: "active", // active | answered
  answeringPrayerId: null,

  // My Path
  journalFilter: "all", // all | topic
  journalDraft: "",
  quickJournalOpen: false,

  // Help filters
  helpMode: "me", // me | someone
  helpTag: "all",
  helpUrgentOnly: false,

  // Persisted user data
  saved: [],
  journal: [],
  positions: {},
  streak: { count: 0, last: "" },
  journeys: {},
  prayers: [],
  savedPrayers: [],

  // Runtime
  dailyIndex: 0,
  online: navigator.onLine,
  comfortOpen: false,
  deferredInstallPrompt: null,
};

const breatheCtrl = createBreatheController();
let booted = false;
let searchTimer = null;
let toastTimer = null;

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const t = (key) => STRINGS[state.lang]?.[key] ?? STRINGS.af[key] ?? key;
const getStr = (key, fallbackAf, fallbackEn) => {
  const v = t(key);
  if (v && v !== key) return v;
  return state.lang === "en" ? fallbackEn : fallbackAf;
};
const L = (obj) => {
  if (!obj) return "";
  if (typeof obj === "string") return obj;
  return obj[state.lang] ?? obj.af ?? obj.en ?? "";
};

function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function fmt(template, vars = {}) {
  return String(template || "").replace(/\{(\w+)\}/g, (_, k) =>
    vars[k] !== undefined ? String(vars[k]) : `{${k}}`
  );
}

function localISODate(d = new Date()) {
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

function heroSlugs() {
  const list = state.credits?.heroes;
  return Array.isArray(list) && list.length ? list : DEFAULT_HEROES;
}

function heroForToday() {
  const heroes = heroSlugs();
  const now = new Date();
  const start = new Date(now.getFullYear(), 0, 0);
  const day = Math.floor((now - start) / 86400000);
  return heroes[((day % heroes.length) + heroes.length) % heroes.length];
}

function timeGreeting() {
  const h = new Date().getHours();
  if (h >= 5 && h < 12) return t("greetingMorning");
  if (h >= 12 && h < 17) return t("greetingAfternoon");
  if (h >= 17 && h < 22) return t("greetingEvening");
  return t("greetingNight");
}

function applyComfort() {
  document.documentElement.dataset.theme = state.theme;
  document.documentElement.dataset.size = state.textSize;
  document.documentElement.lang = t("htmlLang");
}

/* ------------------------------------------------------------------- boot */

async function loadJSON(url) {
  const res = await fetch(url, { cache: "no-cache" });
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return res.json();
}

async function boot() {
  applyComfort();
  renderShell();
  bindGlobal();

  try {
    const [content, daily, journeysData, prayersData, help, credits] =
      await Promise.all([
        loadJSON("data/content.json"),
        loadJSON("data/daily.json").catch(() => ({ entries: [] })),
        loadJSON("data/journeys.json").catch(() => ({ journeys: [] })),
        loadJSON("data/prayers.json").catch(() => ({
          categories: [],
          prayers: [],
          breathPrayers: [],
        })),
        loadJSON("data/help.json").catch(() => ({ emergency: [], cards: [] })),
        loadJSON("assets/img/credits.json").catch(() => ({
          heroes: DEFAULT_HEROES,
          images: [],
        })),
      ]);

    state.content = content;
    state.daily = daily;
    state.journeysData = journeysData;
    state.prayersData = prayersData;
    state.help = help;
    state.credits = credits;

    const validSlugs = (content.topics || []).map((x) => x.slug);
    Object.assign(state, store.loadSaved(validSlugs));
    applyComfort();

    state.dailyIndex = dailyIndexForToday();
    markVisit();

    const parsed = parseHash();
    navigateTo(parsed, { replace: true, skipScroll: true });
    booted = true;
  } catch (err) {
    renderFatal(err);
  }

  registerSW();
}

/* ------------------------------------------------------------------ route */

function parseHash() {
  const raw = (location.hash || "").replace(/^#\/?/, "").trim();
  const parts = raw.split("/");
  const head = parts[0] || "";
  const param = parts[1] ? decodeURIComponent(parts[1]) : null;

  switch (head) {
    case "":
    case "today":
      return { page: "today" };
    case "struggles":
    case "struggle":
      if (param) return { page: "topic", slug: param };
      return { page: "struggles" };
    case "topic":
      return { page: "topic", slug: param };
    case "bible": {
      const book = param ? param.toLowerCase() : null;
      const ch = parts[2] ? Math.max(1, Number(parts[2]) || 1) : book ? 1 : null;
      const vs = parts[3] ? Math.max(1, Number(parts[3]) || 0) || null : null;
      return { page: "bible", book, ch, vs };
    }
    case "treasury":
      return { page: "treasury", slug: param };
    case "journeys":
      return { page: "journeys" };
    case "journey":
      return param ? { page: "journey", slug: param } : { page: "journeys" };
    case "prayer":
      return { page: "prayer" };
    case "breathe":
      return { page: "breathe" };
    case "mypath":
    case "journal":
    case "share":
      return { page: "mypath" };
    case "help":
      return { page: "help" };
    case "about":
      return { page: "about" };
    default:
      return { page: "today" };
  }
}

function buildHash({ page, slug, book, ch, vs }) {
  if (page === "topic" && slug) return `#topic/${encodeURIComponent(slug)}`;
  if (page === "journey" && slug) return `#journey/${encodeURIComponent(slug)}`;
  if (page === "treasury" && slug) return `#treasury/${encodeURIComponent(slug)}`;
  if (page === "bible") {
    if (book && ch && vs) return `#bible/${encodeURIComponent(book)}/${ch}/${vs}`;
    if (book && ch) return `#bible/${encodeURIComponent(book)}/${ch}`;
    if (book) return `#bible/${encodeURIComponent(book)}`;
    return "#bible";
  }
  return `#${page}`;
}

function navigateTo(target, { replace = false, skipScroll = false } = {}) {
  const prevPage = state.page;
  const page = target.page || "today";

  // Clean up timers when leaving active view
  if (prevPage !== page || (page === "prayer" && state.prayerTab !== "breathe")) {
    breatheCtrl.destroy();
  }

  state.page = page;
  state.comfortOpen = false;

  if (page === "bible") {
    state.bibleBook = target.book || null;
    state.bibleCh = target.book ? target.ch || 1 : null;
    state.bibleVs = target.book && target.vs ? target.vs : null;
  } else {
    state.bibleBook = null;
    state.bibleCh = null;
    state.bibleVs = null;
  }

  if (page === "treasury") {
    state.treasurySlug = target.slug || null;
  } else {
    state.treasurySlug = null;
  }

  if (page === "topic") {
    const found = state.content?.topics.find((x) => x.slug === target.slug);
    if (found) {
      state.topicSlug = found.slug;
      state.passageIdx = Math.min(
        state.positions[found.slug] ?? 0,
        Math.max(0, found.passages.length - 1)
      );
      state.quickJournalOpen = false;
    } else {
      state.topicSlug = null;
    }
  } else if (page === "journey") {
    const found = state.journeysData?.journeys?.find(
      (j) => j.slug === target.slug
    );
    if (found) {
      state.journeySlug = found.slug;
      const done = state.journeys[found.slug] || [];
      const nextUndone = found.days.find((d) => !done.includes(d.day));
      state.journeyDay = nextUndone ? nextUndone.day : 1;
    } else {
      state.page = "journeys";
    }
  }

  const nextHash = buildHash({
    page: state.page,
    slug:
      state.page === "topic"
        ? state.topicSlug
        : state.page === "journey"
        ? state.journeySlug
        : state.page === "treasury"
        ? state.treasurySlug
        : null,
    book: state.bibleBook,
    ch: state.bibleCh,
    vs: state.bibleVs,
  });
  if (location.hash !== nextHash) {
    if (replace) history.replaceState(null, "", nextHash);
    else history.pushState(null, "", nextHash);
  }

  renderHeaderState();
  renderVisiblePage();

  if (!skipScroll && booted && !(state.page === "bible" && state.bibleVs)) {
    window.scrollTo({ top: 0, behavior: "auto" });
  }
  if (booted) {
    requestAnimationFrame(() => {
      const heading = $(`#page-${state.page} h1, #page-${state.page} h2`);
      if (heading) {
        heading.setAttribute("tabindex", "-1");
        heading.focus({ preventScroll: true });
      }
    });
  }
}

/* ----------------------------------------------------------------- render */

function renderAll() {
  applyComfort();
  renderShellText();
  renderHeaderState();
  renderVisiblePage();
  renderFooter();
}

function renderVisiblePage() {
  $$(".page").forEach((el) => {
    el.hidden = el.id !== `page-${state.page}`;
  });

  const renderers = {
    today: renderToday,
    struggles: renderStruggles,
    topic: renderTopic,
    bible: () => renderBibleView(bibleCtx()),
    treasury: () => renderTreasuryView(bibleCtx()),
    journeys: renderJourneys,
    journey: renderJourneyReader,
    prayer: renderPrayerRoom,
    breathe: renderBreathePage,
    mypath: renderMyPath,
    help: renderHelp,
    about: renderAbout,
  };
  renderers[state.page]?.();
}

function bibleCtx() {
  return {
    state,
    t,
    L,
    esc,
    toast,
    copyText,
    openVerseCard,
    navigateTo,
    store,
  };
}

function renderShell() {
  document.getElementById("app").innerHTML = `
    <a class="skip-link" href="#main">${esc(t("skipToContent"))}</a>

    <header class="site-header">
      <div class="wrap site-header__inner">
        <a class="brand-link" href="#today" data-route="today">
          <img class="brand-link__mark" src="assets/icon.svg" alt="" width="28" height="28">
          <span class="brand-link__text" id="brand-title">${esc(t("brand"))}</span>
        </a>

        <nav class="nav__inner" id="top-nav" aria-label="${esc(t("navAriaLabel"))}"></nav>

        <div class="header-actions">
          <span class="offline-pill" id="offline-pill" hidden>${esc(t("offlineBadge"))}</span>
          <div class="langswitch" id="header-lang" role="group" aria-label="${esc(t("comfortLang"))}"></div>

          <div class="comfort-wrap">
            <button type="button" class="comfort-trigger" id="comfort-trigger"
                    aria-expanded="false" aria-controls="comfort-popover"
                    aria-label="${esc(t("comfortBtn"))}">
              <span aria-hidden="true">Aa</span>
            </button>
            <div class="comfort-popover" id="comfort-popover" hidden></div>
          </div>

          <a class="crisis-pill" href="#help" data-route="help" id="crisis-pill">${esc(t("crisisPill"))}</a>
        </div>
      </div>
    </header>

    <main id="main" tabindex="-1">
      <div class="wrap">
        <section class="page" id="page-today"></section>
        <section class="page" id="page-struggles" hidden></section>
        <section class="page" id="page-topic" hidden></section>
        <section class="page" id="page-bible" hidden></section>
        <section class="page" id="page-treasury" hidden></section>
        <section class="page" id="page-journeys" hidden></section>
        <section class="page" id="page-journey" hidden></section>
        <section class="page" id="page-prayer" hidden></section>
        <section class="page" id="page-breathe" hidden></section>
        <section class="page" id="page-mypath" hidden></section>
        <section class="page" id="page-help" hidden></section>
        <section class="page" id="page-about" hidden></section>
      </div>
    </main>

    <footer class="footer">
      <div class="wrap footer__inner">
        <div>
          <p class="footer__note" id="footer-note"></p>
          <p class="muted" style="margin:.45rem 0 0" id="footer-rights"></p>
        </div>
        <div>
          <div class="footer__links" id="footer-links"></div>
          <p class="footer__credit">
            <span id="footer-credit-label"></span>
            <a href="${esc(CREATOR.url)}" target="_blank" rel="noopener">${esc(CREATOR.name)}</a>
          </p>
        </div>
      </div>
    </footer>

    <nav class="bottom-nav" id="bottom-nav" aria-label="${esc(t("navMobileAriaLabel"))}"></nav>
    <div class="toast" id="toast" role="status" aria-live="polite"></div>
  `;

  renderShellText();
  renderFooter();
}

function renderShellText() {
  const skip = $(".skip-link");
  if (skip) skip.textContent = t("skipToContent");
  const brand = $("#brand-title");
  if (brand) brand.textContent = t("brand");
  const crisis = $("#crisis-pill");
  if (crisis) crisis.textContent = t("crisisPill");
  document.title = `${t("brand")} — ${t("tagline")}`;
}

function renderHeaderState() {
  const navItems = [
    ["today", t("navToday")],
    ["struggles", t("navStruggle")],
    ["bible", getStr("navBible", "Bybel", "Bible")],
    ["journeys", t("navJourneys")],
    ["prayer", t("navPrayer")],
    ["mypath", t("navMyPath")],
    ["help", t("navHelp")],
    ["about", t("navAbout")],
  ];

  const activeNav =
    state.page === "topic"
      ? "struggles"
      : state.page === "journey"
      ? "journeys"
      : state.page === "treasury"
      ? "bible"
      : state.page === "breathe"
      ? "prayer"
      : state.page;

  const topNav = $("#top-nav");
  if (topNav) {
    topNav.setAttribute("aria-label", t("navAriaLabel"));
    topNav.innerHTML = navItems
      .map(
        ([id, label]) =>
          `<a class="nav__link" href="#${id}" data-route="${id}"${
            activeNav === id ? ' aria-current="page"' : ""
          }>${esc(label)}</a>`
      )
      .join("");
  }

  const headerLang = $("#header-lang");
  if (headerLang) {
    headerLang.innerHTML = ["af", "en"]
      .map(
        (code) =>
          `<button type="button" data-lang="${code}" aria-pressed="${
            state.lang === code
          }" lang="${code}">${code.toUpperCase()}</button>`
      )
      .join("");
  }

  const offlinePill = $("#offline-pill");
  if (offlinePill) {
    offlinePill.hidden = state.online;
    offlinePill.textContent = t("offlineBadge");
  }

  const crisis = $("#crisis-pill");
  if (crisis) {
    if (state.page === "help") crisis.setAttribute("aria-current", "page");
    else crisis.removeAttribute("aria-current");
  }

  renderComfortPopover();
  renderBottomNav(activeNav);
}

function renderComfortPopover() {
  const trigger = $("#comfort-trigger");
  const pop = $("#comfort-popover");
  if (!trigger || !pop) return;

  trigger.setAttribute("aria-expanded", String(state.comfortOpen));
  trigger.setAttribute("aria-label", t("comfortBtn"));
  pop.hidden = !state.comfortOpen;

  const themes = [
    ["auto", t("themeAuto")],
    ["light", t("themeLight")],
    ["dark", t("themeDark")],
    ["sepia", t("themeSepia")],
  ];
  const sizes = [
    ["sm", t("sizeSm")],
    ["md", t("sizeMd")],
    ["lg", t("sizeLg")],
  ];

  pop.innerHTML = `
    <p class="comfort-popover__title">${esc(t("comfortTitle"))}</p>

    <div class="comfort-group">
      <span class="comfort-group__label">${esc(t("comfortTheme"))}</span>
      <div class="seg-control" role="group" aria-label="${esc(t("comfortTheme"))}">
        ${themes
          .map(
            ([id, label]) => `
          <button type="button" class="seg-btn" data-set-theme="${id}" aria-pressed="${
              state.theme === id
            }">
            <span class="theme-dot theme-dot--${id}" aria-hidden="true"></span>
            <span>${esc(label)}</span>
          </button>`
          )
          .join("")}
      </div>
    </div>

    <div class="comfort-group">
      <span class="comfort-group__label">${esc(t("comfortTextSize"))}</span>
      <div class="seg-control" role="group" aria-label="${esc(t("comfortTextSize"))}">
        ${sizes
          .map(
            ([id, label]) => `
          <button type="button" class="seg-btn" data-set-size="${id}" aria-pressed="${
              state.textSize === id
            }">${esc(label)}</button>`
          )
          .join("")}
      </div>
    </div>

    <div class="comfort-group">
      <span class="comfort-group__label">${esc(t("comfortLang"))}</span>
      <div class="seg-control" role="group" aria-label="${esc(t("comfortLang"))}">
        <button type="button" class="seg-btn" data-lang="af" aria-pressed="${
          state.lang === "af"
        }">${esc(t("langLabelAf"))}</button>
        <button type="button" class="seg-btn" data-lang="en" aria-pressed="${
          state.lang === "en"
        }">${esc(t("langLabelEn"))}</button>
      </div>
    </div>
  `;
}

function renderBottomNav(activeNav) {
  const nav = $("#bottom-nav");
  if (!nav) return;
  nav.setAttribute("aria-label", t("navMobileAriaLabel"));

  const items = [
    [
      "today",
      t("navToday"),
      `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>`,
    ],
    [
      "struggles",
      t("navStruggle"),
      `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`,
    ],
    [
      "bible",
      getStr("navBible", "Bybel", "Bible"),
      `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>`,
    ],
    [
      "prayer",
      t("navPrayer"),
      `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M12 21s-7-4.5-9-9.5A5.4 5.4 0 0 1 12 6a5.4 5.4 0 0 1 9 5.5c-2 5-9 9.5-9 9.5z"/></svg>`,
    ],
    [
      "help",
      t("navHelp"),
      `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/></svg>`,
    ],
  ];

  nav.innerHTML = items
    .map(
      ([id, label, icon]) => `
      <a class="bottom-nav__item" href="#${id}" data-route="${id}"${
        activeNav === id ? ' aria-current="page"' : ""
      }>
        ${icon}
        <span>${esc(label)}</span>
      </a>`
    )
    .join("");
}

function renderFooter() {
  const note = $("#footer-note");
  if (note) note.textContent = t("footerNote");
  const rights = $("#footer-rights");
  if (rights) rights.textContent = t("rights");
  const label = $("#footer-credit-label");
  if (label) label.textContent = `${L(CREATOR.label)} `;
  const links = $("#footer-links");
  if (links) {
    links.innerHTML = `
      <a href="#bible" data-route="bible">${esc(getStr("navBible", "Bybel", "Bible"))}</a>
      <a href="#treasury" data-route="treasury">${esc(getStr("navTreasury", "Beloftes", "Promises"))}</a>
      <a href="#journeys" data-route="journeys">${esc(t("navJourneys"))}</a>
      <a href="#mypath" data-route="mypath">${esc(t("navMyPath"))}</a>
      <a href="#breathe" data-route="breathe">${esc(t("navBreathe"))}</a>
      <a href="#help" data-route="help">${esc(t("navHelp"))}</a>
      <a href="#about" data-route="about">${esc(t("navAbout"))}</a>
    `;
  }
}

/* ------------------------------------------------------------------ today */

function dailyIndexForToday() {
  const now = new Date();
  const day = Math.floor(
    (Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) -
      Date.UTC(now.getFullYear(), 0, 1)) /
      86400000
  );
  const total = state.daily?.entries?.length || 0;
  return total ? ((day % total) + total) % total : 0;
}

function markVisit() {
  const today = localISODate();
  if (state.streak.last === today) return;
  const prev = new Date();
  prev.setDate(prev.getDate() - 1);
  const yesterday = localISODate(prev);
  state.streak = {
    count: state.streak.last === yesterday ? state.streak.count + 1 : 1,
    last: today,
  };
  store.saveStreak(state.streak);
}

function todayEntry() {
  const entries = state.daily?.entries || [];
  if (!entries.length) return null;
  return entries[state.dailyIndex % entries.length] || entries[0];
}

function verseBlock(entry, { showOther = false } = {}) {
  const primary = L(entry);
  const otherLang = state.lang === "af" ? "en" : "af";
  const other = entry[otherLang];
  const otherLabel = otherLang === "af" ? "Afrikaans (1953)" : "English (BSB)";
  return `
    <div class="verse">
      ${entry.field ? `<span class="verse__field">${esc(L(entry.field))}</span>` : ""}
      <span class="verse__ref">${esc(primary.ref)}</span>
      <p class="verse__text">${esc(primary.text)}</p>
      ${
        showOther && other
          ? `<div class="verse__alt">
               <span class="verse__ref" lang="${otherLang}">${esc(other.ref)} · ${otherLabel}</span>
               <p class="verse__text" lang="${otherLang}">${esc(other.text)}</p>
             </div>`
          : ""
      }
    </div>`;
}

function renderToday() {
  const host = $("#page-today");
  if (!host || !state.content) return;

  const heroId = heroForToday();
  const entry = todayEntry();
  const defaultDailyIdx = dailyIndexForToday();
  const browsingOtherVerse = state.dailyIndex !== defaultDailyIdx;

  const moods = state.content.moods || [];
  const saTopics = (state.content.topics || [])
    .filter((x) => x.saContext)
    .slice(0, 4);
  const featuredJourneys = (state.journeysData?.journeys || []).slice(0, 3);
  const dailyChapterHref = entry?.loc ? buildBibleDeepLink(entry.loc, state.lang) : "";

  host.innerHTML = `
    <section class="today-hero">
      <picture class="today-hero__media">
        <source srcset="assets/img/${esc(heroId)}.webp" type="image/webp">
        <img src="assets/img/${esc(heroId)}.jpg" alt="" decoding="async">
      </picture>
      <div class="today-hero__inner">
        <div class="today-hero__copy">
          <p class="today-hero__greeting">${esc(timeGreeting())} · ${esc(t("mastEyebrow"))}</p>
          <h1>${esc(t("brand"))}</h1>
          <p class="today-hero__tag">${esc(t("mastTag"))}</p>
        </div>
        <div class="today-hero__actions">
          <a class="btn btn--hero" href="#struggles" data-route="struggles">${esc(t("tellMeWhat"))}</a>
          <a class="btn btn--hero" href="#bible" data-route="bible">${esc(getStr("navBible", "Bybel", "Bible"))}</a>
        </div>
      </div>
    </section>

    <section class="daily-card" aria-labelledby="daily-verse-heading">
      <div class="daily-card__top">
        <p class="eyebrow" id="daily-verse-heading" style="margin:0">${esc(t("todayVerseFor"))}</p>
        ${
          state.streak.count >= 1
            ? `<span class="streak-pill">${esc(t("streak"))}: ${state.streak.count} ${esc(
                state.streak.count === 1 ? t("dayOf") : t("daysLabel")
              )}</span>`
            : ""
        }
      </div>

      ${entry ? verseBlock(entry, { showOther: true }) : `<p class="muted">${esc(t("searchNone"))}</p>`}

      ${
        entry
          ? `<div class="btn-row" style="margin-top:1rem">
              <button type="button" class="btn btn--primary" id="daily-share-card">${esc(t("shareCardBtn"))}</button>
              <button type="button" class="btn" id="daily-copy">${esc(t("copyVerse"))}</button>
              ${
                dailyChapterHref
                  ? `<a class="chapter-link btn btn--soft" href="${esc(dailyChapterHref)}" data-bible-nav="${esc(dailyChapterHref)}">${esc(
                      getStr("readFullChapter", "Lees hele hoofstuk", "Read full chapter")
                    )} →</a>`
                  : ""
              }
              <button type="button" class="btn" id="daily-next">${esc(t("nextVerse"))}</button>
              ${
                browsingOtherVerse
                  ? `<button type="button" class="btn btn--quiet" id="daily-reset">${esc(t("backToToday"))}</button>`
                  : ""
              }
            </div>`
          : ""
      }
    </section>

    <section class="section-block" aria-labelledby="bible-spotlight-heading">
      <div class="sanctuary-promo">
        <div class="sanctuary-promo__copy">
          <h2 id="bible-spotlight-heading" style="margin-bottom:.35rem">${esc(t("bibleSpotlightHeading"))}</h2>
          <p class="muted" style="margin:0">${esc(t("bibleSpotlightIntro"))}</p>
        </div>
        <div class="btn-row">
          <a class="btn btn--primary" href="#bible" data-route="bible">${esc(t("bibleReadFullCta"))}</a>
          <a class="btn" href="#treasury" data-route="treasury">${esc(t("treasuryOpenCta"))}</a>
          <a class="btn btn--quiet" href="#mypath" data-route="mypath">${esc(t("navMyPath"))}</a>
        </div>
      </div>
    </section>

    <section class="section-block" aria-labelledby="mood-heading">
      <div class="section-head">
        <h2 id="mood-heading">${esc(t("moodHeading"))}</h2>
        ${
          state.lastMood
            ? `<button type="button" class="btn btn--quiet btn--sm" id="mood-clear">${esc(t("moodClear"))}</button>`
            : ""
        }
        <p class="section-head__sub">${esc(t("moodIntro"))}</p>
      </div>
      <div class="mood-grid">
        ${moods
          .map(
            (m) => `
          <button type="button" class="mood-btn" data-mood="${esc(m.id)}" aria-pressed="${
              state.lastMood === m.id
            }">
            <span class="mood-btn__title">${esc(L(m))}</span>
            ${m.desc ? `<span class="mood-btn__desc">${esc(L(m.desc))}</span>` : ""}
          </button>`
          )
          .join("")}
      </div>
      <div class="mood-panel" id="mood-panel" ${state.lastMood ? "" : "hidden"}>
        ${state.lastMood ? renderMoodPanelHTML(state.lastMood) : ""}
      </div>
    </section>

    <section class="section-block" aria-labelledby="sa-spotlight-heading">
      <div class="section-head">
        <h2 id="sa-spotlight-heading">${esc(t("saSpotlightHeading"))}</h2>
        <a class="btn btn--quiet btn--sm" href="#struggles" data-route="struggles">${esc(t("viewAllStruggles"))} →</a>
        <p class="section-head__sub">${esc(t("saSpotlightIntro"))}</p>
      </div>
      <div class="spotlight-grid">
        ${saTopics.map((topic) => topicCard(topic)).join("")}
      </div>
    </section>

    <section class="section-block" aria-labelledby="journeys-preview-heading">
      <div class="section-head">
        <h2 id="journeys-preview-heading">${esc(t("journeysPreviewHeading"))}</h2>
        <a class="btn btn--quiet btn--sm" href="#journeys" data-route="journeys">${esc(t("viewAllJourneys"))} →</a>
        <p class="section-head__sub">${esc(t("journeysPreviewIntro"))}</p>
      </div>
      <div class="journey-grid">
        ${featuredJourneys.map((j) => journeyCardHTML(j)).join("")}
      </div>
    </section>

    <section class="section-block">
      <div class="sanctuary-promo">
        <div class="sanctuary-promo__copy">
          <h2 style="margin-bottom:.35rem">${esc(t("breatheCardHeading"))}</h2>
          <p class="muted" style="margin:0">${esc(t("breatheCardIntro"))}</p>
        </div>
        <a class="btn btn--primary" href="#breathe" data-route="breathe">${esc(t("breatheCardCta"))}</a>
      </div>
    </section>

    <section class="section-block">
      <div class="crisis-strip">
        <p style="margin:0;max-width:44rem"><strong>${esc(t("crisisBannerText"))}</strong></p>
        <a class="btn btn--danger-outline" href="#help" data-route="help">${esc(t("crisisBannerCta"))}</a>
      </div>
    </section>
  `;
}

function renderMoodPanelHTML(moodId) {
  const moodObj = (state.content?.moods || []).find((m) => m.id === moodId);
  if (!moodObj) return "";

  const matchingTopics = (state.content?.topics || [])
    .filter((tp) => Array.isArray(tp.moods) && tp.moods.includes(moodId))
    .slice(0, 3);
  const matchingPrayer = (state.prayersData?.prayers || []).find(
    (p) => Array.isArray(p.moods) && p.moods.includes(moodId)
  );
  const matchingJourney = (state.journeysData?.journeys || []).find(
    (j) => Array.isArray(j.moods) && j.moods.includes(moodId)
  );

  return `
    <p class="eyebrow">${esc(L(moodObj))}</p>
    <div class="mood-panel__grid">
      <div>
        <h3 style="margin-bottom:.5rem">${esc(t("moodRecommendedTopics"))}</h3>
        ${
          matchingTopics.length
            ? `<div class="stack">${matchingTopics
                .map(
                  (tp) => `
              <a class="topic-card" href="#topic/${esc(tp.slug)}" data-open-topic="${esc(tp.slug)}" style="text-decoration:none">
                <span class="topic-card__name">${esc(L(tp.title))}</span>
                <span class="topic-card__summary">${esc(L(tp.intro))}</span>
              </a>`
                )
                .join("")}</div>`
            : `<p class="muted">${esc(t("moodNoMatch"))}</p>`
        }
      </div>

      <div class="stack">
        ${
          matchingPrayer
            ? `<div>
                <h3 style="margin-bottom:.45rem">${esc(t("moodTailoredPrayer"))}</h3>
                <div class="mood-panel__prayer">
                  <p style="margin:0">${esc(L(matchingPrayer.text))}</p>
                </div>
              </div>`
            : ""
        }
        ${
          matchingJourney
            ? `<div class="card card--soft">
                <p class="eyebrow">${esc(t("moodRecommendedJourney"))}</p>
                <h3 style="margin-bottom:.35rem">${esc(L(matchingJourney.title))}</h3>
                <p class="muted" style="margin-bottom:.85rem">${esc(L(matchingJourney.summary))}</p>
                <a class="btn btn--primary btn--sm" href="#journey/${esc(matchingJourney.slug)}" data-open-journey="${esc(
                  matchingJourney.slug
                )}">${esc(t("moodStartJourney"))}</a>
              </div>`
            : ""
        }
      </div>
    </div>
  `;
}

/* --------------------------------------------------------------- struggles */

function filteredTopics() {
  const topics = state.content?.topics || [];
  const q = state.query.trim().toLowerCase();

  return topics.filter((topic) => {
    if (state.saOnly && !topic.saContext) return false;
    if (state.group === "saved" && !state.saved.includes(topic.slug)) return false;
    if (state.group !== "all" && state.group !== "saved" && topic.group !== state.group) {
      return false;
    }
    if (!q) return true;

    const hay = [
      topic.title?.af,
      topic.title?.en,
      topic.intro?.af,
      topic.intro?.en,
      topic.saContext?.af,
      topic.saContext?.en,
      ...(topic.moods || []),
      ...(topic.passages || []).flatMap((p) => [
        p.af?.ref,
        p.af?.text,
        p.en?.ref,
        p.en?.text,
        p.field?.af,
        p.field?.en,
      ]),
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    return hay.includes(q);
  });
}

function renderStruggles() {
  const host = $("#page-struggles");
  if (!host || !state.content) return;

  const groups = state.content.groups || [];
  const totalCount = state.content.topics?.length || 0;

  host.innerHTML = `
    <div class="page-head">
      <p class="eyebrow">${esc(totalCount)} ${esc(t("topicsCount"))}</p>
      <h1>${esc(t("struggleHeading"))}</h1>
      <p>${esc(t("struggleIntro"))}</p>
    </div>

    <div class="search-panel">
      <label class="field__label" for="topic-search">${esc(t("searchLabel"))}</label>
      <input class="search" id="topic-search" type="search" autocomplete="off"
             placeholder="${esc(t("searchPlaceholder"))}" value="${esc(state.query)}">
      <div class="chips" style="margin-top:.9rem;margin-bottom:0" role="group" aria-label="${esc(t("filterAll"))}">
        <button type="button" class="chip" data-group="all" aria-pressed="${state.group === "all"}">${esc(t("filterAll"))}</button>
        <button type="button" class="chip" data-group="saved" aria-pressed="${state.group === "saved"}">${esc(t("filterSaved"))}</button>
        <button type="button" class="chip chip--sa" id="toggle-sa-only" aria-pressed="${state.saOnly}">${esc(t("saFocusFilter"))}</button>
        ${groups
          .map(
            (g) =>
              `<button type="button" class="chip" data-group="${esc(g.id)}" aria-pressed="${
                state.group === g.id
              }">${esc(L(g))}</button>`
          )
          .join("")}
      </div>
    </div>

    <div id="topic-results"></div>
  `;

  renderTopicResults();
}

function renderTopicResults() {
  const host = $("#topic-results");
  if (!host || !state.content) return;

  const list = filteredTopics();
  if (!list.length) {
    host.innerHTML = `<p class="muted center" style="padding:2rem 0">${esc(t("searchNone"))}</p>`;
    return;
  }

  if (state.group === "all" && !state.query.trim() && !state.saOnly) {
    host.innerHTML = state.content.groups
      .map((group) => {
        const topics = list.filter((x) => x.group === group.id);
        if (!topics.length) return "";
        return `
          <section class="group-block">
            <div class="group-block__head">
              <h2>${esc(L(group))}</h2>
              <p>${esc(L(group.blurb))}</p>
            </div>
            <div class="topic-grid">${topics.map(topicCard).join("")}</div>
          </section>`;
      })
      .join("");
    return;
  }

  host.innerHTML = `<div class="topic-grid">${list.map(topicCard).join("")}</div>`;
}

function topicCard(topic) {
  const isSaved = state.saved.includes(topic.slug);
  const groupObj = state.content.groups.find((g) => g.id === topic.group);
  return `
    <a class="topic-card" href="#topic/${esc(topic.slug)}" data-open-topic="${esc(topic.slug)}"
       style="text-decoration:none" aria-pressed="${state.topicSlug === topic.slug}">
      <div class="topic-card__top">
        <span class="topic-card__name">${isSaved ? "★ " : ""}${esc(L(topic.title))}</span>
        ${topic.saContext ? `<span class="badge badge--sa">${esc(t("saFocusBadge"))}</span>` : ""}
      </div>
      <span class="topic-card__summary">${esc(L(topic.intro))}</span>
      <span class="topic-card__meta">${esc(L(groupObj))} · ${topic.passages.length} ${esc(t("passagesLabel"))}</span>
    </a>`;
}

/* ------------------------------------------------------------------- topic */

function renderTopic() {
  const host = $("#page-topic");
  if (!host || !state.content) return;

  const topic = state.content.topics.find((x) => x.slug === state.topicSlug);
  if (!topic) {
    host.innerHTML = `
      <div class="card measure--center center">
        <h2>${esc(t("noTopicSelected"))}</h2>
        <div class="btn-row" style="justify-content:center;margin-top:1rem">
          <a class="btn btn--primary" href="#struggles" data-route="struggles">${esc(t("browseTopics"))}</a>
        </div>
      </div>`;
    return;
  }

  if (state.passageIdx >= topic.passages.length) state.passageIdx = 0;
  const passage = topic.passages[state.passageIdx];
  const isSaved = state.saved.includes(topic.slug);
  const groupObj = state.content.groups.find((g) => g.id === topic.group);
  const pastoral = L(topic.pastoral);
  const topicChapterHref = passage?.loc ? buildBibleDeepLink(passage.loc, state.lang) : "";

  // Related topics: same group or overlapping moods
  const related = (state.content.topics || [])
    .filter((other) => other.slug !== topic.slug)
    .map((other) => {
      let score = other.group === topic.group ? 2 : 0;
      if (Array.isArray(topic.moods) && Array.isArray(other.moods)) {
        score += other.moods.filter((m) => topic.moods.includes(m)).length;
      }
      return { other, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((item) => item.other);

  // Contextual SA helplines matching topic.helpTags
  const helpTags = topic.helpTags || [];
  const contextualHelp = helpTags.length
    ? (state.help?.cards || [])
        .filter((c) => Array.isArray(c.tags) && c.tags.some((tag) => helpTags.includes(tag)))
        .slice(0, 3)
    : [];

  host.innerHTML = `
    <div class="measure--center">
      <div style="margin-bottom:1rem">
        <a class="btn btn--quiet btn--sm" href="#struggles" data-route="struggles">← ${esc(t("browseTopics"))}</a>
      </div>

      <article class="card reader">
        <header class="reader__head">
          <div style="display:flex;flex-wrap:wrap;gap:.5rem;align-items:center;margin-bottom:.4rem">
            <p class="eyebrow" style="margin:0">${esc(L(groupObj))}</p>
            ${topic.saContext ? `<span class="badge badge--sa">${esc(t("saFocusBadge"))}</span>` : ""}
          </div>
          <h1>${esc(L(topic.title))}</h1>
          <p class="muted" style="font-size:1rem;margin:0">${esc(L(topic.intro))}</p>
          ${
            topic.saContext
              ? `<div class="sa-context-box">
                   <strong>${esc(t("saContextHeading"))}:</strong> ${esc(L(topic.saContext))}
                 </div>`
              : ""
          }
        </header>

        ${
          topic.passages.length > 1
            ? `<div class="passage-tabs" role="tablist" aria-label="${esc(t("passagesLabel"))}">
                ${topic.passages
                  .map(
                    (p, idx) => `
                  <button type="button" class="passage-tab" data-passage-idx="${idx}"
                          aria-selected="${idx === state.passageIdx}">
                    ${esc(L(p).ref)}
                  </button>`
                  )
                  .join("")}
              </div>`
            : ""
        }

        ${verseBlock(passage, { showOther: true })}

        <div class="btn-row" style="margin-top:.85rem">
          <button type="button" class="btn btn--primary btn--sm" id="topic-share-card">${esc(t("shareCardBtn"))}</button>
          <button type="button" class="btn btn--sm" id="topic-copy-verse">${esc(t("copyVerse"))}</button>
          ${
            topicChapterHref
              ? `<a class="chapter-link btn btn--soft btn--sm" href="${esc(topicChapterHref)}" data-bible-nav="${esc(topicChapterHref)}">${esc(
                  getStr("readFullChapter", "Lees hele hoofstuk", "Read full chapter")
                )} →</a>`
              : ""
          }
          <button type="button" class="btn btn--sm" id="toggle-saved" data-topic="${esc(topic.slug)}" aria-pressed="${isSaved}">
            ${isSaved ? "★ " : "☆ "}${esc(isSaved ? t("savedTopic") : t("saveTopic"))}
          </button>
          <button type="button" class="btn btn--soft btn--sm" id="toggle-quick-journal">
            ${esc(t("writeHere"))}
          </button>
        </div>

        <div class="inline-journal" id="inline-journal" ${state.quickJournalOpen ? "" : "hidden"}>
          <label class="field__label" for="quick-journal-input">${esc(t("quickJournalHeading"))}</label>
          <div class="field" style="margin-bottom:.65rem">
            <textarea id="quick-journal-input" style="min-height:6.5rem"
                      placeholder="${esc(t("quickJournalPlaceholder"))}"></textarea>
          </div>
          <div class="btn-row">
            <button type="button" class="btn btn--primary btn--sm" id="quick-journal-save">${esc(t("quickJournalSave"))}</button>
          </div>
        </div>

        <section class="reader__section">
          <h3>${esc(t("whatSays"))}</h3>
          <p>${esc(pastoral.reflect)}</p>
        </section>

        <section class="reader__section">
          <h3>${esc(t("prayer"))}</h3>
          <div class="prayer-box"><p style="margin:0">${esc(pastoral.prayer)}</p></div>
        </section>

        <section class="reader__section reader__section--step">
          <h3>${esc(t("step"))}</h3>
          <div class="step-box"><p style="margin:0">${esc(pastoral.step)}</p></div>
        </section>

        ${
          topic.passages.length > 1
            ? `<nav class="pager" aria-label="${esc(t("passagesLabel"))}">
                <button type="button" class="btn" id="prev-passage">${esc(t("prev"))}</button>
                <span class="pager__pos">${state.passageIdx + 1} ${esc(t("verseOf"))} ${topic.passages.length}</span>
                <button type="button" class="btn" id="next-passage">${esc(t("next"))}</button>
              </nav>`
            : ""
        }
      </article>

      ${
        contextualHelp.length
          ? `<section class="help-strip" aria-labelledby="topic-help-heading">
               <div class="section-head" style="margin-bottom:.75rem">
                 <h3 id="topic-help-heading" style="margin:0">${esc(t("stepHelp"))}</h3>
                 <a class="btn btn--quiet btn--sm" href="#help" data-route="help">${esc(t("crisisBannerCta"))} →</a>
               </div>
               <div class="help-list">
                 ${contextualHelp.map((c) => helpCardHTML(c, { compact: true })).join("")}
               </div>
             </section>`
          : ""
      }

      ${
        related.length
          ? `<section class="related-topics" aria-labelledby="related-heading">
               <h3 id="related-heading" style="margin-bottom:.75rem">${esc(t("relatedTopicsHeading"))}</h3>
               <div class="related-grid">${related.map(topicCard).join("")}</div>
             </section>`
          : ""
      }
    </div>
  `;
}

/* ---------------------------------------------------------------- journeys */

function journeyCardHTML(j) {
  const done = state.journeys[j.slug] || [];
  const total = j.daysCount || j.days?.length || 7;
  const pct = Math.round((done.length / total) * 100);
  const completed = done.length >= total;
  const cta = done.length ? t("journeyContinue") : t("journeyStart");

  return `
    <article class="journey-card">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:.5rem">
        <h3 class="journey-card__title">${esc(L(j.title))}</h3>
        ${completed ? `<span class="badge badge--answered">${esc(t("journeyCompletedBadge"))}</span>` : ""}
      </div>
      <p class="journey-card__summary">${esc(L(j.summary))}</p>
      <div class="progress-meta">
        <span>${esc(fmt(t("journeyProgress"), { done: done.length, total }))}</span>
        <span>${pct}%</span>
      </div>
      <div class="progress-bar" aria-hidden="true">
        <div class="progress-bar__fill" style="width:${pct}%"></div>
      </div>
      <div style="margin-top:.35rem">
        <a class="btn btn--primary btn--sm" href="#journey/${esc(j.slug)}" data-open-journey="${esc(j.slug)}">${esc(cta)}</a>
      </div>
    </article>`;
}

function renderJourneys() {
  const host = $("#page-journeys");
  if (!host) return;
  const journeys = state.journeysData?.journeys || [];

  host.innerHTML = `
    <div class="page-head">
      <h1>${esc(t("journeysHeading"))}</h1>
      <p>${esc(t("journeysIntro"))}</p>
    </div>
    <div class="journey-grid">
      ${journeys.map((j) => journeyCardHTML(j)).join("")}
    </div>
  `;
}

function renderJourneyReader() {
  const host = $("#page-journey");
  if (!host) return;

  const journey = (state.journeysData?.journeys || []).find(
    (j) => j.slug === state.journeySlug
  );
  if (!journey) return navigateTo({ page: "journeys" }, { replace: true });

  const days = journey.days || [];
  const currentDay = days.find((d) => d.day === state.journeyDay) || days[0];
  const doneDays = state.journeys[journey.slug] || [];
  const isDayDone = doneDays.includes(currentDay.day);
  const allDone = doneDays.length >= days.length;
  const pct = Math.round((doneDays.length / days.length) * 100);
  const journeyChapterHref = currentDay.passage?.loc
    ? buildBibleDeepLink(currentDay.passage.loc, state.lang)
    : "";

  host.innerHTML = `
    <div class="measure--center">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:.5rem;margin-bottom:1rem">
        <a class="btn btn--quiet btn--sm" href="#journeys" data-route="journeys">← ${esc(t("journeyBackToList"))}</a>
        ${
          doneDays.length
            ? `<button type="button" class="btn btn--quiet btn--sm" id="journey-reset" data-slug="${esc(journey.slug)}">${esc(
                t("journeyReset")
              )}</button>`
            : ""
        }
      </div>

      <article class="card">
        <header class="reader__head">
          <p class="eyebrow">${esc(fmt(t("journeyProgress"), { done: doneDays.length, total: days.length }))}</p>
          <h1>${esc(L(journey.title))}</h1>
          <p class="muted">${esc(L(journey.summary))}</p>
          <div class="progress-bar" aria-hidden="true" style="margin-top:.85rem">
            <div class="progress-bar__fill" style="width:${pct}%"></div>
          </div>
        </header>

        <div class="day-tabs" role="tablist" aria-label="${esc(t("journeysHeading"))}">
          ${days
            .map((d) => {
              const done = doneDays.includes(d.day);
              const active = d.day === currentDay.day;
              return `
                <button type="button" class="day-tab${done ? " is-done" : ""}"
                        data-journey-day="${d.day}"
                        aria-current="${active ? "step" : "false"}">
                  ${done ? "✓ " : ""}${esc(t("journeyDay"))} ${d.day}
                </button>`;
            })
            .join("")}
        </div>

        <p class="eyebrow">${esc(fmt(t("journeyDayOf"), { n: currentDay.day }))}</p>
        <h2>${esc(L(currentDay.title))}</h2>

        ${verseBlock(currentDay.passage, { showOther: true })}

        <div class="btn-row" style="margin-top:.75rem">
          <button type="button" class="btn btn--sm" id="journey-share-card">${esc(t("shareCardBtn"))}</button>
          <button type="button" class="btn btn--sm" id="journey-copy-verse">${esc(t("copyVerse"))}</button>
          ${
            journeyChapterHref
              ? `<a class="chapter-link btn btn--soft btn--sm" href="${esc(journeyChapterHref)}" data-bible-nav="${esc(journeyChapterHref)}">${esc(
                  getStr("readFullChapter", "Lees hele hoofstuk", "Read full chapter")
                )} →</a>`
              : ""
          }
        </div>

        <section class="reader__section">
          <h3>${esc(t("whatSays"))}</h3>
          <p>${esc(L(currentDay.reflect))}</p>
        </section>

        <section class="reader__section">
          <h3>${esc(t("prayer"))}</h3>
          <div class="prayer-box"><p style="margin:0">${esc(L(currentDay.prayer))}</p></div>
        </section>

        <section class="reader__section reader__section--step">
          <h3>${esc(t("step"))}</h3>
          <div class="step-box"><p style="margin:0">${esc(L(currentDay.step))}</p></div>
        </section>

        <div class="btn-row" style="margin-top:1.5rem;justify-content:space-between">
          <button type="button" class="btn ${isDayDone ? "btn--soft" : "btn--primary"}" id="journey-toggle-day"
                  data-slug="${esc(journey.slug)}" data-day="${currentDay.day}">
            ${isDayDone ? "✓ " : ""}${esc(isDayDone ? t("journeyCompletedDay") : t("journeyMarkComplete"))}
          </button>
          ${
            currentDay.topicSlug
              ? `<a class="btn" href="#topic/${esc(currentDay.topicSlug)}" data-open-topic="${esc(currentDay.topicSlug)}">${esc(
                  t("journeyRelatedTopic")
                )}</a>`
              : ""
          }
        </div>

        ${
          allDone
            ? `<div class="journey-complete" role="status">
                 <h3 style="margin-bottom:.35rem">${esc(t("journeyCelebrationTitle"))}</h3>
                 <p style="margin:0">${esc(t("journeyCelebrationBody"))}</p>
               </div>`
            : ""
        }

        <nav class="pager">
          <button type="button" class="btn" id="journey-prev-day" ${currentDay.day <= 1 ? "disabled" : ""}>${esc(t("prev"))}</button>
          <span class="pager__pos">${esc(fmt(t("journeyDayOf"), { n: currentDay.day }))}</span>
          <button type="button" class="btn" id="journey-next-day" ${currentDay.day >= days.length ? "disabled" : ""}>${esc(t("next"))}</button>
        </nav>
      </article>
    </div>
  `;
}

/* ----------------------------------------------------- prayer room & breathe */

function renderBreatheChapterLink(container) {
  if (!container) return;
  const prayers = state.prayersData?.breathPrayers || [];
  const active = prayers[state.breatheIdx] || prayers[0];
  const loc = active?.passage?.loc;
  if (!loc) {
    container.innerHTML = "";
    return;
  }
  const href = buildBibleDeepLink(loc, state.lang);
  container.innerHTML = `
    <div style="text-align:center;margin-top:.85rem">
      <a class="chapter-link btn btn--soft btn--sm" href="${esc(href)}" data-bible-nav="${esc(href)}">
        ${esc(getStr("readFullChapter", "Lees hele hoofstuk", "Read full chapter"))} →
      </a>
    </div>
  `;
}

function renderBreathePage() {
  const host = $("#page-breathe");
  if (!host) return;

  host.innerHTML = `
    <div class="page-head">
      <h1>${esc(t("breatheHeading"))}</h1>
      <p>${esc(t("breatheIntro"))}</p>
    </div>
    <div id="breathe-mount"></div>
    <div id="breathe-chapter-wrap"></div>
  `;

  const mountEl = $("#breathe-mount", host);
  breatheCtrl.mount(mountEl, {
    prayers: state.prayersData?.breathPrayers || [],
    lang: state.lang,
    strings: STRINGS[state.lang],
    initialIndex: state.breatheIdx,
  });
  renderBreatheChapterLink($("#breathe-chapter-wrap", host));
}

function renderPrayerRoom() {
  const host = $("#page-prayer");
  if (!host) return;

  if (state.prayerTab !== "breathe") {
    breatheCtrl.destroy();
  }

  host.innerHTML = `
    <div class="page-head">
      <h1>${esc(t("prayerHeading"))}</h1>
      <p>${esc(t("prayerIntro"))}</p>
    </div>

    <div class="prayer-tabs" role="tablist" aria-label="${esc(t("prayerHeading"))}">
      <button type="button" class="chip" data-prayer-tab="library" aria-pressed="${state.prayerTab === "library"}">${esc(
        t("prayerTabLibrary")
      )}</button>
      <button type="button" class="chip" data-prayer-tab="personal" aria-pressed="${state.prayerTab === "personal"}">${esc(
        t("prayerTabPersonal")
      )}</button>
      <button type="button" class="chip" data-prayer-tab="breathe" aria-pressed="${state.prayerTab === "breathe"}">${esc(
        t("prayerTabBreathe")
      )}</button>
    </div>

    <div id="prayer-tab-body"></div>
  `;

  const body = $("#prayer-tab-body", host);
  if (state.prayerTab === "library") renderPrayerLibrary(body);
  else if (state.prayerTab === "personal") renderPersonalPrayers(body);
  else {
    body.innerHTML = `<div id="breathe-mount"></div><div id="breathe-chapter-wrap"></div>`;
    breatheCtrl.mount($("#breathe-mount", body), {
      prayers: state.prayersData?.breathPrayers || [],
      lang: state.lang,
      strings: STRINGS[state.lang],
      initialIndex: state.breatheIdx,
    });
    renderBreatheChapterLink($("#breathe-chapter-wrap", body));
  }
}

function renderPrayerLibrary(host) {
  const categories = state.prayersData?.categories || [];
  const all = state.prayersData?.prayers || [];

  const list = all.filter((p) => {
    if (state.prayerCategory === "saved") return state.savedPrayers.includes(p.id);
    if (state.prayerCategory !== "all") return p.category === state.prayerCategory;
    return true;
  });

  host.innerHTML = `
    <div class="chips" role="group">
      <button type="button" class="chip" data-prayer-cat="all" aria-pressed="${state.prayerCategory === "all"}">${esc(
        t("prayerFilterAll")
      )}</button>
      <button type="button" class="chip" data-prayer-cat="saved" aria-pressed="${state.prayerCategory === "saved"}">${esc(
        t("prayerFilterSaved")
      )}</button>
      ${categories
        .map(
          (c) => `
        <button type="button" class="chip" data-prayer-cat="${esc(c.id)}" aria-pressed="${
            state.prayerCategory === c.id
          }">${esc(L(c))}</button>`
        )
        .join("")}
    </div>

    <div class="prayer-grid">
      ${list
        .map((p) => {
          const isSaved = state.savedPrayers.includes(p.id);
          return `
            <article class="prayer-card">
              <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:.5rem">
                <h2 class="prayer-card__title">${esc(L(p.title))}</h2>
                ${isSaved ? `<span class="badge badge--brand">★</span>` : ""}
              </div>
              ${p.subtitle ? `<p class="prayer-card__sub">${esc(L(p.subtitle))}</p>` : ""}
              <p class="prayer-card__body">${esc(L(p.text))}</p>
              ${p.ref ? `<p class="prayer-card__ref">${esc(L(p.ref))}</p>` : ""}
              <div class="btn-row" style="margin-top:auto">
                <button type="button" class="btn btn--sm" data-copy-prayer="${esc(p.id)}">${esc(t("prayerCopy"))}</button>
                <button type="button" class="btn btn--sm" data-save-prayer="${esc(p.id)}" aria-pressed="${isSaved}">
                  ${isSaved ? "★ " : ""}${esc(isSaved ? t("prayerSaved") : t("prayerSave"))}
                </button>
              </div>
            </article>`;
        })
        .join("")}
    </div>
  `;
}

function renderPersonalPrayers(host) {
  const catLabels = t("prayerCategoryLabels") || {};
  const list = state.prayers.filter((p) =>
    state.personalPrayerFilter === "answered" ? p.answered : !p.answered
  );
  const dateFmt = new Intl.DateTimeFormat(t("locale"), { dateStyle: "medium" });

  host.innerHTML = `
    <div class="mypath-grid">
      <div class="card">
        <h2 style="margin-bottom:.4rem">${esc(t("myPrayersHeading"))}</h2>
        <p class="muted" style="margin-bottom:1.1rem">${esc(t("myPrayersIntro"))}</p>

        <form id="personal-prayer-form">
          <div class="field">
            <label class="field__label" for="prayer-text-input">${esc(t("prayerAddLabel"))}</label>
            <textarea id="prayer-text-input" style="min-height:6rem"
                      placeholder="${esc(t("prayerAddPlaceholder"))}" required></textarea>
          </div>
          <div class="field">
            <label class="field__label" for="prayer-cat-select">${esc(t("prayerCategoryLabel"))}</label>
            <select id="prayer-cat-select">
              ${Object.entries(catLabels)
                .map(([k, label]) => `<option value="${esc(k)}">${esc(label)}</option>`)
                .join("")}
            </select>
          </div>
          <button type="submit" class="btn btn--primary">${esc(t("prayerAddBtn"))}</button>
        </form>
      </div>

      <div>
        <div class="chips" role="group">
          <button type="button" class="chip" data-personal-filter="active" aria-pressed="${
            state.personalPrayerFilter === "active"
          }">${esc(t("prayerTabActive"))} (${state.prayers.filter((p) => !p.answered).length})</button>
          <button type="button" class="chip" data-personal-filter="answered" aria-pressed="${
            state.personalPrayerFilter === "answered"
          }">${esc(t("prayerTabAnswered"))} (${state.prayers.filter((p) => p.answered).length})</button>
        </div>

        <div class="prayer-list">
          ${
            list.length
              ? list
                  .map((item) => {
                    const catLabel = catLabels[item.category] || item.category;
                    const answering = state.answeringPrayerId === item.id;
                    return `
                      <article class="personal-prayer-card${item.answered ? " is-answered" : ""}">
                        <div style="display:flex;justify-content:space-between;align-items:center;gap:.5rem;margin-bottom:.45rem">
                          <span class="badge">${esc(catLabel)}</span>
                          <span class="muted" style="font-size:.78rem">
                            ${esc(dateFmt.format(new Date(item.at)))}
                            ${
                              item.answered
                                ? ` · <span class="badge badge--answered">${esc(t("prayerAnsweredBadge"))}</span>`
                                : ""
                            }
                          </span>
                        </div>
                        <p style="margin:0 0 .75rem;white-space:pre-wrap">${esc(item.text)}</p>
                        ${
                          item.answered && item.note
                            ? `<div class="gratitude-note"><strong>${esc(t("prayerGratitudePrompt"))}:</strong> ${esc(
                                item.note
                              )}</div>`
                            : ""
                        }
                        ${
                          answering
                            ? `<div class="inline-journal" style="margin-top:.75rem">
                                 <label class="field__label" for="gratitude-input-${esc(item.id)}">${esc(
                                   t("prayerGratitudePrompt")
                                 )}</label>
                                 <input type="text" id="gratitude-input-${esc(item.id)}"
                                        placeholder="${esc(t("prayerGratitudePlaceholder"))}">
                                 <div class="btn-row" style="margin-top:.65rem">
                                   <button type="button" class="btn btn--primary btn--sm" data-confirm-answer="${esc(
                                     item.id
                                   )}">${esc(t("prayerSaveAnswer"))}</button>
                                   <button type="button" class="btn btn--quiet btn--sm" data-cancel-answer>${esc(
                                     t("prayerCancel")
                                   )}</button>
                                 </div>
                               </div>`
                            : `<div class="btn-row" style="margin-top:.7rem">
                                 ${
                                   item.answered
                                     ? `<button type="button" class="btn btn--sm" data-reopen-prayer="${esc(item.id)}">${esc(
                                         t("prayerReopen")
                                       )}</button>`
                                     : `<button type="button" class="btn btn--soft btn--sm" data-start-answer="${esc(item.id)}">${esc(
                                         t("prayerMarkAnswered")
                                       )}</button>`
                                 }
                                 <button type="button" class="btn btn--quiet btn--sm" data-delete-prayer="${esc(item.id)}">${esc(
                                   t("prayerDelete")
                                 )}</button>
                               </div>`
                        }
                      </article>`;
                  })
                  .join("")
              : `<p class="muted">${esc(
                  state.personalPrayerFilter === "answered"
                    ? t("prayerEmptyAnswered")
                    : t("prayerEmptyActive")
                )}</p>`
          }
        </div>
      </div>
    </div>
  `;
}

/* ------------------------------------------------------------------ mypath */

function renderMyPath() {
  const host = $("#page-mypath");
  if (!host) return;

  const answeredCount = state.prayers.filter((p) => p.answered).length;
  const activeJourneysCount = Object.keys(state.journeys || {}).length;
  const savedTopicObjs = (state.saved || [])
    .map((slug) => state.content?.topics.find((x) => x.slug === slug))
    .filter(Boolean);
  const allJourneys = state.journeysData?.journeys || [];
  const startedJourneys = allJourneys.filter((j) => (state.journeys[j.slug] || []).length > 0);
  const bibleBookmarks =
    typeof store.getBibleBookmarks === "function" ? store.getBibleBookmarks() : [];

  const dateFmt = new Intl.DateTimeFormat(t("locale"), {
    dateStyle: "medium",
    timeStyle: "short",
  });
  const journalList =
    state.journalFilter === "topic"
      ? state.journal.filter((e) => e.topicSlug)
      : state.journal;

  host.innerHTML = `
    <div class="page-head">
      <h1>${esc(t("myPathHeading"))}</h1>
      <p>${esc(t("myPathIntro"))}</p>
    </div>

    <div class="stats-row">
      <div class="stat-card">
        <div class="stat-card__value">${state.streak.count}</div>
        <div class="stat-card__label">${esc(t("myPathStreakLabel"))}</div>
      </div>
      <div class="stat-card">
        <div class="stat-card__value">${savedTopicObjs.length}</div>
        <div class="stat-card__label">${esc(t("myPathSavedLabel"))}</div>
      </div>
      <div class="stat-card">
        <div class="stat-card__value">${activeJourneysCount}</div>
        <div class="stat-card__label">${esc(t("myPathJourneysLabel"))}</div>
      </div>
      <div class="stat-card">
        <div class="stat-card__value">${bibleBookmarks.length}</div>
        <div class="stat-card__label">${esc(t("myPathBibleBookmarksLabel"))}</div>
      </div>
      <div class="stat-card">
        <div class="stat-card__value">${answeredCount}</div>
        <div class="stat-card__label">${esc(t("myPathAnsweredLabel"))}</div>
      </div>
    </div>

    <div class="mypath-grid">
      <div class="card">
        <h2 style="margin-bottom:.4rem">${esc(t("myPathJournalHeading"))}</h2>
        <p class="muted" style="margin-bottom:1rem">${esc(t("journalIntro"))}</p>

        <div class="card card--tinted" style="margin-bottom:1rem;padding:1rem">
          <p class="eyebrow">${esc(t("promptsHeading"))}</p>
          <div class="prompt-list">
            ${(t("prompts") || [])
              .map((p) => `<button type="button" class="prompt-btn" data-prompt="${esc(p)}">${esc(p)}</button>`)
              .join("")}
          </div>
        </div>

        <div class="field">
          <label class="field__label" for="journal-input">${esc(t("journalLabel"))}</label>
          <textarea id="journal-input" placeholder="${esc(t("journalPlaceholder"))}">${esc(state.journalDraft)}</textarea>
        </div>
        <div class="btn-row">
          <button type="button" class="btn btn--primary" id="journal-save">${esc(t("saveEntry"))}</button>
        </div>

        <hr style="border:0;border-top:1px solid var(--line);margin:1.5rem 0 1rem">

        <div class="chips" role="group">
          <button type="button" class="chip" data-journal-filter="all" aria-pressed="${state.journalFilter === "all"}">${esc(
            t("myPathJournalFilterAll")
          )} (${state.journal.length})</button>
          <button type="button" class="chip" data-journal-filter="topic" aria-pressed="${state.journalFilter === "topic"}">${esc(
            t("myPathJournalFilterTopic")
          )}</button>
        </div>

        ${
          journalList.length
            ? journalList
                .map((entry) => {
                  const linkedTopic = entry.topicSlug
                    ? state.content?.topics.find((x) => x.slug === entry.topicSlug)
                    : null;
                  return `
                    <div class="journal-entry">
                      <div class="journal-entry__meta">
                        <time datetime="${esc(entry.at)}">${esc(dateFmt.format(new Date(entry.at)))}</time>
                        ${
                          linkedTopic
                            ? `<a class="badge badge--brand" href="#topic/${esc(linkedTopic.slug)}" data-open-topic="${esc(
                                linkedTopic.slug
                              )}" style="text-decoration:none">${esc(L(linkedTopic.title))}</a>`
                            : ""
                        }
                        <button type="button" class="journal-entry__del" data-delete-entry="${esc(entry.id)}">${esc(
                          t("delete")
                        )}</button>
                      </div>
                      <p class="journal-entry__text">${esc(entry.text)}</p>
                    </div>`;
                })
                .join("")
            : `<p class="muted">${esc(t("noEntries"))}</p>`
        }
      </div>

      <div class="stack-lg">
        <div class="card">
          <h2 style="margin-bottom:.75rem">${esc(t("myPathBibleBookmarksHeading"))}</h2>
          ${
            bibleBookmarks.length
              ? `<div class="bookmark-list">
                   ${bibleBookmarks
                     .map((bm) => {
                       const ref = state.lang === "en" ? bm.refEn || bm.refAf : bm.refAf || bm.refEn;
                       const txt = state.lang === "en" ? bm.textEn || bm.textAf : bm.textAf || bm.textEn;
                       const href = `#bible/${encodeURIComponent(bm.book)}/${bm.ch}/${bm.vs}`;
                       return `
                         <article class="bookmark-item">
                           <div class="bookmark-item__head">
                             <span class="bookmark-item__ref">${esc(ref)}</span>
                           </div>
                           <p class="bookmark-item__text">${esc(txt)}</p>
                           <div class="bookmark-item__actions">
                             <a class="chapter-link" href="${esc(href)}" data-bible-nav="${esc(href)}">${esc(
                               t("myPathJumpToChapter")
                             )} →</a>
                             <button type="button" class="btn btn--quiet btn--sm" data-remove-bible-bm="${esc(bm.key)}">${esc(
                               t("myPathRemoveBookmark")
                             )}</button>
                           </div>
                         </article>`;
                     })
                     .join("")}
                 </div>`
              : `<p class="muted" style="margin-bottom:.75rem">${esc(t("myPathBibleBookmarksEmpty"))}</p>
                 <a class="btn btn--sm" href="#bible" data-route="bible">${esc(t("navBible"))}</a>`
          }
        </div>

        <div class="card">
          <h2 style="margin-bottom:.75rem">${esc(t("myPathSavedTopicsHeading"))}</h2>
          ${
            savedTopicObjs.length
              ? `<div class="stack">${savedTopicObjs.map(topicCard).join("")}</div>`
              : `<p class="muted" style="margin-bottom:.75rem">${esc(t("noTopicSelected"))}</p>
                 <a class="btn btn--sm" href="#struggles" data-route="struggles">${esc(t("browseTopics"))}</a>`
          }
        </div>

        <div class="card">
          <h2 style="margin-bottom:.75rem">${esc(t("myPathActiveJourneysHeading"))}</h2>
          ${
            startedJourneys.length
              ? `<div class="stack">${startedJourneys.map(journeyCardHTML).join("")}</div>`
              : `<a class="btn btn--sm" href="#journeys" data-route="journeys">${esc(t("viewAllJourneys"))}</a>`
          }
        </div>

        <div class="backup-panel">
          <h2 style="margin-bottom:.65rem">${esc(t("myPathBackupHeading"))}</h2>
          <div class="btn-row">
            <button type="button" class="btn btn--sm" id="backup-export">${esc(t("exportBackup"))}</button>
            <label class="btn btn--sm file-input-label">
              <span>${esc(t("importBackup"))}</span>
              <input type="file" id="backup-import" accept=".json,application/json">
            </label>
            <button type="button" class="btn btn--sm" id="mypath-print">${esc(t("myPathPrint"))}</button>
            <button type="button" class="btn btn--danger-outline btn--sm" id="clear-all-data">${esc(
              t("clearAllData")
            )}</button>
          </div>
        </div>
      </div>
    </div>
  `;
}

/* -------------------------------------------------------------------- help */

function helpCardHTML(card, { compact = false } = {}) {
  const tagLabels = t("helpTagLabels") || {};
  return `
    <article class="help-item${card.urgent ? " help-item--urgent" : ""}">
      <div class="help-item__head">
        <span class="help-item__name">${esc(L(card.name))}</span>
        <span class="badge ${card.free ? "badge--brand" : ""}">
          ${esc(card.free ? t("helpFreeBadge") : t("helpStandardRateBadge"))}
        </span>
      </div>
      <p class="help-item__desc">${esc(L(card.desc))}</p>

      <div class="help-action-row">
        ${(card.numbers || [])
          .map(
            (n) =>
              `<a class="help-chip--tel" href="tel:${esc(n.tel.replace(/\s+/g, ""))}">${esc(
                t("helpCall")
              )}: ${esc(n.tel)}</a>`
          )
          .join("")}
        ${
          card.whatsapp
            ? `<a class="help-chip help-chip--wa" href="https://wa.me/${esc(
                card.whatsapp.replace(/[^\d]/g, "").replace(/^0/, "27")
              )}" target="_blank" rel="noopener">${esc(t("helpWhatsApp"))}: ${esc(card.whatsapp)}</a>`
            : ""
        }
        ${
          card.ussd
            ? `<a class="help-chip help-chip--ussd" href="tel:${encodeURIComponent(card.ussd)}">${esc(
                t("helpUssd")
              )}: ${esc(card.ussd)}</a>`
            : ""
        }
        ${
          !compact && card.sms?.length
            ? card.sms
                .map((s) => `<span class="help-chip">${esc(t("helpSms"))}: ${esc(s)}</span>`)
                .join("")
            : ""
        }
      </div>

      ${
        !compact && card.whatToExpect
          ? `<details class="what-to-expect">
               <summary>${esc(t("helpWhatToExpect"))}</summary>
               <div class="what-to-expect__body">${esc(L(card.whatToExpect))}</div>
             </details>`
          : ""
      }

      ${
        !compact && card.hours?.length
          ? `<div class="help-item__meta">${esc(t("helpHours"))}: ${esc(
              card.hours.map((h) => L(h)).join(" · ")
            )}</div>`
          : ""
      }
      ${
        !compact && Array.isArray(card.tags) && card.tags.length
          ? `<div class="chips" style="margin:.6rem 0 0">
               ${card.tags
                 .map((tg) => `<span class="badge">${esc(tagLabels[tg] || tg)}</span>`)
                 .join("")}
             </div>`
          : ""
      }
      ${
        card.operator
          ? `<div class="help-item__operator">
               ${esc(L(card.operator))}
               ${card.verified ? ` · ${esc(t("verified"))} ${esc(card.verified)}` : ""}
               ${
                 !compact && card.url
                   ? ` · <a href="${esc(card.url)}" target="_blank" rel="noopener">${esc(t("helpWebsite"))}</a>`
                   : ""
               }
             </div>`
          : ""
      }
    </article>`;
}

function renderHelp() {
  const host = $("#page-help");
  if (!host) return;
  if (!state.help?.cards?.length) {
    host.innerHTML = `
      <div class="page-head">
        <h1>${esc(t("helpHeading"))}</h1>
        <p>${esc(t("helpUnavailable"))}</p>
        <p><a href="tel:112">112</a> · <a href="tel:10111">10111</a> · <a href="tel:0800567567">0800 567 567</a></p>
      </div>`;
    return;
  }

  const emergency = state.help.emergency || [];
  const tagLabels = t("helpTagLabels") || {};

  const cards = state.help.cards.filter((c) => {
    const modeOk =
      !c.mode ||
      c.mode === "both" ||
      (state.helpMode === "someone" ? c.mode === "other" : c.mode === "me");
    if (!modeOk) return false;
    if (state.helpUrgentOnly && !c.urgent) return false;
    if (state.helpTag !== "all" && !(c.tags || []).includes(state.helpTag)) return false;
    return true;
  });

  host.innerHTML = `
    <div class="page-head">
      <h1>${esc(t("helpHeading"))}</h1>
      <p>${esc(t("helpIntro"))}</p>
    </div>

    <div class="emergency measure--center" style="margin-bottom:1.35rem">
      <h3>${esc(t("emergencyHeading"))}</h3>
      <p style="margin:0">${esc(t("helpNote"))}</p>
      <div class="emergency__links">
        ${emergency
          .map(
            (e) =>
              `<a class="emergency-chip" href="tel:${esc(e.tel.replace(/\s+/g, ""))}">${esc(
                L(e.name)
              )}: ${esc(e.tel)}</a>`
          )
          .join("")}
      </div>
    </div>

    <div class="card card--soft measure--center" style="margin-bottom:1.35rem">
      <p style="margin:0">${esc(t("helpReassurance"))}</p>
    </div>

    <div class="help-filters">
      <div class="seg-control" style="max-width:34rem" role="group">
        <button type="button" class="seg-btn" data-helpmode="me" aria-pressed="${state.helpMode === "me"}">${esc(
          t("helpMe")
        )}</button>
        <button type="button" class="seg-btn" data-helpmode="someone" aria-pressed="${state.helpMode === "someone"}">${esc(
          t("helpSomeone")
        )}</button>
      </div>

      <div class="chips" role="group">
        <button type="button" class="chip" data-helptag="all" aria-pressed="${state.helpTag === "all"}">${esc(
          t("helpFilterAll")
        )}</button>
        <button type="button" class="chip chip--sa" id="help-urgent-toggle" aria-pressed="${state.helpUrgentOnly}">${esc(
          t("helpUrgentOnly")
        )}</button>
        ${Object.entries(tagLabels)
          .map(
            ([id, label]) =>
              `<button type="button" class="chip" data-helptag="${esc(id)}" aria-pressed="${
                state.helpTag === id
              }">${esc(label)}</button>`
          )
          .join("")}
      </div>
    </div>

    ${
      cards.length
        ? `<div class="help-list">${cards.map((c) => helpCardHTML(c)).join("")}</div>`
        : `<div class="card center">
             <p class="muted">${esc(t("helpNoMatches"))}</p>
             <button type="button" class="btn btn--sm" id="help-reset-filters">${esc(t("helpFilterAll"))}</button>
           </div>`
    }
  `;
}

/* ------------------------------------------------------------------- about */

function renderAbout() {
  const host = $("#page-about");
  if (!host || !state.content) return;

  const copy = ABOUT[state.lang] || ABOUT.af;
  const sources = state.content.sources || {};
  const images = state.credits?.images || [];
  const licences = state.credits?.licences || {};
  const isStandalone =
    window.matchMedia?.("(display-mode: standalone)").matches ||
    window.navigator.standalone === true;

  host.innerHTML = `
    <div class="page-head">
      <h1>${esc(t("aboutHeading"))}</h1>
    </div>

    <div class="prose measure--center">
      <h2>${esc(t("aboutWhat"))}</h2>
      ${copy.what.map((p) => `<p>${esc(p)}</p>`).join("")}

      <div class="install-card">
        <h3 style="margin-top:0">${esc(t("aboutInstallHeading"))}</h3>
        ${
          isStandalone
            ? `<p style="margin:0">${esc(t("aboutInstalled"))}</p>`
            : state.deferredInstallPrompt
            ? `<button type="button" class="btn btn--primary" id="pwa-install-btn">${esc(t("installApp"))}</button>`
            : `<p style="margin:0">${esc(t("aboutInstallManual"))}</p>`
        }
      </div>

      <h2>${esc(t("aboutPrivacy"))}</h2>
      ${copy.privacy.map((p) => `<p>${esc(p)}</p>`).join("")}

      <h2>${esc(t("aboutSourcesHeading"))}</h2>
      ${Array.isArray(copy.sources) ? copy.sources.map((p) => `<p>${esc(p)}</p>`).join("") : ""}
      <div class="source-note">
        <ul style="margin:0;padding-left:1.1rem">
          <li>${esc(sources.af?.label || "")} — <a href="${esc(sources.af?.url || "#")}" target="_blank" rel="noopener">${esc(
            sources.af?.via || ""
          )}</a></li>
          <li>${esc(sources.en?.label || "")} — <a href="${esc(sources.en?.url || "#")}" target="_blank" rel="noopener">${esc(
            sources.en?.via || ""
          )}</a></li>
        </ul>
      </div>

      <h2>${esc(t("aboutLimits"))}</h2>
      ${copy.limits.map((p) => `<p>${esc(p)}</p>`).join("")}

      <h2>${esc(t("aboutImages"))}</h2>
      ${
        images.length
          ? `<ul class="credits">
               ${images
                 .map(
                   (img) => `
                 <li>
                   <span class="credits__subject">${esc(L(img.subject))}</span><br>
                   <span class="muted">${esc(t("imageBy"))} ${esc(img.artist)} · ${esc(
                     L(licences[img.licence]) || img.licence
                   )} · <a href="${esc(img.page)}" target="_blank" rel="noopener">${esc(img.licence)}</a></span>
                 </li>`
                 )
                 .join("")}
             </ul>`
          : ""
      }

      <h2>${esc(t("aboutWho"))}</h2>
      <p>${esc(L(CREATOR.blurb))}</p>
      <p><a href="${esc(CREATOR.url)}" target="_blank" rel="noopener">${esc(CREATOR.name)}</a></p>
    </div>
  `;
}

/* ------------------------------------------------------------ interactions */

async function copyText(text) {
  if (!navigator.clipboard?.writeText) {
    toast(t("copyFailed"));
    return false;
  }
  try {
    await navigator.clipboard.writeText(text);
    toast(t("copiedVerse"));
    return true;
  } catch {
    toast(t("copyFailed"));
    return false;
  }
}

function toast(message) {
  const el = $("#toast");
  if (!el) return;
  el.textContent = message;
  el.dataset.show = "true";
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.dataset.show = "false";
  }, 2600);
}

function openVerseCard(passage, fieldObj) {
  const v = L(passage);
  openShareCardModal({
    text: v.text,
    ref: v.ref,
    field: fieldObj ? L(fieldObj) : "",
    lang: state.lang,
    strings: STRINGS[state.lang],
    heroSlugs: heroSlugs(),
    initialHero: heroForToday(),
    credits: state.credits?.images || [],
    onToast: toast,
  });
}

function bindGlobal() {
  bindBibleEvents(bibleCtx());

  document.addEventListener("click", (e) => {
    // Close comfort popover on outside click
    if (
      state.comfortOpen &&
      !e.target.closest("#comfort-popover") &&
      !e.target.closest("#comfort-trigger")
    ) {
      state.comfortOpen = false;
      renderHeaderState();
    }

    if (e.target.closest("#comfort-trigger")) {
      state.comfortOpen = !state.comfortOpen;
      renderHeaderState();
      return;
    }

    const themeBtn = e.target.closest("[data-set-theme]");
    if (themeBtn) {
      state.theme = themeBtn.dataset.setTheme;
      store.setTheme(state.theme);
      applyComfort();
      renderHeaderState();
      return;
    }

    const sizeBtn = e.target.closest("[data-set-size]");
    if (sizeBtn) {
      state.textSize = sizeBtn.dataset.setSize;
      store.setTextSize(state.textSize);
      applyComfort();
      renderHeaderState();
      return;
    }

    const langBtn = e.target.closest("[data-lang]");
    if (langBtn) {
      const next = langBtn.dataset.lang;
      if (STRINGS[next] && next !== state.lang) {
        state.lang = next;
        store.setLang(next);
        renderAll();
      }
      return;
    }

    const routeLink = e.target.closest("[data-route]");
    if (routeLink) {
      e.preventDefault();
      navigateTo({ page: routeLink.dataset.route });
      return;
    }

    const openTopicEl = e.target.closest("[data-open-topic]");
    if (openTopicEl) {
      e.preventDefault();
      navigateTo({ page: "topic", slug: openTopicEl.dataset.openTopic });
      return;
    }

    const openJourneyEl = e.target.closest("[data-open-journey]");
    if (openJourneyEl) {
      e.preventDefault();
      navigateTo({ page: "journey", slug: openJourneyEl.dataset.openJourney });
      return;
    }

    // Today actions
    if (e.target.closest("#daily-next")) {
      const total = state.daily?.entries?.length || 0;
      if (total) state.dailyIndex = (state.dailyIndex + 1) % total;
      renderToday();
      return;
    }
    if (e.target.closest("#daily-reset")) {
      state.dailyIndex = dailyIndexForToday();
      renderToday();
      return;
    }
    if (e.target.closest("#daily-copy")) {
      const entry = todayEntry();
      if (entry) {
        const v = L(entry);
        copyText(`${v.text}\n— ${v.ref}`);
      }
      return;
    }
    if (e.target.closest("#daily-share-card")) {
      const entry = todayEntry();
      if (entry) openVerseCard(entry, entry.field);
      return;
    }

    // Mood triage
    const moodBtn = e.target.closest("[data-mood]");
    if (moodBtn) {
      const id = moodBtn.dataset.mood;
      state.lastMood = state.lastMood === id ? "" : id;
      store.setLastMood(state.lastMood);
      renderToday();
      return;
    }
    if (e.target.closest("#mood-clear")) {
      state.lastMood = "";
      store.setLastMood("");
      renderToday();
      return;
    }

    // Struggles filters
    const groupChip = e.target.closest(".chip[data-group]");
    if (groupChip) {
      state.group = groupChip.dataset.group;
      $$(".chip[data-group]").forEach((c) =>
        c.setAttribute("aria-pressed", String(c.dataset.group === state.group))
      );
      renderTopicResults();
      return;
    }
    if (e.target.closest("#toggle-sa-only")) {
      state.saOnly = !state.saOnly;
      $("#toggle-sa-only")?.setAttribute("aria-pressed", String(state.saOnly));
      renderTopicResults();
      return;
    }

    // Topic reader actions
    const passageTab = e.target.closest("[data-passage-idx]");
    if (passageTab) {
      state.passageIdx = Number(passageTab.dataset.passageIdx) || 0;
      if (state.topicSlug) {
        state.positions[state.topicSlug] = state.passageIdx;
        store.savePositions(state.positions);
      }
      renderTopic();
      return;
    }
    if (e.target.closest("#prev-passage")) {
      stepPassage(-1);
      return;
    }
    if (e.target.closest("#next-passage")) {
      stepPassage(1);
      return;
    }
    if (e.target.closest("#topic-copy-verse")) {
      const topic = state.content?.topics.find((x) => x.slug === state.topicSlug);
      const p = topic?.passages[state.passageIdx];
      if (p) {
        const v = L(p);
        copyText(`${v.text}\n— ${v.ref}`);
      }
      return;
    }
    if (e.target.closest("#topic-share-card")) {
      const topic = state.content?.topics.find((x) => x.slug === state.topicSlug);
      const p = topic?.passages[state.passageIdx];
      if (p) openVerseCard(p, p.field);
      return;
    }

    const toggleSave = e.target.closest("#toggle-saved");
    if (toggleSave) {
      const slug = toggleSave.dataset.topic;
      const wasSaved = state.saved.includes(slug);
      state.saved = store.toggleSavedTopic(slug, state.saved);
      renderTopic();
      toast(wasSaved ? t("unsavedToast") : t("savedToast"));
      return;
    }

    if (e.target.closest("#toggle-quick-journal")) {
      state.quickJournalOpen = !state.quickJournalOpen;
      const box = $("#inline-journal");
      if (box) {
        box.hidden = !state.quickJournalOpen;
        if (state.quickJournalOpen) $("#quick-journal-input")?.focus();
      }
      return;
    }
    if (e.target.closest("#quick-journal-save")) {
      const input = $("#quick-journal-input");
      const text = input?.value.trim();
      if (!text) return;
      const next = store.addEntry(text, { topicSlug: state.topicSlug });
      if (!next) {
        toast(t("saveFailed"));
        return;
      }
      state.journal = next;
      state.quickJournalOpen = false;
      renderTopic();
      toast(t("saved"));
      return;
    }

    // Journey reader actions
    const jDayBtn = e.target.closest("[data-journey-day]");
    if (jDayBtn) {
      state.journeyDay = Number(jDayBtn.dataset.journeyDay) || 1;
      renderJourneyReader();
      return;
    }
    if (e.target.closest("#journey-prev-day")) {
      if (state.journeyDay > 1) {
        state.journeyDay -= 1;
        renderJourneyReader();
      }
      return;
    }
    if (e.target.closest("#journey-next-day")) {
      const j = state.journeysData?.journeys?.find((x) => x.slug === state.journeySlug);
      if (j && state.journeyDay < j.days.length) {
        state.journeyDay += 1;
        renderJourneyReader();
      }
      return;
    }
    const jToggle = e.target.closest("#journey-toggle-day");
    if (jToggle) {
      state.journeys = store.toggleJourneyDay(
        jToggle.dataset.slug,
        Number(jToggle.dataset.day)
      );
      renderJourneyReader();
      return;
    }
    const jReset = e.target.closest("#journey-reset");
    if (jReset) {
      if (confirm(t("journeyConfirmReset"))) {
        state.journeys = store.resetJourney(jReset.dataset.slug);
        state.journeyDay = 1;
        renderJourneyReader();
      }
      return;
    }
    if (e.target.closest("#journey-copy-verse")) {
      const j = state.journeysData?.journeys?.find((x) => x.slug === state.journeySlug);
      const d = j?.days.find((x) => x.day === state.journeyDay);
      if (d?.passage) {
        const v = L(d.passage);
        copyText(`${v.text}\n— ${v.ref}`);
      }
      return;
    }
    if (e.target.closest("#journey-share-card")) {
      const j = state.journeysData?.journeys?.find((x) => x.slug === state.journeySlug);
      const d = j?.days.find((x) => x.day === state.journeyDay);
      if (d?.passage) openVerseCard(d.passage, d.passage.field);
      return;
    }

    // Prayer Room
    const pTab = e.target.closest("[data-prayer-tab]");
    if (pTab) {
      state.prayerTab = pTab.dataset.prayerTab;
      renderPrayerRoom();
      return;
    }
    const pCat = e.target.closest("[data-prayer-cat]");
    if (pCat) {
      state.prayerCategory = pCat.dataset.prayerCat;
      renderPrayerRoom();
      return;
    }
    const copyPrayer = e.target.closest("[data-copy-prayer]");
    if (copyPrayer) {
      const p = (state.prayersData?.prayers || []).find(
        (x) => x.id === copyPrayer.dataset.copyPrayer
      );
      if (p) copyText(`${L(p.title)}\n\n${L(p.text)}`);
      return;
    }
    const savePrayer = e.target.closest("[data-save-prayer]");
    if (savePrayer) {
      const id = savePrayer.dataset.savePrayer;
      const was = state.savedPrayers.includes(id);
      state.savedPrayers = store.toggleSavedPrayer(id, state.savedPrayers);
      renderPrayerRoom();
      toast(was ? t("unsavedToast") : t("prayerSaved"));
      return;
    }
    const pFilter = e.target.closest("[data-personal-filter]");
    if (pFilter) {
      state.personalPrayerFilter = pFilter.dataset.personalFilter;
      state.answeringPrayerId = null;
      renderPrayerRoom();
      return;
    }
    const startAns = e.target.closest("[data-start-answer]");
    if (startAns) {
      state.answeringPrayerId = startAns.dataset.startAnswer;
      renderPrayerRoom();
      $(`#gratitude-input-${CSS.escape(state.answeringPrayerId)}`)?.focus();
      return;
    }
    if (e.target.closest("[data-cancel-answer]")) {
      state.answeringPrayerId = null;
      renderPrayerRoom();
      return;
    }
    const confirmAns = e.target.closest("[data-confirm-answer]");
    if (confirmAns) {
      const id = confirmAns.dataset.confirmAnswer;
      const note = $(`#gratitude-input-${CSS.escape(id)}`)?.value || "";
      const next = store.togglePrayerAnswered(id, note);
      if (next) state.prayers = next;
      state.answeringPrayerId = null;
      renderPrayerRoom();
      return;
    }
    const reopenP = e.target.closest("[data-reopen-prayer]");
    if (reopenP) {
      const next = store.togglePrayerAnswered(reopenP.dataset.reopenPrayer, null);
      if (next) state.prayers = next;
      renderPrayerRoom();
      return;
    }
    const delP = e.target.closest("[data-delete-prayer]");
    if (delP) {
      if (confirm(t("prayerConfirmDelete"))) {
        const next = store.deletePrayer(delP.dataset.deletePrayer);
        if (next) state.prayers = next;
        renderPrayerRoom();
      }
      return;
    }

    // My Path & Journal
    const promptBtn = e.target.closest("[data-prompt]");
    if (promptBtn) {
      const box = $("#journal-input");
      if (box) {
        box.value = box.value
          ? `${box.value}\n${promptBtn.dataset.prompt}\n`
          : `${promptBtn.dataset.prompt}\n`;
        state.journalDraft = box.value;
        box.focus();
      }
      return;
    }
    if (e.target.closest("#journal-save")) {
      const box = $("#journal-input");
      const text = box?.value.trim();
      if (!text) return;
      const next = store.addEntry(text);
      if (!next) {
        toast(t("saveFailed"));
        return;
      }
      state.journal = next;
      state.journalDraft = "";
      renderMyPath();
      toast(t("saved"));
      return;
    }
    const jFilter = e.target.closest("[data-journal-filter]");
    if (jFilter) {
      state.journalFilter = jFilter.dataset.journalFilter;
      renderMyPath();
      return;
    }
    const delEntry = e.target.closest("[data-delete-entry]");
    if (delEntry) {
      if (confirm(t("confirmDelete"))) {
        const next = store.removeEntry(delEntry.dataset.deleteEntry);
        if (next) {
          state.journal = next;
          renderMyPath();
        } else {
          toast(t("deleteFailed"));
        }
      }
      return;
    }
    if (e.target.closest("#backup-export")) {
      const payload = store.exportAllData();
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `pad-van-genade-backup-${localISODate()}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      return;
    }
    if (e.target.closest("#mypath-print")) {
      window.print();
      return;
    }
    if (e.target.closest("#clear-all-data")) {
      if (confirm(t("myPathConfirmClearAll"))) {
        store.clearAllData();
        Object.assign(
          state,
          store.loadSaved((state.content?.topics || []).map((x) => x.slug))
        );
        state.lastMood = "";
        renderAll();
        toast(t("myPathCleared"));
      }
      return;
    }

    // Help filters
    const helpMode = e.target.closest("[data-helpmode]");
    if (helpMode) {
      state.helpMode = helpMode.dataset.helpmode;
      renderHelp();
      return;
    }
    const helpTag = e.target.closest("[data-helptag]");
    if (helpTag) {
      state.helpTag = helpTag.dataset.helptag;
      renderHelp();
      return;
    }
    if (e.target.closest("#help-urgent-toggle")) {
      state.helpUrgentOnly = !state.helpUrgentOnly;
      renderHelp();
      return;
    }
    if (e.target.closest("#help-reset-filters")) {
      state.helpTag = "all";
      state.helpUrgentOnly = false;
      renderHelp();
      return;
    }

    // Breathe prayer picker -> update deep link
    const breathePick = e.target.closest("[data-breathe-pick]");
    if (breathePick) {
      state.breatheIdx = Number(breathePick.dataset.breathePick) || 0;
      renderBreatheChapterLink($("#breathe-chapter-wrap"));
      return;
    }

    // My Path remove Bible bookmark
    const rmBm = e.target.closest("[data-remove-bible-bm]");
    if (rmBm && typeof store.getBibleBookmarks === "function") {
      const key = rmBm.dataset.removeBibleBm;
      const item = store.getBibleBookmarks().find((b) => b.key === key);
      if (item) {
        store.toggleBibleBookmark(item);
        renderMyPath();
        toast(getStr("bibleBookmarkRemoved", "Boekmerk verwyder", "Bookmark removed"));
      }
      return;
    }

    // PWA Install
    if (e.target.closest("#pwa-install-btn") && state.deferredInstallPrompt) {
      state.deferredInstallPrompt.prompt();
      state.deferredInstallPrompt.userChoice.finally(() => {
        state.deferredInstallPrompt = null;
        renderAbout();
      });
    }
  });

  // Form submissions (personal prayer)
  document.addEventListener("submit", (e) => {
    if (e.target.id === "personal-prayer-form") {
      e.preventDefault();
      const input = $("#prayer-text-input");
      const select = $("#prayer-cat-select");
      const text = input?.value.trim();
      if (!text) return;
      const next = store.addPrayer({
        text,
        category: select?.value || "algemeen",
      });
      if (!next) {
        toast(t("saveFailed"));
        return;
      }
      state.prayers = next;
      renderPrayerRoom();
      toast(t("saved"));
    }
  });

  // Debounced live search preserving input focus (never rebuild #page-struggles)
  document.addEventListener("input", (e) => {
    if (e.target.id === "journal-input") {
      state.journalDraft = e.target.value;
      return;
    }
    if (e.target.id === "topic-search") {
      state.query = e.target.value;
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => renderTopicResults(), 120);
    }
  });

  // Backup JSON import
  document.addEventListener("change", async (e) => {
    if (e.target.id !== "backup-import") return;
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const result = store.importAllData(text);
      if (!result.ok) {
        toast(t("myPathImportError"));
        return;
      }
      Object.assign(
        state,
        store.loadSaved((state.content?.topics || []).map((x) => x.slug))
      );
      renderAll();
      toast(t("myPathImportSuccess"));
    } catch {
      toast(t("myPathImportError"));
    } finally {
      e.target.value = "";
    }
  });

  // Keyboard arrow navigation in top nav
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && state.comfortOpen) {
      state.comfortOpen = false;
      renderHeaderState();
      $("#comfort-trigger")?.focus();
      return;
    }
    if (!e.target.closest("#top-nav")) return;
    const keys = ["ArrowRight", "ArrowLeft", "Home", "End"];
    if (!keys.includes(e.key)) return;
    const links = $$("#top-nav .nav__link");
    const i = links.indexOf(document.activeElement);
    if (i < 0 || !links.length) return;
    e.preventDefault();
    const next =
      e.key === "Home"
        ? links[0]
        : e.key === "End"
        ? links[links.length - 1]
        : links[(i + (e.key === "ArrowRight" ? 1 : -1) + links.length) % links.length];
    next.focus();
  });

  window.addEventListener("hashchange", () => {
    navigateTo(parseHash(), { replace: true });
  });

  window.addEventListener("online", () => {
    state.online = true;
    renderHeaderState();
  });

  window.addEventListener("offline", () => {
    state.online = false;
    renderHeaderState();
  });

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    state.deferredInstallPrompt = e;
    if (state.page === "about") renderAbout();
  });
}

function stepPassage(delta) {
  const topic = state.content?.topics.find((x) => x.slug === state.topicSlug);
  if (!topic || topic.passages.length < 2) return;
  state.passageIdx =
    (state.passageIdx + delta + topic.passages.length) % topic.passages.length;
  state.positions[topic.slug] = state.passageIdx;
  store.savePositions(state.positions);
  renderTopic();
}

function renderFatal(err) {
  console.error(err);
  document.getElementById("app").innerHTML = `
    <main class="wrap" style="padding-block:4rem">
      <div class="card measure--center">
        <h2>${esc(state.lang === "af" ? "Iets het fout gegaan" : "Something went wrong")}</h2>
        <p>${esc(
          state.lang === "af"
            ? "Die bladsy kon nie laai nie. Laai die bladsy weer of probeer later."
            : "The page could not load. Reload, or try again later."
        )}</p>
        <pre class="muted" style="white-space:pre-wrap;overflow:auto">${esc(String(err))}</pre>
      </div>
    </main>`;
}

function registerSW() {
  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
}

boot();
