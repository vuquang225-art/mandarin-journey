// Spaced repetition (SM-2 style) for vocabulary + the Review page.
import { D } from "./data.js";
import { store, save, today, addXP, checkAchievements } from "./progress.js";
import { esc, pic, sayBtn, sayTextBtn, toast } from "./ui.js";
import { playWord, srcLabel } from "./audio.js";

const MIN = 60 * 1000, DAY = 24 * 60 * MIN;

/*  Card: { added, reps, interval (days), ease, due (ms), lapses, reviews, last }
    State:  new       — in the deck (or not) but never reviewed
            learning  — reviewed, current interval < 3 days
            familiar  — interval 3–20 days
            mastered  — interval ≥ 21 days                                     */
export function wordState(id) {
  const c = store.srs[id];
  if (!c || !c.reviews) return "new";
  if (c.interval >= 21) return "mastered";
  if (c.interval >= 3) return "familiar";
  return "learning";
}
export const STATE_NAME = { new: "Mới", learning: "Đang học", familiar: "Quen", mastered: "Thành thạo" };
export const stateBadge = (id) => { const s = wordState(id); return `<span class="state ${s}">${STATE_NAME[s]}</span>`; };

export const inDeck = (id) => !!store.srs[id];

export function addToDeck(ids) {
  let n = 0;
  for (const id of ids) {
    if (!store.srs[id] && D.wordById[id]) {
      store.srs[id] = { added: Date.now(), reps: 0, interval: 0, ease: 2.5, due: Date.now(), lapses: 0, reviews: 0, last: 0 };
      n++;
    }
  }
  save();
  return n;
}
export function removeFromDeck(id) { delete store.srs[id]; save(); }

/** Compute the next card for a rating 0=Forgot 1=Difficult 2=Remembered 3=Easy (pure function). */
export function nextCard(card, rating, now = Date.now()) {
  const c = { ...card };
  let ivl;
  if (rating === 0) {
    c.lapses++; c.reps = 0; c.ease = Math.max(1.3, c.ease - 0.2);
    c.interval = 0; c.due = now + 10 * MIN;                 // see it again in this session
  } else {
    if (rating === 1) { c.ease = Math.max(1.3, c.ease - 0.15); ivl = c.reps === 0 ? 1 : Math.max(1, c.interval * 1.2); }
    else if (rating === 2) { ivl = c.reps === 0 ? 1 : c.reps === 1 ? 3 : c.interval * c.ease; }
    else { c.ease += 0.15; ivl = c.reps === 0 ? 2 : c.reps === 1 ? 6 : c.interval * c.ease * 1.3; }
    c.reps++;
    c.interval = Math.round(ivl * 10) / 10;
    c.due = now + c.interval * DAY;
  }
  c.reviews++; c.last = now;
  return c;
}

export function previewLabel(card, rating) {
  const n = nextCard(card, rating);
  if (n.interval === 0) return "10 phút";
  if (n.interval < 1) return `${Math.round(n.interval * 24)} giờ`;
  if (n.interval < 30) return `${Math.round(n.interval)} ngày`;
  return `${Math.round(n.interval / 30)} tháng`;
}

export function rate(id, rating) {
  const card = store.srs[id];
  if (!card) return;
  store.srs[id] = nextCard(card, rating);
  today().reviews++;
  save();
  addXP(rating === 0 ? 1 : 3);
}

/** Cards due now, plus up to newPerDay never-reviewed cards. */
export function dueQueue(now = Date.now()) {
  const ids = Object.keys(store.srs).filter((id) => D.wordById[id]);
  const due = ids.filter((id) => store.srs[id].reviews > 0 && store.srs[id].due <= now).sort((a, b) => store.srs[a].due - store.srs[b].due);
  const introducedToday = ids.filter((id) => { const c = store.srs[id]; return c.reviews > 0 && c.firstReview && new Date(c.firstReview).toDateString() === new Date().toDateString(); }).length;
  const freshLimit = Math.max(0, (store.settings.newPerDay || 10) - introducedToday);
  const fresh = ids.filter((id) => store.srs[id].reviews === 0).sort((a, b) => store.srs[a].added - store.srs[b].added).slice(0, freshLimit);
  return [...due, ...fresh];
}

export function srsCounts() {
  const counts = { new: 0, learning: 0, familiar: 0, mastered: 0 };
  for (const w of D.words) counts[wordState(w.id)]++;
  return counts;
}

export function upcoming() {
  const now = Date.now();
  const endToday = new Date(); endToday.setHours(23, 59, 59, 999);
  const endTomorrow = endToday.getTime() + DAY;
  let t = 0, tm = 0, wk = 0;
  for (const c of Object.values(store.srs)) {
    if (c.reviews === 0) continue;
    if (c.due <= endToday.getTime()) t++;
    else if (c.due <= endTomorrow) tm++;
    if (c.due <= now + 7 * DAY) wk++;
  }
  return { today: t + dueQueue().filter((id) => store.srs[id].reviews === 0).length, tomorrow: tm, week: wk };
}

