# Pad van Genade · Path of Grace

**Gemaak deur / Created by [jaxtech](https://nageljakes.github.io/jaxtechweb)**

**’n Afrikaanse en Engelse Christelike hulpmiddel vir mense wat deur stryd gaan — gebou vir Suid-Afrika.**
*A bilingual South African Christian resource for people walking through hard seasons.*

’n Gratis, privaat, aflyn-gereed webwerf met die **volledige 66-boek tweetalige Bybel** (Afrikaans 1933/1953 + Engels BSB), ’n Bybelbeloftes-skatkamer, egte Skrifteks vir 68 lewensstryde, eerlike gebed, 7-dae geleide reise, ’n asemhalingsgebed-kamer, ’n privaat gebedslys, geboekmerkte verse en joernaal, deelbare WhatsApp-verskaarte en 25 geverifieerde Suid-Afrikaanse hulplyne. Alles werk plaaslik in jou blaaier — geen rekening, geen bediener, geen ontledings of opsporing nie.

A free, private, offline-first sanctuary offering the **complete 66-book bilingual Bible** (Afrikaans 1933/1953 + English BSB), a Scripture Promises treasury, authentic Scripture for 68 life struggles, honest prayer, 7-day guided journeys, a Breathe & Pray room, a private prayer list, bookmarked verses and journal, shareable WhatsApp verse cards, and 25 verified South African helplines. Everything stays in your browser — no account, no server, no analytics.

---

## Skepper / Creator

Gebou deur **jaxtech** — <https://nageljakes.github.io/jaxtechweb>.
Die erkenning kom uit ’n enkele `CREATOR`-konstante in `app/js/i18n.js`, wat deur sowel die voetskrif as die Oor-bladsy gebruik word.

## Wat dit nie is nie / What this is not

- Nie ’n kerk of gemeente nie.
- Nie ’n mediese, psigiatriese of beradingsdiens nie.
- Nie ’n krisisdiens nie — die webwerf kan nie noodnommers namens jou skakel nie.

As jy in onmiddellike gevaar is, bel **112**, **10111** (SAPS) of **10177** (Ambulans).
As jy dink aan selfbeskadiging, bel **0800 567 567** (SADAG, 24 uur tolvry) of **0861 322 322** (Lifeline, 24 uur).

---

## Opsomming / At a glance

| Kenmerk | Besonderhede |
|---|---|
| **Tale / Languages** | Afrikaans + Suid-Afrikaanse Engels, met kits-taalwisselaar |
| **Volle Bybel / Full Bible** | Al 66 boeke, 1 189 hoofstukke (31 079 AF / 31 102 EN verse), enkeltaal of langs-mekaar AF+EN, merkers, boekmerke, slim verwysing-/sleutelwoordsoektog, en opsionele ~8 MB aflyn-kas |
| **Beloftes / Treasury** | 16 tematiese Bybelbeloftes-versamelings met direkte skakels na die volle hoofstuk |
| **Inhoud / Content** | 68 onderwerpe (insluitend 14 Suid-Afrikaanse temas), 8 × 7-dae reise, gebedsbiblioteek & 365 daaglikse verse |
| **Hulplyne / Help** | 25 geverifieerde Suid-Afrikaanse dienste met direkte skakel-, WhatsApp- en USSD-knoppies |
| **Leesgerief / Comfort** | Outo / Lig (*Karoo Dawn*) / Donker (*Evening Sanctuary*) / Sepia (*Candlelit Bible*) + 3 teksgroottes |
| **Deel / Share** | Canvas-verskaarte (1:1 & 9:16 WhatsApp Status) |
| **Privaatheid / Privacy** | Nul bedieners. Alles in `localStorage` (`pvg:*`) met JSON-rugsteun en -herstel |
| **PWA** | Installeerbaar en werk aflyn via Service Worker (`pvg-v6` + `pvg-bible-v1`) |

---

## Die Skrifbronne / Scripture sources

Alle Skrifteks word **nooit met die hand getik nie**. Tydens die bouproses word al 66 boeke, daaglikse verse, beloftes, onderwerpe, reise en gebede regstreeks uit die onderstaande brondatabasisse verpak, met deterministiese versindeling-belyning tussen die 1953-Afrikaans en die BSB (bv. Psalms-opskrifte). `tools/verify_scripture.py` verifieer elke vers karakter vir karakter teen die brondata.

All Scripture text is **compiled deterministically at build time** — never hand-typed — with automated versification alignment between the 1953 Afrikaans and English BSB (including Psalm superscriptions), and verified character-for-character by `tools/verify_scripture.py`.

| Taal | Vertaling | Erkenning & Lisensie |
|---|---|---|
| Afrikaans | Die Bybel in Afrikaans (1933/1953 Ou Vertaling) | Kopiereg gehou deur die **Bybelgenootskap van Suid-Afrika (Bible Society of South Africa)** — met respek vir gratis, nie-kommersiële bediening en persoonlike studie (via [GetBible](https://getbible.net)) |
| English | Berean Standard Bible (BSB) | CC0 Public Domain (via [scrollmapper/bible_databases](https://github.com/scrollmapper/bible_databases)) |

---

## Bou en ontwikkeling / Building

Die webwerf is ’n **statiese PWA met geen runtime-afhanklikhede nie** — geen bundler nie. Jy kan dit regstreeks op GitHub Pages, Netlify, Cloudflare Pages of enige statiese webbediener plaas.

```bash
# Plaaslike ontwikkelingsbediener / Local dev server
python3 -m http.server 8848
# open http://127.0.0.1:8848
```

### Herbou die databundels / Rebuilding the data bundles

```bash
python3 tools/build_bible.py     # -> data/bible/index.json + data/bible/{66 slugs}.json
python3 tools/build.py           # -> data/content.json (+ sitemap.xml)
python3 tools/build_daily.py     # -> data/daily.json (365 verses)
python3 tools/build_treasury.py  # -> data/treasury.json (16 promise collections)
python3 tools/build_extras.py    # -> data/journeys.json & data/prayers.json
python3 tools/verify_scripture.py --strict-daily  # -> full integrity verification
```

Die Python-gereedskap lees uit `tools/verses.py` en die gekaste volledige Bybels in `tools/cache/` (`aov.json` en `bsb-books.json`), sodat die bouproses deterministies en aflyn herhaal kan word.

---

## Struktuur / Layout

```text
index.html                 # Static semantic shell (zero inline JS)
manifest.webmanifest       # PWA manifest with shortcuts
sw.js                      # Offline-first service worker
robots.txt                 # Crawler instructions & sitemap link
sitemap.xml                # Generated canonical sitemap
assets/                    # SVG/PNG icons, 8 hero landscapes, og-share, credits.json
app/css/app.css            # Light, Dark & Sepia themes + responsive editorial styles
app/js/app.js              # SPA router, shell & interactive views
app/js/bible.js            # Full 66-book Bible reader, search, offline cache & Treasury
app/js/i18n.js             # Complete Afrikaans & English UI copy + CREATOR credit
app/js/store.js            # Resilient localStorage wrapper (pvg:*) + backup/restore
app/js/breathe.js          # 4-4-6 Breathe & Pray controller
app/js/share-card.js       # Canvas renderer for 1:1 & 9:16 WhatsApp verse cards
data/bible/                # BUILT — index.json + 66 minified bilingual book bundles (~8.1 MiB)
data/content.json          # BUILT — 68 topics, moods & Scripture passages
data/treasury.json         # BUILT — 16 Scripture Promises collections
data/daily.json            # BUILT — 365 daily verses
data/journeys.json         # BUILT — 8 seven-day guided journeys
data/prayers.json          # BUILT — Prayer library & breath prayers
data/help.json             # 25 verified South African helplines & USSD/WhatsApp links
tools/                     # Build scripts, versification engine, verifier, cache & sources
```

---

## Privaatheid & Lisensie / Privacy & Licence

Geen bediener. Geen rekening. Geen ontledings nie. Jou joernaal, gebedslys, gestoorde onderwerpe en reisvordering leef uitsluitlik in jou blaaier se `localStorage` en kan enige tyd as JSON uitgevoer of uitgevee word.

Die kode is vry om te gebruik en te deel. Beeldkrediete en lisensies word in `assets/img/credits.json` en `assets/img/CREDITS.md` gehou. Hulp- en kontaknommers moet akkuraat gehou word — hierdie webwerf is nie mediese of beradingsadvies nie.
