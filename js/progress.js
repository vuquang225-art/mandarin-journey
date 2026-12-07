// Persistent learning progress (LocalStorage), study-time tracking, streaks, achievements and the Progress page.
import { esc, toast, confirmDialog, fmtMinutes, ring } from "./ui.js";
import { pwaCard, bindPwaCard } from "./pwa.js";

const KEY = "mandarin-journey.v1";

const DEFAULT = () => ({
  version: 1,
  createdAt: Date.now(),
  settings: { showPinyin: true, showHanzi: true, rate: 1, voiceURI: "", dailyGoalMin: 10, newPerDay: 10 },
  lessons: {},        // id -> { best, attempts, completedAt }
  srs: {},            // wordId -> card (see review.js)
  days: {},           // 'YYYY-MM-DD' -> { sec, reviews, xp, correct, answered }
  xp: 0,
  listening: { correct: 0, total: 0, sessions: [] },
  speaking: { history: [] },
  games: {},          // gameId -> { best, plays, last }
  daily: {},          // date -> { score, max }
  wordStats: {},      // wordId -> { correct, wrong }
  achievements: {},   // id -> timestamp
});

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT();
    const data = JSON.parse(raw);
    const base = DEFAULT();
    return { ...base, ...data, settings: { ...base.settings, ...(data.settings || {}) } };
  } catch {
    return DEFAULT();
  }
}

export const store = load();
export let storageOk = true;

export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(store)); storageOk = true; }
  catch { storageOk = false; }
}