/* ---------------- Review page ---------------- */
let activeKeyHandler = null;
export function renderReview(el) {
  let queue = dueQueue();
  let done = 0, revealed = false;
  const deckSize = Object.keys(store.srs).length;

  const header = () => `<div class="page-head"><h1>🔁 Ôn tập ngắt quãng</h1>
    <p>Tự đánh giá mức độ nhớ: <b>Quên</b>, <b>Khó</b>, <b>Nhớ</b>, <b>Dễ</b>. Từ nhớ tốt sẽ được hẹn ôn xa hơn. Thẻ trong bộ ôn: <b>${deckSize}</b>.</p></div>`;

  function finish() {
    const counts = srsCounts();
    el.innerHTML = `<div class="view">${header()}
      <div class="card result-card"><div class="big">${done ? "🎉" : "☕"}</div>
      <h2>${done ? `Xong! Bạn đã ôn ${done} lượt thẻ.` : deckSize ? "Không có thẻ nào đến hạn lúc này." : "Bộ ôn tập đang trống."}</h2>
      <p class="muted">${deckSize ? "Hãy quay lại khi có thẻ đến hạn, hoặc học thêm từ mới." : "Thêm từ vào bộ ôn bằng cách hoàn thành bài học hoặc bấm “Thêm vào ôn tập” ở mục Từ vựng."}</p>
      <div class="row" style="justify-content:center;margin:14px 0">${Object.entries(counts).map(([k, v]) => `<span class="state ${k}">${STATE_NAME[k]}: ${v}</span>`).join("")}</div>
      <div class="row" style="justify-content:center"><a class="btn primary" href="#/vocab">📖 Học từ mới</a><a class="btn ghost" href="#/lessons">Bài học</a>
      ${deckSize ? "" : `<button class="btn ink" id="addStarter">➕ Thêm 10 từ chào hỏi để bắt đầu</button>`}</div></div></div>`;
    el.querySelector("#addStarter")?.addEventListener("click", () => {
      addToDeck(D.words.filter((w) => w.cat === "greet").slice(0, 10).map((w) => w.id));
      toast("Đã thêm 10 từ vào bộ ôn tập", "ok");
      renderReview(el);
    });
    checkAchievements();
  }

  function show() {
    if (!queue.length) return finish();
    const id = queue[0], w = D.wordById[id], card = store.srs[id];
    revealed = false;
    el.innerHTML = `<div class="view">${header()}
      <div class="game-top"><span class="small muted">Còn lại: <b>${queue.length}</b></span><div class="progress"><span style="width:${(done / (done + queue.length)) * 100}%"></span></div><span class="score">✓ ${done}</span></div>
      <div class="card review-card">
        <div class="hz-big hz">${esc(w.zh)}</div>
        <div id="answer" class="hidden stack" style="align-items:center;margin-top:10px">
          <div class="py force" style="font-size:1.3rem;font-weight:600">${esc(w.py)}</div>
          <div style="width:110px">${pic(w)}</div>
          <div style="font-size:1.15rem;font-weight:700">${esc(w.vi)}</div>
          <div class="row" style="justify-content:center">${sayBtn(w.id)} ${srcLabel(w)}</div>
          <div class="sent" style="margin-top:8px"><div class="hz" style="font-size:1.1rem">${esc(w.ex.zh)} ${sayTextBtn(w.ex.zh, "sm")}</div><div class="py">${esc(w.ex.py)}</div><div class="vi muted">${esc(w.ex.vi)}</div></div>
        </div>
        <div id="qbtns" style="margin-top:22px" class="row" style="justify-content:center">
          <button class="btn ghost" id="hear">🔊 Nghe gợi ý</button>
          <button class="btn primary lg" id="reveal">Hiện đáp án <kbd>Space</kbd></button>
        </div>
        <div id="rates" class="rate-btns hidden">
          <button class="btn rate-forgot" data-r="0">Quên<small>${previewLabel(card, 0)}</small></button>
          <button class="btn rate-hard" data-r="1">Khó<small>${previewLabel(card, 1)}</small></button>
          <button class="btn rate-good" data-r="2">Nhớ<small>${previewLabel(card, 2)}</small></button>
          <button class="btn rate-easy" data-r="3">Dễ<small>${previewLabel(card, 3)}</small></button>
        </div>
        <p class="small muted" style="margin-top:14px">Phím tắt: <kbd>Space</kbd> hiện đáp án · <kbd>1</kbd>–<kbd>4</kbd> đánh giá</p>
      </div></div>`;
    el.querySelector("#qbtns").style.justifyContent = "center";
    el.querySelector("#reveal").onclick = reveal;
    el.querySelector("#hear").onclick = () => playWord(w);
    el.querySelectorAll("[data-r]").forEach((b) => (b.onclick = () => answer(Number(b.dataset.r))));
  }
  function reveal() {
    if (revealed) return;
    revealed = true;
    el.querySelector("#answer").classList.remove("hidden");
    el.querySelector("#qbtns").classList.add("hidden");
    el.querySelector("#rates").classList.remove("hidden");
    playWord(D.wordById[queue[0]]);
  }
  function answer(r) {
    if (!revealed) return;
    const id = queue.shift();
    const c = store.srs[id];
    if (!c.firstReview) c.firstReview = Date.now();
    rate(id, r);
    done++;
    if (r === 0) queue.push(id); // re-show forgotten cards at the end of this session
    show();
  }
  const onKey = (e) => {
    if (!document.body.contains(el) || location.hash !== "#/review") { document.removeEventListener("keydown", onKey); return; }
    if (e.target.matches("input, textarea, select")) return;
    if (e.code === "Space") { e.preventDefault(); reveal(); }
    if (["1", "2", "3", "4"].includes(e.key)) answer(Number(e.key) - 1);
  };
  if (activeKeyHandler) document.removeEventListener("keydown", activeKeyHandler);
  activeKeyHandler = onKey;
  document.addEventListener("keydown", onKey);
  show();
}
