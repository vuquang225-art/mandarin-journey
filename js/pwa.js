// Phone app support: service worker, "install app" prompt, offline downloads.
import { esc, modal, toast } from "./ui.js";

const ASSETS = "mj-assets-v1"; // must match sw.js
let deferredPrompt = null;
const listeners = new Set();
const notify = () => listeners.forEach((f) => f());
export const onPwaChange = (f) => { listeners.add(f); return () => listeners.delete(f); };

export const isStandalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
export const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
export const swSupported = () => "serviceWorker" in navigator && window.isSecureContext;
/** Can we offer installation (native prompt, or instructions on iPhone)? */
export const canInstall = () => !isStandalone() && (!!deferredPrompt || isIOS());

export function initPwa() {
  if (isStandalone()) document.body.classList.add("standalone");
  if (swSupported()) {
    navigator.serviceWorker.register("sw.js").then((reg) => {
      // A new version was installed while the app was open: tell the user once.
      reg.addEventListener("updatefound", () => {
        const w = reg.installing;
        w?.addEventListener("statechange", () => {
          if (w.state === "activated" && navigator.serviceWorker.controller) toast("Đã có phiên bản mới — mở lại ứng dụng để cập nhật", "ok");
        });
      });
    }).catch((err) => console.warn("Service worker:", err.message));
  }
  addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferredPrompt = e; notify(); });
  addEventListener("appinstalled", () => { deferredPrompt = null; toast("Đã cài ứng dụng lên máy 🎉", "ok"); notify(); });

  const btn = document.getElementById("installBtn");
  if (btn) {
    const sync = () => btn.classList.toggle("hidden", !canInstall());
    sync(); onPwaChange(sync);
    btn.onclick = installApp;
  }
}

export async function installApp() {
  if (deferredPrompt) {
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === "accepted") deferredPrompt = null;
    notify();
    return;
  }
  showInstallHelp();
}

