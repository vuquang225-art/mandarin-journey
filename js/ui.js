// Small UI helpers shared by every page.

export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export const sample = (arr, n) => shuffle(arr).slice(0, n);
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

/** Deterministic PRNG (used for the daily challenge so everyone gets the same set for a date). */
export function seeded(seedStr) {
  let h = 1779033703 ^ seedStr.length;
  for (let i = 0; i < seedStr.length; i++) { h = Math.imul(h ^ seedStr.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  return () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
}
export function shuffleWith(arr, rnd) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/** OpenMoji file name for an emoji: code points in hex, FE0F removed. */
export function emojiCode(e) {
  return [...e].map((c) => c.codePointAt(0)).filter((cp) => cp !== 0xfe0f).map((cp) => cp.toString(16).toUpperCase().padStart(4, "0")).join("-");
}

/** Illustration with graceful fallback: OpenMoji SVG → native emoji → the character itself. */
export function pic(word, cls = "") {
  if (!word.img) return `<div class="pic ${cls}"><span class="glyph-fallback">${esc(word.zh?.[0] || "?")}</span></div>`;
  const src = `assets/images/openmoji/${emojiCode(word.img)}.svg`;
  return `<div class="pic ${cls}"><img src="${src}" alt="${esc(word.vi || "")}" loading="lazy" decoding="async"
    onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'emoji-fallback',textContent:${esc(JSON.stringify(word.img))}}))"></div>`;
}

/** Chinese word with pinyin underneath. */
export function zhw(zh, py, style = "") {
  return `<span class="zhw" style="${style}"><span class="hz">${esc(zh)}</span><span class="py">${esc(py)}</span></span>`;
}

/** A sentence block: characters, pinyin, Vietnamese. */
export function sent(s, { vi = true, hideable = false } = {}) {
  return `<div class="sent"><div class="hz">${esc(s.zh)}</div><div class="py">${esc(s.py)}</div>${vi ? `<div class="vi ${hideable ? "hideable" : ""}">${esc(s.vi)}</div>` : ""}</div>`;
}

export const sayBtn = (id, extra = "", label = "Nghe phát âm") => `<button class="icon-btn ${extra}" data-say="${esc(id)}" aria-label="${label}" title="${label}">🔊</button>`;
export const sayTextBtn = (zh, extra = "", label = "Nghe câu") => `<button class="icon-btn ${extra}" data-say-text="${esc(zh)}" aria-label="${label}" title="${label}">🔊</button>`;
export const slowTextBtn = (zh, extra = "") => `<button class="icon-btn ${extra}" data-say-text="${esc(zh)}" data-rate="0.6" aria-label="Nghe chậm" title="Nghe chậm (0.6x)">🐢</button>`;

export function toast(msg, type = "") {
  const box = document.getElementById("toasts");
  const t = document.createElement("div");
  t.className = `toast ${type}`;
  t.textContent = msg;
  box.appendChild(t);
  setTimeout(() => t.remove(), 2600);
}

export function modal(html, { onClose } = {}) {
  const back = document.createElement("div");
  back.className = "modal-backdrop";
  back.innerHTML = `<div class="modal" role="dialog" aria-modal="true"><button class="icon-btn sm close" aria-label="Đóng">✕</button>${html}</div>`;
  const close = () => { back.remove(); document.removeEventListener("keydown", onKey); onClose?.(); };
  const onKey = (e) => { if (e.key === "Escape") close(); };
  back.addEventListener("click", (e) => { if (e.target === back || e.target.closest(".close")) close(); });
  document.addEventListener("keydown", onKey);
  document.body.appendChild(back);
  back.querySelector(".modal").focus?.();
  return { el: back.querySelector(".modal"), close };
}

export function confirmDialog(message, okLabel = "Đồng ý", danger = false) {
  return new Promise((resolve) => {
    const m = modal(`<h2>Xác nhận</h2><p>${message}</p>
      <div class="row" style="justify-content:flex-end;margin-top:18px">
        <button class="btn ghost" data-c="0">Hủy</button>
        <button class="btn ${danger ? "danger" : "primary"}" data-c="1">${esc(okLabel)}</button></div>`, { onClose: () => resolve(false) });
    m.el.addEventListener("click", (e) => {
      const b = e.target.closest("[data-c]");
      if (!b) return;
      const ok = b.dataset.c === "1";
      m.close();
      resolve(ok);
    });
  });
}

export function ring(pct, color = "var(--jade)") {
  const r = 22, c = 2 * Math.PI * r, off = c * (1 - Math.max(0, Math.min(1, pct)));
  return `<svg class="ring" viewBox="0 0 54 54"><circle class="bg" cx="27" cy="27" r="${r}"/><circle class="fg" cx="27" cy="27" r="${r}" style="stroke:${color}" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}"/></svg>`;
}

export function fmtMinutes(sec) {
  const m = Math.round(sec / 60);
  if (m < 60) return `${m} phút`;
  return `${Math.floor(m / 60)} giờ ${m % 60} phút`;
}

/** Strip tone marks: "nǐ hǎo" → "ni hao" (ü → v / u kept as ü). */
export function plainPinyin(py) {
  return py.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ü/g, "v").toLowerCase();
}
