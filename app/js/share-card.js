/* Pad van Genade — Shareable WhatsApp & Status Verse Card generator.
   Pure <canvas> renderer combining any South African hero photo, a dark
   editorial scrim, line-wrapped serif Scripture, reference, and subtle credit. */

const FORMATS = {
  square: { width: 1080, height: 1080 },
  status: { width: 1080, height: 1920 },
};

const imageCache = new Map();

function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function loadImage(src) {
  if (imageCache.has(src)) return imageCache.get(src);
  const p = new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Image load failed: ${src}`));
    img.src = src;
  });
  imageCache.set(src, p);
  return p;
}

async function loadHeroPhoto(slug) {
  const webp = new URL(`assets/img/${slug}.webp`, document.baseURI).href;
  const jpg = new URL(`assets/img/${slug}.jpg`, document.baseURI).href;
  try {
    return await loadImage(webp);
  } catch {
    return await loadImage(jpg);
  }
}

function wrapLines(ctx, text, maxWidth) {
  const paragraphs = String(text || "").split(/\n+/);
  const lines = [];
  for (const para of paragraphs) {
    const words = para.trim().split(/\s+/).filter(Boolean);
    if (!words.length) continue;
    let current = words[0];
    for (let i = 1; i < words.length; i++) {
      const candidate = `${current} ${words[i]}`;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        lines.push(current);
        current = words[i];
      }
    }
    lines.push(current);
  }
  return lines;
}

function drawCover(ctx, img, w, h) {
  const ir = img.width / img.height;
  const cr = w / h;
  let dw, dh, dx, dy;
  if (ir > cr) {
    dh = h;
    dw = h * ir;
    dx = (w - dw) / 2;
    dy = 0;
  } else {
    dw = w;
    dh = w / ir;
    dx = 0;
    dy = (h - dh) / 2;
  }
  ctx.drawImage(img, dx, dy, dw, dh);
}

/**
 * Render a verse card onto `canvas`.
 */
export async function renderVerseCard(canvas, opts) {
  const {
    text = "",
    ref = "",
    field = "",
    heroSlug = "karoo-sunrise",
    format = "square",
    brand = "Pad van Genade",
  } = opts;

  const spec = FORMATS[format] || FORMATS.square;
  const W = spec.width;
  const H = spec.height;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");

  // 1. Calm gradient fallback + South African landscape photo
  const bgGrad = ctx.createLinearGradient(0, 0, W, H);
  bgGrad.addColorStop(0, "#103933");
  bgGrad.addColorStop(1, "#184e47");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  try {
    const img = await loadHeroPhoto(heroSlug);
    drawCover(ctx, img, W, H);
  } catch {
    // Keep calm gradient background if image unavailable
  }

  // 2. Tasteful dark editorial scrim
  const scrim = ctx.createLinearGradient(0, 0, 0, H);
  scrim.addColorStop(0, "rgba(9, 20, 18, 0.54)");
  scrim.addColorStop(0.5, "rgba(9, 20, 18, 0.66)");
  scrim.addColorStop(1, "rgba(6, 15, 13, 0.84)");
  ctx.fillStyle = scrim;
  ctx.fillRect(0, 0, W, H);

  // 3. Subtle editorial inner hairline frame
  const pad = format === "status" ? 64 : 56;
  ctx.strokeStyle = "rgba(223, 186, 120, 0.36)";
  ctx.lineWidth = 2;
  ctx.strokeRect(pad, pad, W - pad * 2, H - pad * 2);

  // 4. Typography sizing — scale gracefully for short & long multi-verse passages
  const isStatus = format === "status";
  const topReserved = pad + (field ? 126 : 74);
  const bottomReserved = H - pad - 158;
  const maxTextH = isStatus
    ? Math.min(H - pad * 2 - 480, bottomReserved - topReserved - 24)
    : bottomReserved - topReserved - 24;

  let maxTextW = W - pad * 2 - 112;
  let fontSize = isStatus ? 50 : 46;
  const minFont = 16;
  let lines = [];
  let lineHeight = fontSize * 1.44;

  while (fontSize >= minFont) {
    const spacing = fontSize >= 36 ? 1.44 : fontSize >= 28 ? 1.36 : 1.28;
    const widthLimit = fontSize <= 26 ? W - pad * 2 - 72 : maxTextW;
    ctx.font = `500 ${fontSize}px "Newsreader", Georgia, "Times New Roman", serif`;
    lineHeight = fontSize * spacing;
    lines = wrapLines(ctx, text, widthLimit);
    if (lines.length * lineHeight <= maxTextH) {
      maxTextW = widthLimit;
      break;
    }
    fontSize -= fontSize > 28 ? 2 : 1;
  }

  // Final safety clamp if an exceptionally long multi-verse block still approaches limits
  if (lines.length * lineHeight > maxTextH && lines.length > 0) {
    lineHeight = Math.max(fontSize * 1.16, maxTextH / lines.length);
  }

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const totalTextH = lines.length * lineHeight;
  const blockCenterY = (topReserved + bottomReserved) / 2;
  const startY = Math.max(
    topReserved + lineHeight / 2,
    blockCenterY - totalTextH / 2 + lineHeight / 2
  );
  const firstLineTop = startY - lineHeight / 2;
  const lastLineBottom = startY + (lines.length - 0.5) * lineHeight;

  // 5. Optional field / theme eyebrow
  if (field) {
    ctx.font = `700 22px "Plus Jakarta Sans", system-ui, -apple-system, sans-serif`;
    ctx.fillStyle = "#dfba78";
    const eyebrowY = Math.max(pad + 54, Math.min(firstLineTop - 42, pad + 110));
    ctx.fillText(field.toUpperCase(), W / 2, eyebrowY, W - pad * 2 - 48);
  }

  // 6. Scripture quote lines
  ctx.font = `500 ${fontSize}px "Newsreader", Georgia, "Times New Roman", serif`;
  ctx.fillStyle = "#faf7f2";
  ctx.shadowColor = "rgba(0, 0, 0, 0.45)";
  ctx.shadowBlur = 12;
  lines.forEach((line, i) => {
    ctx.fillText(line, W / 2, startY + i * lineHeight, maxTextW);
  });
  ctx.shadowBlur = 0;

  // 7. Golden divider + Scripture reference
  const refY = Math.min(H - pad - 110, Math.max(lastLineBottom + 48, blockCenterY + totalTextH / 2 + 44));
  ctx.fillStyle = "#dfba78";
  ctx.fillRect(W / 2 - 44, refY - 30, 88, 2);

  ctx.font = `600 28px "Plus Jakarta Sans", system-ui, -apple-system, sans-serif`;
  ctx.fillStyle = "#f2ece1";
  ctx.fillText(`— ${ref}`, W / 2, refY + 8, W - pad * 2 - 48);

  // 8. Subtle Pad van Genade credit
  ctx.font = `600 22px "Plus Jakarta Sans", system-ui, -apple-system, sans-serif`;
  ctx.fillStyle = "rgba(250, 247, 242, 0.76)";
  ctx.fillText(brand, W / 2, H - pad - 40);
}

/**
 * Open or update the interactive Share Verse Card modal.
 */
export function openShareCardModal(opts) {
  const {
    text,
    ref,
    field = "",
    lang = "af",
    strings = {},
    heroSlugs = [
      "karoo-sunrise",
      "fynbos-dawn",
      "highveld-clearing",
      "sanctuary-light",
      "drakensberg",
      "tablemount",
      "sunflowers",
      "springbok",
    ],
    initialHero = "karoo-sunrise",
    credits = [],
    onToast = () => {},
  } = opts;

  let modal = document.getElementById("share-card-modal");
  if (!modal) {
    modal = document.createElement("div");
    modal.id = "share-card-modal";
    modal.className = "modal";
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-labelledby", "share-card-title");
    modal.hidden = true;
    document.body.appendChild(modal);
  }

  let currentHero = heroSlugs.includes(initialHero) ? initialHero : heroSlugs[0];
  let currentFormat = "square";
  const previousFocus = document.activeElement;

  const creditName = (slug) => {
    const found = credits.find((c) => c.id === slug);
    return found?.subject?.[lang] || slug.replace(/-/g, " ");
  };

  modal.innerHTML = `
    <div class="modal__backdrop" data-modal-close></div>
    <div class="modal__dialog">
      <div class="modal__head">
        <h2 id="share-card-title">${esc(strings.shareModalTitle || strings.shareCardTitle || "Deelbare Verskaart")}</h2>
        <button type="button" class="modal__close" data-modal-close aria-label="${esc(strings.shareClose || strings.closeLabel || "Maak toe")}">✕</button>
      </div>

      <div class="seg-control" style="margin-bottom:0.85rem" role="group" aria-label="${esc(strings.shareFormatLabel || "Formaat")}">
        <button type="button" class="seg-btn" data-card-format="square" aria-pressed="true">${esc(strings.squareFormat || "Vierkant (1:1)")}</button>
        <button type="button" class="seg-btn" data-card-format="status" aria-pressed="false">${esc(strings.statusFormat || "WhatsApp Status (9:16)")}</button>
      </div>

      <div class="share-canvas-wrap">
        <canvas id="share-card-canvas"></canvas>
      </div>

      <span class="comfort-group__label">${esc(strings.sharePhotoLabel || "Agtergrondfoto")}</span>
      <div class="photo-picker" role="group" aria-label="${esc(strings.sharePhotoLabel || "Agtergrondfoto")}">
        ${heroSlugs.map((slug) => `
          <button type="button" class="photo-thumb" data-card-hero="${esc(slug)}"
                  aria-pressed="${slug === currentHero}" title="${esc(creditName(slug))}">
            <picture>
              <source srcset="assets/img/${esc(slug)}.webp" type="image/webp">
              <img src="assets/img/${esc(slug)}.jpg" alt="${esc(creditName(slug))}" loading="lazy">
            </picture>
          </button>
        `).join("")}
      </div>

      <div class="modal__actions">
        <button type="button" class="btn" id="share-card-copy">${esc(strings.shareCopy || "Kopieer")}</button>
        <button type="button" class="btn" id="share-card-download">${esc(strings.downloadPng || "Laai PNG af")}</button>
        <button type="button" class="btn btn--primary" id="share-card-native">${esc(strings.shareNative || "Deel prentjie")}</button>
      </div>
    </div>
  `;

  const canvas = modal.querySelector("#share-card-canvas");
  const draw = () =>
    renderVerseCard(canvas, {
      text,
      ref,
      field,
      heroSlug: currentHero,
      format: currentFormat,
      brand: strings.brand || "Pad van Genade",
    });

  const close = () => {
    modal.hidden = true;
    document.removeEventListener("keydown", onKey);
    if (previousFocus && typeof previousFocus.focus === "function") {
      previousFocus.focus();
    }
  };

  const onKey = (e) => {
    if (e.key === "Escape") close();
  };

  modal.onclick = async (e) => {
    if (e.target.closest("[data-modal-close]")) {
      close();
      return;
    }
    const fmt = e.target.closest("[data-card-format]");
    if (fmt) {
      currentFormat = fmt.dataset.cardFormat;
      modal.querySelectorAll("[data-card-format]").forEach((b) =>
        b.setAttribute("aria-pressed", String(b.dataset.cardFormat === currentFormat))
      );
      await draw();
      return;
    }
    const heroBtn = e.target.closest("[data-card-hero]");
    if (heroBtn) {
      currentHero = heroBtn.dataset.cardHero;
      modal.querySelectorAll("[data-card-hero]").forEach((b) =>
        b.setAttribute("aria-pressed", String(b.dataset.cardHero === currentHero))
      );
      await draw();
      return;
    }
    if (e.target.closest("#share-card-copy")) {
      const shareStr = `${text}\n— ${ref}\n\n${strings.brand || "Pad van Genade"}`;
      try {
        await navigator.clipboard.writeText(shareStr);
        onToast(strings.shareCopied || "Gekopieer");
      } catch {
        onToast(strings.copyFailed || "Kon nie outomaties kopieer nie");
      }
      return;
    }
    if (e.target.closest("#share-card-download")) {
      await downloadCanvasPng(canvas, `pad-van-genade-${currentHero}.png`, onToast, strings);
      return;
    }
    if (e.target.closest("#share-card-native")) {
      await shareCanvasNative(canvas, {
        text: `${text} — ${ref}`,
        title: strings.brand || "Pad van Genade",
        filename: `pad-van-genade-${currentHero}.png`,
        onToast,
        strings,
      });
    }
  };

  modal.hidden = false;
  document.addEventListener("keydown", onKey);
  draw();
  modal.querySelector("[data-modal-close]")?.focus();
}

async function canvasToBlob(canvas) {
  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), "image/png"));
}

async function downloadCanvasPng(canvas, filename, onToast, strings) {
  const blob = await canvasToBlob(canvas);
  if (!blob) {
    onToast(strings.shareError || "Kon nie die prentjie skep nie.");
    return;
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  onToast(strings.shareCopied || "Gekopieer");
}

async function shareCanvasNative(canvas, { text, title, filename, onToast, strings }) {
  const blob = await canvasToBlob(canvas);
  if (!blob) {
    onToast(strings.shareError || "Kon nie die prentjie skep nie.");
    return;
  }
  const file = new File([blob], filename, { type: "image/png" });
  if (navigator.canShare && navigator.canShare({ files: [file] }) && navigator.share) {
    try {
      await navigator.share({ files: [file], title, text });
      return;
    } catch (err) {
      if (err && err.name === "AbortError") return;
    }
  }
  await downloadCanvasPng(canvas, filename, onToast, strings);
}