export function dayKey(d = new Date()) {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
export function today() {
  const k = dayKey();
  if (!store.days[k]) store.days[k] = { sec: 0, reviews: 0, xp: 0, correct: 0, answered: 0 };
  return store.days[k];
}

/* ---------------- recording activity ---------------- */
export function addTime(sec) { today().sec += sec; save(); }

export function addXP(n) {
  store.xp += n;
  today().xp += n;
  save();
  checkAchievements();
}

export function recordAnswer(correct, wordId) {
  const t = today();
  t.answered++;
  if (correct) t.correct++;
  if (wordId) {
    const s = (store.wordStats[wordId] ||= { correct: 0, wrong: 0 });
    correct ? s.correct++ : s.wrong++;
  }
  save();
}

export function recordLesson(id, pct) {
  const l = (store.lessons[id] ||= { best: 0, attempts: 0, completedAt: null });
  l.attempts++;
  l.best = Math.max(l.best, pct);
  const passedNow = pct >= 70 && !l.completedAt;
  if (pct >= 70 && !l.completedAt) l.completedAt = Date.now();
  save();
  addXP(passedNow ? 50 : 10);
  return passedNow;
}
export const lessonDone = (id) => !!store.lessons[id]?.completedAt;

export function recordGame(id, score, max) {
  const g = (store.games[id] ||= { best: 0, plays: 0, last: 0, bestPct: 0 });
  g.plays++;
  g.last = score;
  g.best = Math.max(g.best, score);
  g.bestPct = Math.max(g.bestPct || 0, max ? Math.round((score / max) * 100) : 0);
  save();
  addXP(Math.round(score / 2) + 5);
}

export function recordListening(correct, total, mode) {
  store.listening.correct += correct;
  store.listening.total += total;
  store.listening.sessions.unshift({ t: Date.now(), correct, total, mode });
  store.listening.sessions = store.listening.sessions.slice(0, 50);
  save();
}

export function recordSpeaking(entry) {
  store.speaking.history.unshift({ t: Date.now(), ...entry });
  store.speaking.history = store.speaking.history.slice(0, 100);
  save();
  addXP(5);
}

/* ---------------- derived stats ---------------- */
export function streak() {
  const active = (k) => { const d = store.days[k]; return d && (d.sec >= 60 || d.xp > 0 || d.reviews > 0); };
  let n = 0;
  const d = new Date();
  if (!active(dayKey(d))) d.setDate(d.getDate() - 1);   // today not started yet: streak still alive
  while (active(dayKey(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
export const totalSeconds = () => Object.values(store.days).reduce((s, d) => s + (d.sec || 0), 0);
export const completedLessons = () => Object.values(store.lessons).filter((l) => l.completedAt).length;

/* ---------------- achievements ---------------- */
// Each check receives (store, ctx) where ctx provides counts that depend on other modules.
let ctxProvider = () => ({ learned: 0, mastered: 0 });
export function setAchievementContext(fn) { ctxProvider = fn; }

export const ACHIEVEMENTS = [
  { id: "first-step", icon: "🌱", name: "Bước đầu tiên", desc: "Hoàn thành bài học đầu tiên", test: () => completedLessons() >= 1 },
  { id: "five-lessons", icon: "📚", name: "Chăm chỉ", desc: "Hoàn thành 5 bài học", test: () => completedLessons() >= 5 },
  { id: "fifteen-lessons", icon: "🎓", name: "Học giả nhỏ", desc: "Hoàn thành 15 bài học", test: () => completedLessons() >= 15 },
  { id: "first-review", icon: "🔁", name: "Ôn bài", desc: "Ôn tập thẻ từ đầu tiên", test: (s) => Object.values(s.days).some((d) => d.reviews > 0) },
  { id: "words-20", icon: "🧠", name: "20 từ", desc: "Có 20 từ ở mức Quen trở lên", test: (s, c) => c.learned >= 20 },
  { id: "words-100", icon: "🏯", name: "100 từ", desc: "Có 100 từ ở mức Quen trở lên", test: (s, c) => c.learned >= 100 },
  { id: "mastered-10", icon: "💎", name: "Thành thạo", desc: "10 từ đạt mức Thành thạo", test: (s, c) => c.mastered >= 10 },
  { id: "streak-3", icon: "🔥", name: "3 ngày liên tiếp", desc: "Học 3 ngày liên tiếp", test: () => streak() >= 3 },
  { id: "streak-7", icon: "🏆", name: "Một tuần", desc: "Học 7 ngày liên tiếp", test: () => streak() >= 7 },
  { id: "perfect", icon: "⭐", name: "Hoàn hảo", desc: "Đạt 100% một trò chơi", test: (s) => Object.values(s.games).some((g) => g.bestPct >= 100) },
  { id: "speaker", icon: "🎤", name: "Dám nói", desc: "Luyện nói lần đầu", test: (s) => s.speaking.history.length > 0 },
  { id: "daily", icon: "📅", name: "Thử thách", desc: "Hoàn thành thử thách hằng ngày", test: (s) => Object.keys(s.daily).length > 0 },
  { id: "hour", icon: "⏳", name: "Một giờ học", desc: "Tổng thời gian học 60 phút", test: () => totalSeconds() >= 3600 },
];

export function checkAchievements() {
  const ctx = ctxProvider();
  for (const a of ACHIEVEMENTS) {
    if (!store.achievements[a.id] && a.test(store, ctx)) {
      store.achievements[a.id] = Date.now();
      save();
      toast(`${a.icon} Thành tích mới: ${a.name}!`, "gold");
    }
  }
}

/* ---------------- study timer ---------------- */
let lastInteract = Date.now();
export function startStudyTimer() {
  ["pointerdown", "keydown", "scroll", "touchstart"].forEach((ev) => window.addEventListener(ev, () => (lastInteract = Date.now()), { passive: true }));
  window.addEventListener("mj:audio", () => (lastInteract = Date.now()));
  setInterval(() => {
    // count time only while the tab is visible and the learner interacted in the last 90 s
    if (document.visibilityState === "visible" && Date.now() - lastInteract < 90000) {
      today().sec += 5;
      if (today().sec % 60 === 0) { save(); checkAchievements(); }
    }
  }, 5000);
  window.addEventListener("beforeunload", save);
}

/* ---------------- backup / reset ---------------- */
export async function resetProgress() {
  const ok = await confirmDialog("Toàn bộ tiến độ (bài học, thẻ ôn tập, chuỗi ngày, lịch sử luyện tập) sẽ bị xóa vĩnh viễn trên trình duyệt này. Không thể hoàn tác.", "Xóa tiến độ", true);
  if (!ok) return false;
  const keepSettings = store.settings;
  Object.keys(store).forEach((k) => delete store[k]);
  Object.assign(store, DEFAULT(), { settings: keepSettings });
  save();
  toast("Đã đặt lại tiến độ", "ok");
  return true;
}

export function exportProgress() {
  const blob = new Blob([JSON.stringify(store, null, 1)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `mandarin-journey-${dayKey()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export function importProgress(file) {
  return file.text().then((txt) => {
    const data = JSON.parse(txt);
    if (!data || data.version !== 1 || typeof data.srs !== "object") throw new Error("Tệp không hợp lệ");
    Object.keys(store).forEach((k) => delete store[k]);
    Object.assign(store, DEFAULT(), data);
    save();
  });
}

/* ---------------- charts ---------------- */
export function barChart(days) {
  // days: [{ key, label, min }] — single series (minutes studied per day)
  const W = 640, H = 200, padL = 30, padB = 26, padT = 18;
  const max = Math.max(10, ...days.map((d) => d.min));
  const nice = Math.ceil(max / 10) * 10;
  const bw = (W - padL) / days.length;
  const y = (v) => H - padB - (v / nice) * (H - padB - padT);
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Số phút học mỗi ngày trong ${days.length} ngày gần nhất">`;
  for (const g of [0, nice / 2, nice]) {
    s += `<line class="grid-line" x1="${padL}" x2="${W}" y1="${y(g)}" y2="${y(g)}"/><text x="${padL - 6}" y="${y(g) + 4}" text-anchor="end">${g}</text>`;
  }
  days.forEach((d, i) => {
    const x = padL + i * bw + bw * 0.22, w = bw * 0.56, top = y(d.min), h = Math.max(0, H - padB - top);
    if (h > 0) {
      const r = Math.min(4, w / 2, h);
      s += `<path class="bar ${d.today ? "today" : ""}" d="M${x},${H - padB} V${top + r} q0,-${r} ${r},-${r} h${w - 2 * r} q${r},0 ${r},${r} V${H - padB} Z"><title>${esc(d.label)}: ${d.min} phút</title></path>`;
    }
    // invisible larger hit target for hover tooltip
    s += `<rect x="${padL + i * bw}" y="${padT}" width="${bw}" height="${H - padB - padT}" fill="transparent"><title>${esc(d.label)}: ${d.min} phút</title></rect>`;
    if (days.length <= 14 && (i % (days.length > 7 ? 2 : 1) === 0 || d.today)) s += `<text x="${x + w / 2}" y="${H - 8}" text-anchor="middle">${esc(d.short)}</text>`;
    if (d.today && d.min > 0) s += `<text class="val" x="${x + w / 2}" y="${top - 5}" text-anchor="middle">${d.min}</text>`;
  });
  return s + "</svg>";
}

export function lastDays(n) {
  const out = [];
  const wd = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const k = dayKey(d);
    const rec = store.days[k] || {};
    out.push({ key: k, today: i === 0, min: Math.round((rec.sec || 0) / 60), reviews: rec.reviews || 0, xp: rec.xp || 0,
      label: `${wd[d.getDay()]} ${d.getDate()}/${d.getMonth() + 1}`, short: i === 0 ? "Hôm nay" : `${d.getDate()}/${d.getMonth() + 1}` });
  }
  return out;
}

export const STATE_META = [
  { id: "new", name: "Mới", color: "#dfe6e4" },
  { id: "learning", name: "Đang học", color: "#8fd3c5" },
  { id: "familiar", name: "Quen", color: "#2fae98" },
  { id: "mastered", name: "Thành thạo", color: "#0f6b5c" },
];

export function stateBar(counts) {
  const total = Object.values(counts).reduce((a, b) => a + b, 0) || 1;
  const bar = STATE_META.map((m) => counts[m.id] ? `<span style="width:${(counts[m.id] / total) * 100}%;background:${m.color};border-right:2px solid var(--surface)" title="${m.name}: ${counts[m.id]} từ"></span>` : "").join("");
  const legend = STATE_META.map((m) => `<span><i style="background:${m.color}"></i>${m.name}: <b>${counts[m.id] || 0}</b></span>`).join("");
  return `<div class="stackbar" role="img" aria-label="Phân bố trạng thái từ vựng">${bar}</div><div class="legend" style="margin-top:10px">${legend}</div>`;
}

/* ---------------- Progress page ---------------- */
export function renderProgress(el, { D, srsCounts, upcoming, levelInfo }) {
  const counts = srsCounts();
  const days14 = lastDays(14);
  const sec = totalSeconds();
  const listenPct = store.listening.total ? Math.round((store.listening.correct / store.listening.total) * 100) : null;
  const lv = levelInfo();
  const gameNames = { picture: "Ghép tranh", listen: "Nghe và chọn", pinyin: "Thử thách Pinyin", tone: "Nhận diện thanh", match: "Ghép chữ – nghĩa", builder: "Xếp câu", flash: "Thẻ ghi nhớ", daily: "Thử thách hằng ngày" };
  const games = Object.entries(store.games);
  const levelRows = D.levels.map((l) => {
    const done = l.lessons.filter((x) => lessonDone(x.id)).length;
    return `<div class="stack" style="gap:6px"><div class="row between small"><span><b>${l.icon} ${esc(l.title)}</b></span><span class="muted">${done}/${l.lessons.length}</span></div>
      <div class="progress"><span style="width:${(done / l.lessons.length) * 100}%;background:${l.color}"></span></div></div>`;
  }).join("");
  const up = upcoming();

  el.innerHTML = `
  <div class="view">
    <div class="page-head"><h1>📈 Tiến độ học tập</h1><p>Mọi số liệu được lưu trong trình duyệt của bạn (LocalStorage). Không có tài khoản, không gửi dữ liệu đi đâu.</p></div>
    <div class="grid c4 stats">
      <div class="card stat"><span class="ico" style="background:var(--red-soft)">🎯</span><span class="k">Cấp độ hiện tại</span><span class="v">${lv.current}</span></div>
      <div class="card stat"><span class="ico" style="background:var(--gold-soft)">🔥</span><span class="k">Chuỗi ngày học</span><span class="v">${streak()} <small>ngày</small></span></div>
      <div class="card stat"><span class="ico" style="background:var(--jade-soft)">⏱️</span><span class="k">Tổng thời gian</span><span class="v" style="font-size:1.3rem">${fmtMinutes(sec)}</span></div>
      <div class="card stat"><span class="ico" style="background:var(--ink-soft)">✨</span><span class="k">Điểm kinh nghiệm</span><span class="v">${store.xp} <small>XP</small></span></div>
    </div>

    <div class="grid c2 section">
      <div class="card"><div class="section-head"><h3>Thời gian học 14 ngày qua</h3><span class="small muted">phút / ngày</span></div>${barChart(days14)}</div>
      <div class="card"><div class="section-head"><h3>Từ vựng (${D.words.length} từ)</h3><a class="small" href="#/review">Ôn tập →</a></div>
        ${stateBar(counts)}
        <p class="small muted" style="margin-top:14px">Một từ chỉ lên <b>Quen</b> khi khoảng ôn ≥ 3 ngày và lên <b>Thành thạo</b> khi khoảng ôn ≥ 21 ngày — tức là bạn đã nhớ nó qua nhiều lần ôn cách xa nhau.</p>
        <div class="row small" style="margin-top:6px"><span class="pill red">Đến hạn hôm nay: ${up.today}</span><span class="pill">Ngày mai: ${up.tomorrow}</span><span class="pill">7 ngày tới: ${up.week}</span></div>
      </div>
    </div>

    <div class="grid c2 section">
      <div class="card stack"><h3>Bài học theo cấp độ</h3>${levelRows}<p class="small muted">Đã hoàn thành ${completedLessons()}/${D.lessons.length} bài (cần ≥ 70% ở bài kiểm tra cuối bài).</p></div>
      <div class="card stack">
        <h3>Luyện nghe & trò chơi</h3>
        <div class="row between"><span>🎧 Luyện nghe</span><b>${listenPct === null ? "Chưa luyện" : `${store.listening.correct}/${store.listening.total} đúng (${listenPct}%)`}</b></div>
        ${games.length ? games.map(([id, g]) => `<div class="row between small"><span>${esc(gameNames[id] || id)}</span><span class="muted">${g.plays} lượt · cao nhất ${g.best} điểm</span></div>`).join("") : `<p class="muted small">Chưa chơi trò chơi nào.</p>`}
      </div>
    </div>

    <div class="card section">
      <div class="section-head"><h3>🎤 Lịch sử luyện nói</h3><span class="small muted">So khớp văn bản nhận dạng — không phải chấm điểm phát âm</span></div>
      ${store.speaking.history.length ? store.speaking.history.slice(0, 10).map((h) => `<div class="history-item"><span class="zh">${esc(h.expected)}</span><span class="muted">${h.mode === "recognition" ? `khớp ${h.matched}/${h.total} chữ` : "tự luyện (ghi âm)"} · ${new Date(h.t).toLocaleDateString("vi-VN")}</span></div>`).join("") : `<p class="muted small">Chưa có lần luyện nói nào.</p>`}
    </div>

    <div class="section"><div class="section-head"><h2>🏅 Thành tích</h2><span class="small muted">${Object.keys(store.achievements).length}/${ACHIEVEMENTS.length}</span></div>
      <div class="grid auto-sm">${ACHIEVEMENTS.map((a) => `<div class="card achv ${store.achievements[a.id] ? "" : "locked"}"><div class="medal">${a.icon}</div><div class="name">${esc(a.name)}</div><div class="desc">${esc(a.desc)}</div></div>`).join("")}</div>
    </div>

    ${pwaCard()}

    <div class="card section stack">
      <h3>⚙️ Cài đặt & dữ liệu</h3>
      <div class="row"><label for="goalSel">Mục tiêu mỗi ngày:</label>
        <select id="goalSel" class="select">${[5, 10, 15, 20, 30].map((m) => `<option value="${m}" ${store.settings.dailyGoalMin == m ? "selected" : ""}>${m} phút</option>`).join("")}</select>
        <label for="newSel" style="margin-left:12px">Từ mới mỗi ngày (ôn tập):</label>
        <select id="newSel" class="select">${[5, 10, 15, 20, 30].map((m) => `<option value="${m}" ${store.settings.newPerDay == m ? "selected" : ""}>${m} từ</option>`).join("")}</select>
      </div>
      <div class="row">
        <button class="btn ghost" id="btnExport">⬇️ Sao lưu tiến độ (.json)</button>
        <label class="btn ghost" for="importFile">⬆️ Khôi phục từ tệp</label><input type="file" id="importFile" accept="application/json" class="sr-only">
        <button class="btn danger" id="btnReset">🗑️ Đặt lại toàn bộ tiến độ</button>
      </div>
      ${storageOk ? "" : `<div class="notice danger">⚠️ Trình duyệt đang chặn LocalStorage — tiến độ sẽ mất khi tải lại trang.</div>`}
    </div>
  </div>`;

  el.querySelector("#goalSel").onchange = (e) => { store.settings.dailyGoalMin = Number(e.target.value); save(); toast("Đã lưu mục tiêu", "ok"); };
  el.querySelector("#newSel").onchange = (e) => { store.settings.newPerDay = Number(e.target.value); save(); toast("Đã lưu cài đặt", "ok"); };
  el.querySelector("#btnExport").onclick = exportProgress;
  el.querySelector("#importFile").onchange = async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    try { await importProgress(f); toast("Đã khôi phục tiến độ", "ok"); renderProgress(el, { D, srsCounts, upcoming, levelInfo }); }
    catch (err) { toast(`Không khôi phục được: ${err.message}`, "err"); }
  };
  el.querySelector("#btnReset").onclick = async () => { if (await resetProgress()) renderProgress(el, { D, srsCounts, upcoming, levelInfo }); };
  bindPwaCard(el);
}

export { ring };