export function showInstallHelp() {
  const ios = isIOS();
  modal(`<h2>📲 Cài “Học Tiếng Trung” lên điện thoại</h2>
    ${ios ? `<ol class="stack" style="padding-left:20px;gap:8px">
        <li>Mở trang này bằng <b>Safari</b>.</li>
        <li>Bấm nút <b>Chia sẻ</b> <span aria-hidden="true">⬆️</span> ở thanh dưới.</li>
        <li>Chọn <b>Thêm vào MH chính</b> (Add to Home Screen) → <b>Thêm</b>.</li>
      </ol>` : `<ol class="stack" style="padding-left:20px;gap:8px">
        <li>Mở trang này bằng <b>Chrome</b> (Android) hoặc <b>Edge</b>.</li>
        <li>Bấm menu <b>⋮</b> ở góc trên.</li>
        <li>Chọn <b>Cài đặt ứng dụng</b> / <b>Thêm vào màn hình chính</b>.</li>
      </ol>`}
    <p class="small muted">Ứng dụng mở toàn màn hình như app thật, có biểu tượng riêng, và vẫn học được khi không có mạng (sau khi tải dữ liệu ngoại tuyến).</p>
    ${location.protocol === "https:" || location.hostname === "localhost" ? "" : `<div class="notice danger">⚠️ Trang đang chạy qua <b>${esc(location.protocol)}//${esc(location.host)}</b>. Điện thoại chỉ cài được và dùng micro khi trang chạy qua <b>https</b> (ví dụ GitHub Pages).</div>`}`);
}

/* ---------- Offline downloads ---------- */
let listCache = null;
async function offlineList() {
  if (!listCache) listCache = await fetch("data/offline-files.json").then((r) => r.json());
  return listCache;
}

/** How many files of a group are already stored on the device. */
export async function offlineStatus(group) {
  const list = await offlineList();
  const g = list[group];
  if (!("caches" in window)) return { have: 0, total: g.files.length, bytes: g.bytes };
  const cache = await caches.open(ASSETS);
  const keys = new Set((await cache.keys()).map((r) => new URL(r.url).pathname));
  const base = new URL(".", location.href).pathname;
  const have = g.files.filter((f) => keys.has(base + f)).length;
  return { have, total: g.files.length, bytes: g.bytes };
}

/** Download every file of a group into the cache, 6 at a time. */
export async function downloadOffline(group, onProgress) {
  const g = (await offlineList())[group];
  const cache = await caches.open(ASSETS);
  const have = new Set((await cache.keys()).map((r) => r.url));
  const todo = g.files.map((f) => new URL(f, location.href).href).filter((u) => !have.has(u));
  let done = g.files.length - todo.length;
  const retry = [];
  onProgress?.(done, g.files.length);
  const get = async (url) => {
    try { const r = await fetch(url, { cache: "no-store" }); if (!r.ok) return false; await cache.put(url, r); return true; }
    catch { return false; }
  };
  const worker = async () => {
    while (todo.length) {
      const url = todo.shift();
      if (await get(url)) onProgress?.(++done, g.files.length);
      else retry.push(url);
    }
  };
  await Promise.all(Array.from({ length: 4 }, worker));
  let failed = 0;
  for (const url of retry) { // second chance, one at a time (slow or busy connections)
    if (await get(url)) onProgress?.(++done, g.files.length);
    else failed++;
  }
  if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
  return { failed };
}

export async function clearOffline() { if ("caches" in window) await caches.delete(ASSETS); }

/** Settings card for the Progress page. */
export function pwaCard() {
  return `<div class="card section stack" id="pwaCard">
    <h3>📱 Ứng dụng trên điện thoại</h3>
    <p class="small muted">Cài lên màn hình chính để mở như app thật (toàn màn hình, có biểu tượng). Tải dữ liệu để học khi không có mạng.</p>
    <div class="row" id="pwaInstallRow"></div>
    <div class="stack" id="pwaOffline" style="gap:10px"><span class="small muted">Đang kiểm tra bộ nhớ…</span></div>
  </div>`;
}

export async function bindPwaCard(root) {
  const card = root.querySelector("#pwaCard");
  if (!card) return;
  const installRow = card.querySelector("#pwaInstallRow");
  const renderInstall = () => {
    installRow.innerHTML = isStandalone()
      ? `<span class="state mastered">✓ Đang chạy dạng ứng dụng</span>`
      : `<button class="btn primary" id="pwaInstall">📲 Cài ứng dụng</button><button class="btn ghost" id="pwaHelp">Hướng dẫn cài</button>`;
    installRow.querySelector("#pwaInstall")?.addEventListener("click", installApp);
    installRow.querySelector("#pwaHelp")?.addEventListener("click", showInstallHelp);
  };
  renderInstall();
  const off = onPwaChange(() => (document.body.contains(card) ? renderInstall() : off()));

  const box = card.querySelector("#pwaOffline");
  if (!swSupported() || !("caches" in window)) {
    box.innerHTML = `<div class="notice">Chế độ ngoại tuyến cần trang chạy qua <b>https</b> hoặc <b>localhost</b>.</div>`;
    return;
  }
  const groups = [
    { id: "core", name: "Âm thanh từ vựng, hình minh họa, nét chữ" },
    { id: "pinyin", name: "1.632 bản ghi âm tiết Pinyin (Học viện Pinyin, từ 1 chữ)" },
  ];
  const draw = async () => {
    const rows = await Promise.all(groups.map(async (g) => ({ ...g, ...(await offlineStatus(g.id)) })));
    box.innerHTML = rows.map((g) => `<div class="row" style="justify-content:space-between;gap:10px">
        <div><b>${g.name}</b><div class="small muted">${(g.bytes / 1e6).toFixed(1)} MB · đã có ${g.have}/${g.total} tệp</div>
          <div class="progress" style="margin-top:6px;max-width:320px"><span data-bar="${g.id}" style="width:${(g.have / g.total) * 100}%"></span></div></div>
        ${g.have >= g.total ? `<span class="state mastered">✓ Đã tải</span>` : `<button class="btn ghost" data-dl="${g.id}">⬇️ Tải về máy</button>`}
      </div>`).join("") + `<div class="row"><button class="btn ghost sm" id="pwaClear">🧹 Xóa dữ liệu ngoại tuyến</button></div>`;
    box.querySelectorAll("[data-dl]").forEach((b) => (b.onclick = async () => {
      box.querySelectorAll("[data-dl]").forEach((x) => (x.disabled = true));
      const bar = box.querySelector(`[data-bar="${b.dataset.dl}"]`);
      const { failed } = await downloadOffline(b.dataset.dl, (d, t) => { bar.style.width = `${(d / t) * 100}%`; b.textContent = `${Math.round((d / t) * 100)}%`; });
      toast(failed ? `Tải xong, ${failed} tệp lỗi — bấm tải lại để thử tiếp` : "Đã tải để học ngoại tuyến ✓", failed ? "err" : "ok");
      draw();
    }));
    box.querySelector("#pwaClear").onclick = async () => { await clearOffline(); toast("Đã xóa dữ liệu ngoại tuyến", "ok"); draw(); };
  };
  draw();
}
