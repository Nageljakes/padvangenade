/* Pad van Genade — Guided Breathe & Pray sanctuary (4s inhale / 4s hold / 6s exhale).
   Manages its own timers and animation state and cleans them up cleanly when
   unmounted or when the active route changes. */

const PHASES = [
  { id: "inhale", durationMs: 4000 },
  { id: "hold", durationMs: 4000 },
  { id: "exhale", durationMs: 6000 },
];

const TOTAL_CYCLE_MS = PHASES.reduce((sum, p) => sum + p.durationMs, 0);

function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Create a self-contained Breathe & Pray controller that mounts into `host`
 * and cleans up all timers/animation frames on `destroy()`.
 */
export function createBreatheController() {
  let rafId = null;
  let running = false;
  let startTs = 0;
  let pausedElapsed = 0;
  let lastPhaseId = "idle";
  let completedCycles = 0;
  let selectedIndex = 0;
  let hostEl = null;
  let currentOpts = null;

  function stopTimers() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function destroy() {
    running = false;
    stopTimers();
    if (hostEl) {
      hostEl.onclick = null;
      hostEl = null;
    }
  }

  function phaseAt(cycleElapsedMs) {
    let acc = 0;
    for (const p of PHASES) {
      if (cycleElapsedMs < acc + p.durationMs) {
        const within = cycleElapsedMs - acc;
        const remainingSec = Math.ceil((p.durationMs - within) / 1000);
        return { id: p.id, remainingSec };
      }
      acc += p.durationMs;
    }
    return { id: "inhale", remainingSec: 4 };
  }

  function phaseLabel(id, strings) {
    if (id === "inhale") return strings.breatheInhale || "Asem rustig in";
    if (id === "hold") return strings.breatheHold || "Hou sagkens vas";
    if (id === "exhale") return strings.breatheExhale || "Asem stadig uit";
    return strings.breatheReady || "Gereed";
  }

  function phasePrompt(id, prayer, lang) {
    if (!prayer) return "";
    if (id === "inhale") return prayer.inhale?.[lang] || prayer.inhale?.af || "";
    if (id === "exhale") return prayer.exhale?.[lang] || prayer.exhale?.af || "";
    if (id === "hold") {
      return lang === "af"
        ? "Wees stil en weet dat Ek God is."
        : "Be still, and know that I am God.";
    }
    return prayer.inhale?.[lang] || "";
  }

  function updateVisual(elapsedMs) {
    if (!hostEl || !currentOpts) return;
    const { lang, strings, prayers } = currentOpts;
    const prayer = prayers[selectedIndex] || prayers[0];
    const stage = hostEl.querySelector(".breathe-stage");
    const halo = hostEl.querySelector(".breathe-halo");
    const phaseEl = hostEl.querySelector(".breathe-phase");
    const timerEl = hostEl.querySelector(".breathe-timer");
    const promptEl = hostEl.querySelector(".breathe-phrase");
    const cyclesEl = hostEl.querySelector(".breathe-cycles");
    const toggleBtn = hostEl.querySelector("[data-breathe-toggle]");

    if (!stage || !halo) return;

    if (!running && elapsedMs === 0) {
      stage.dataset.phase = "idle";
      halo.dataset.phase = "idle";
      if (phaseEl) phaseEl.textContent = phaseLabel("idle", strings);
      if (timerEl) timerEl.textContent = "4 · 4 · 6";
      if (promptEl) promptEl.textContent = phasePrompt("idle", prayer, lang);
      if (toggleBtn) toggleBtn.textContent = strings.breatheStart || "Begin";
      if (cyclesEl) {
        cyclesEl.textContent = `${strings.breatheCycles || "Siklusse"}: ${completedCycles}`;
      }
      return;
    }

    const cycleCount = Math.floor(elapsedMs / TOTAL_CYCLE_MS);
    if (cycleCount > completedCycles) completedCycles = cycleCount;
    const cycleElapsed = elapsedMs % TOTAL_CYCLE_MS;
    const info = phaseAt(cycleElapsed);

    stage.dataset.phase = info.id;
    halo.dataset.phase = info.id;

    if (info.id !== lastPhaseId) {
      lastPhaseId = info.id;
      if (phaseEl) phaseEl.textContent = phaseLabel(info.id, strings);
      if (promptEl) promptEl.textContent = phasePrompt(info.id, prayer, lang);
    }
    if (timerEl) timerEl.textContent = `${info.remainingSec}s`;
    if (cyclesEl) {
      cyclesEl.textContent = `${strings.breatheCycles || "Siklusse"}: ${completedCycles}`;
    }
    if (toggleBtn) {
      toggleBtn.textContent = running
        ? (strings.breathePause || "Pouseer")
        : (strings.breatheResume || "Hervat");
    }
  }

  function tick(now) {
    if (!running || !hostEl) return;
    updateVisual(now - startTs);
    rafId = requestAnimationFrame(tick);
  }

  function start() {
    if (running) return;
    running = true;
    startTs = performance.now() - pausedElapsed;
    lastPhaseId = "";
    rafId = requestAnimationFrame(tick);
  }

  function pause() {
    if (!running) return;
    running = false;
    pausedElapsed = performance.now() - startTs;
    stopTimers();
    updateVisual(pausedElapsed);
  }

  function reset() {
    running = false;
    pausedElapsed = 0;
    completedCycles = 0;
    lastPhaseId = "idle";
    stopTimers();
    updateVisual(0);
  }

  function mount(host, opts) {
    destroy();
    hostEl = host;
    currentOpts = opts;
    const { prayers = [], lang = "af", strings = {}, initialIndex = 0 } = opts;
    if (initialIndex >= 0 && initialIndex < prayers.length) selectedIndex = initialIndex;
    if (selectedIndex >= prayers.length) selectedIndex = 0;
    const prayer = prayers[selectedIndex] || prayers[0];

    const L = (obj) => (obj ? (obj[lang] ?? obj.af ?? obj.en ?? "") : "");

    host.innerHTML = `
      <div class="breathe-sanctuary">
        ${prayers.length > 1 ? `
          <div class="chips" style="justify-content:center" role="group" aria-label="${esc(strings.breatheChoose || "Kies ’n asemgebed")}">
            ${prayers.map((p, idx) => `
              <button type="button" class="chip" data-breathe-pick="${idx}" aria-pressed="${idx === selectedIndex}">
                ${esc(L(p.title))}
              </button>
            `).join("")}
          </div>
        ` : ""}

        <div class="breathe-stage" data-phase="idle">
          <div class="breathe-halo" data-phase="idle">
            <div class="breathe-ring breathe-ring--outer" aria-hidden="true"></div>
            <div class="breathe-ring breathe-ring--mid" aria-hidden="true"></div>
            <div class="breathe-core">
              <span class="breathe-phase" role="status" aria-live="polite">${esc(phaseLabel("idle", strings))}</span>
              <span class="breathe-timer">4 · 4 · 6</span>
            </div>
          </div>

          <p class="breathe-phrase">${esc(phasePrompt("idle", prayer, lang))}</p>

          <div class="breathe-controls">
            <button type="button" class="btn btn--primary" data-breathe-toggle>${esc(strings.breatheStart || "Begin")}</button>
            <button type="button" class="btn" data-breathe-reset>${esc(strings.breatheStop || "Stop")}</button>
          </div>
          <p class="muted breathe-cycles" style="margin:.85rem 0 0">${esc(strings.breatheCycles || "Siklusse")}: 0</p>
        </div>

        ${prayer?.passage ? `
          <div class="card" style="text-align:left">
            <div class="verse" style="margin:0">
              <span class="verse__ref">${esc(prayer.passage[lang]?.ref || prayer.passage.af?.ref || "")}</span>
              <p class="verse__text">${esc(prayer.passage[lang]?.text || prayer.passage.af?.text || "")}</p>
            </div>
          </div>
        ` : ""}
      </div>
    `;

    host.onclick = (e) => {
      const pick = e.target.closest("[data-breathe-pick]");
      if (pick) {
        const nextIdx = Number(pick.dataset.breathePick) || 0;
        const wasRunning = running;
        reset();
        mount(host, { ...opts, initialIndex: nextIdx });
        if (wasRunning) start();
        return;
      }
      if (e.target.closest("[data-breathe-toggle]")) {
        if (running) pause();
        else start();
        return;
      }
      if (e.target.closest("[data-breathe-reset]")) {
        reset();
      }
    };

    updateVisual(0);
  }

  return { mount, destroy, pause, reset };
}
