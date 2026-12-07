// Hash router + sidebar / bottom navigation.
import { stopAudio } from "./audio.js";

export const NAV = [
  { id: "home", icon: "🏠", label: "Trang chủ", sub: "Bảng học tập" },
  { id: "pinyin", icon: "🔤", label: "Pinyin", sub: "Học viện phát âm" },
  { id: "lessons", icon: "📘", label: "Bài học", sub: "Lộ trình bài học" },
  { id: "vocab", icon: "🖼️", label: "Từ vựng", sub: "Từ vựng bằng hình ảnh" },
  { id: "chars", icon: "✍️", label: "Chữ Hán", sub: "Học chữ Hán" },
  { id: "dialogues", icon: "💬", label: "Hội thoại", sub: "Luyện hội thoại" },
  { id: "listening", icon: "🎧", label: "Luyện nghe", sub: "Luyện nghe" },
  { id: "speaking", icon: "🎤", label: "Luyện nói", sub: "Luyện nói" },
  { id: "games", icon: "🎮", label: "Trò chơi", sub: "Trò chơi học tập" },
  { id: "review", icon: "🔁", label: "Ôn tập", sub: "Ôn tập ngắt quãng" },
  { id: "progress", icon: "📈", label: "Tiến độ", sub: "Phân tích học tập" },
];
const BOTTOM = ["home", "lessons", "vocab", "review", "games"];

const routes = {};
export function route(id, fn) { routes[id] = fn; }

export function parseHash() {
  const parts = (location.hash || "#/home").replace(/^#\/?/, "").split("/").map(decodeURIComponent);
  return { id: parts[0] || "home", params: parts.slice(1) };
}

export function renderNav(dueCount = 0) {
  const nav = document.getElementById("nav");
  nav.innerHTML = NAV.map((n) => `<a class="nav-link" href="#/${n.id}" data-nav="${n.id}"><span class="ico">${n.icon}</span>${n.label}${n.id === "review" && dueCount ? `<span class="badge" title="Thẻ đến hạn">${dueCount}</span>` : ""}</a>`).join("");
  document.getElementById("bottomNav").innerHTML = BOTTOM.map((id) => {
    const n = NAV.find((x) => x.id === id);
    return `<a href="#/${n.id}" data-nav="${n.id}"><span class="ico">${n.icon}</span>${n.label}</a>`;
  }).join("");
  markActive();
}

function markActive() {
  const { id } = parseHash();
  const top = id === "lesson" ? "lessons" : id;
  document.querySelectorAll("[data-nav]").forEach((a) => a.classList.toggle("active", a.dataset.nav === top));
}

export function startRouter(onAfter) {
  const view = document.getElementById("view");
  const go = () => {
    const { id, params } = parseHash();
    const fn = routes[id] || routes.notfound;
    stopAudio();
    document.body.classList.remove("drawer-open", "hide-trans");
    const n = NAV.find((x) => x.id === (id === "lesson" ? "lessons" : id));
    document.getElementById("pageTitle").textContent = n ? `${n.icon} ${n.sub}` : "Mandarin Journey";
    view.innerHTML = "";
    fn(view, params);
    markActive();
    window.scrollTo({ top: 0 });
    onAfter?.(id);
  };
  window.addEventListener("hashchange", go);
  // clicking a link to the page we are already on (e.g. "back" from a quiz) re-renders it
  document.addEventListener("click", (e) => {
    const a = e.target.closest('a[href^="#/"]');
    if (a && a.getAttribute("href") === (location.hash || "#/home")) { e.preventDefault(); go(); }
  });
  go();
}

export function initDrawer() {
  const toggle = () => document.body.classList.toggle("drawer-open");
  document.getElementById("menuBtn").addEventListener("click", toggle);
  document.getElementById("drawerBackdrop").addEventListener("click", () => document.body.classList.remove("drawer-open"));
}
