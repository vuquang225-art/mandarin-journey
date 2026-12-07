// Learning games hub and the eight game modes.
import { D } from "./data.js";
import { esc, pic, sample, shuffle, seeded, shuffleWith, sayBtn, sayTextBtn, toast } from "./ui.js";
import { playWord, playText, playSyllable, stopAudio } from "./audio.js";
import { runQuiz, qPicture, qListen, qPinyin, qMeaning, qHanzi, pictureable, toneVariant } from "./quiz.js";
import { recordGame, recordAnswer, store, save, dayKey, addXP, checkAchievements } from "./progress.js";
import { addToDeck } from "./review.js";
import { placeTone } from "./pronunciation.js";

export const GAMES = [
  { id: "picture", icon: "🖼️", color: "var(--red-soft)", name: "Ghép tranh", desc: "Nhìn từ tiếng Trung, chọn hình minh họa đúng." },
  { id: "listen", icon: "🎧", color: "var(--ink-soft)", name: "Nghe và chọn", desc: "Nghe phát âm rồi chọn từ tương ứng." },
  { id: "pinyin", icon: "🔤", color: "var(--gold-soft)", name: "Thử thách Pinyin", desc: "Chọn Pinyin đúng — chú ý dấu thanh!" },
  { id: "tone", icon: "🎵", color: "var(--plum-soft)", name: "Nhận diện thanh điệu", desc: "Nghe bản ghi người thật và đoán thanh 1–4." },
  { id: "match", icon: "🧩", color: "var(--jade-soft)", name: "Ghép chữ – nghĩa", desc: "Nối chữ Hán với nghĩa tiếng Việt càng nhanh càng tốt." },
  { id: "builder", icon: "🧱", color: "var(--red-soft)", name: "Xếp câu", desc: "Sắp xếp các từ thành câu tiếng Trung đúng." },
  { id: "flash", icon: "🃏", color: "var(--ink-soft)", name: "Thẻ ghi nhớ", desc: "Lật thẻ để xem nghĩa, Pinyin và nghe phát âm." },
  { id: "daily", icon: "📅", color: "var(--gold-soft)", name: "Thử thách hằng ngày", desc: "10 câu hỏi tổng hợp, mỗi ngày một bộ mới." },
];

export function renderGames(el, id) {
  const g = GAMES.find((x) => x.id === id);
  if (g) return ({ picture, listen, pinyin, tone, match, builder, flash, daily })[g.id](el);
  el.innerHTML = `<div class="view">
    <div class="page-head"><h1>🎮 Trò chơi học tập</h1><p>Mỗi trò chơi đều chấm điểm, hiển thị đáp án đúng và lưu điểm cao nhất của bạn.</p></div>
    <div class="grid c4" style="grid-template-columns:repeat(auto-fill,minmax(220px,1fr))">
      ${GAMES.map((x) => {
        const s = store.games[x.id];
        const doneToday = x.id === "daily" && store.daily[dayKey()];
        return `<a class="card click game-tile" href="#/games/${x.id}" style="text-decoration:none;color:inherit">
          <div class="g-ico" style="background:${x.color}">${x.icon}</div><h3>${esc(x.name)}</h3><p>${esc(x.desc)}</p>
          <div class="row">${s ? `<span class="pill gold">🏆 ${s.best} điểm</span><span class="pill">${s.plays} lượt</span>` : `<span class="pill">Chưa chơi</span>`}${doneToday ? `<span class="pill jade">✅ Hôm nay</span>` : ""}</div></a>`;
      }).join("")}
    </div></div>`;
}

const finishMsg = (id, score, total) => {
  const prev = store.games[id]?.best || 0;
  recordGame(id, score * 10, total * 10);
  return score * 10 > prev ? `<div class="notice ok" style="justify-content:center">🏆 Kỷ lục mới: ${score * 10} điểm!</div>` : `<p class="small muted">Điểm: ${score * 10} · Kỷ lục: ${prev}</p>`;
};

function quizGame(el, id, makeQs) {
  const g = GAMES.find((x) => x.id === id);
  runQuiz(el, makeQs(), { title: g.name, backHref: "#/games", backLabel: "Trò chơi khác", retry: () => quizGame(el, id, makeQs), onFinish: (s, t) => finishMsg(id, s, t) });
}

const picture = (el) => quizGame(el, "picture", () => sample(D.words.filter(pictureable), 10).map(qPicture));
const listen = (el) => quizGame(el, "listen", () => sample(D.words, 10).map(qListen));
const pinyin = (el) => quizGame(el, "pinyin", () => sample(D.words, 10).map(qPinyin));

function toneQuestion(base, rnd = Math.random) {
  const avail = [1, 2, 3, 4].filter((t) => D.syllableSet.has(`${base}${t}`));
  const t = avail[Math.floor(rnd() * avail.length)];
  const file = `${base}${t}`;
  return {
    q: "Âm tiết bạn nghe được mang thanh mấy?",
    prompt: `<button class="mic-btn" style="width:84px;height:84px;font-size:2rem" data-syl="${file}" aria-label="Nghe lại">🔊</button>
      <div class="row" style="justify-content:center;margin-top:8px"><button class="btn sm ghost" data-syl="${file}" data-rate="0.6">🐢 Chậm</button><span class="src rec">🎙️ Người thật</span></div>`,
    autoplay: () => playSyllable(file),
    options: [1, 2, 3, 4].map((n) => ({ value: String(n), html: `<span><b>Thanh ${n}</b> <span class="tone${n}" style="font-size:1.2rem">${placeTone(base, n)}</span></span>` })),
    answer: String(t),
    explain: `Đó là “${placeTone(base, t)}” — thanh ${t}.`,
  };
}
const tone = (el) => quizGame(el, "tone", () => sample(D.pinyin.toneGamePool.filter((b) => [1, 2, 3, 4].some((t) => D.syllableSet.has(b + t))), 10).map((b) => toneQuestion(b)));

/* ---------------- Character matching ---------------- */
function match(el) {
  const ROUNDS = 2, PAIRS = 5;
  const pool = shuffle(D.words.filter((w) => w.zh.length <= 3));
  const used = new Set(); const rounds = [];
  for (const w of pool) {
    if (rounds.length >= ROUNDS * PAIRS) break;
    if (used.has(w.vi)) continue;
    used.add(w.vi); rounds.push(w);
  }
  let round = 0, mistakes = 0, found = 0, sel = null;
  const start = Date.now();
  const draw = () => {
    const words = rounds.slice(round * PAIRS, round * PAIRS + PAIRS);
    el.innerHTML = `<div class="game-shell view">
      <div class="game-top"><a class="icon-btn" href="#/games" aria-label="Thoát">✕</a>
        <div class="progress red"><span style="width:${(found / rounds.length) * 100}%"></span></div><span class="score">❌ ${mistakes}</span></div>
      <p class="muted" style="text-align:center">Vòng ${round + 1}/${ROUNDS} — chọn một chữ Hán rồi chọn nghĩa tương ứng.</p>
      <div class="match-grid">
        <div class="match-col">${shuffle(words).map((w) => `<button class="match-item zh-item" data-side="zh" data-id="${w.id}"><span class="hz force">${esc(w.zh)}</span></button>`).join("")}</div>
        <div class="match-col">${shuffle(words).map((w) => `<button class="match-item" data-side="vi" data-id="${w.id}">${esc(w.vi)}</button>`).join("")}</div>
      </div></div>`;
    el.querySelectorAll(".match-item").forEach((b) => (b.onclick = () => clickItem(b)));
  };
  function clickItem(b) {
    if (!sel || sel.dataset.side === b.dataset.side) {
      el.querySelectorAll(".match-item.sel").forEach((x) => x.classList.remove("sel"));
      sel = b; b.classList.add("sel");
      if (b.dataset.side === "zh") playWord(D.wordById[b.dataset.id]);
      return;
    }
    const ok = sel.dataset.id === b.dataset.id;
    recordAnswer(ok, sel.dataset.id);
    if (ok) {
      [sel, b].forEach((x) => { x.classList.remove("sel"); x.classList.add("done"); });
      found++;
      el.querySelector(".progress span").style.width = `${(found / rounds.length) * 100}%`;
      if (found % PAIRS === 0) setTimeout(() => { round++; round < ROUNDS ? draw() : finish(); }, 500);
    } else {
      mistakes++;
      el.querySelector(".score").textContent = `❌ ${mistakes}`;
      [sel, b].forEach((x) => { x.classList.add("wrong"); setTimeout(() => x.classList.remove("wrong", "sel"), 450); });
    }
    sel = null;
  }
  function finish() {
    const secs = Math.round((Date.now() - start) / 1000);
    const score = Math.max(0, rounds.length * 10 - mistakes * 3);
    const prev = store.games.match?.best || 0;
    recordGame("match", score, rounds.length * 10);
    el.innerHTML = `<div class="game-shell view"><div class="card result-card"><div class="big">🧩</div><div class="score-big">${score} điểm</div>
      <p class="muted">${rounds.length} cặp · ${mistakes} lần sai · ${secs} giây</p>${score > prev ? `<div class="notice ok" style="justify-content:center">🏆 Kỷ lục mới!</div>` : `<p class="small muted">Kỷ lục: ${prev}</p>`}
      <div class="row" style="justify-content:center;margin-top:14px"><button class="btn primary" id="again">🔄 Chơi lại</button><a class="btn ghost" href="#/games">Trò chơi khác</a></div></div></div>`;
    el.querySelector("#again").onclick = () => match(el);
  }
  draw();
}

/* ---------------- Sentence builder ---------------- */
function builder(el) {
  const items = sample(D.exercises.sentenceBuilder, 8);
  let i = 0, score = 0, picked = [], checked = false, bank = [];
  const draw = () => {
    const it = items[i];
    if (!picked.length && !checked) bank = shuffle(it.tokens.map((t, k) => ({ t, k })));
    el.innerHTML = `<div class="game-shell view">
      <div class="game-top"><a class="icon-btn" href="#/games" aria-label="Thoát">✕</a>
        <div class="progress red"><span style="width:${(i / items.length) * 100}%"></span></div><span class="score">${score} / ${items.length}</span></div>
      <div class="card prompt"><div class="q">Sắp xếp thành câu có nghĩa:</div><div style="font-size:1.25rem;font-weight:700">${esc(it.vi)}</div></div>
      <div class="builder-slots section" id="slots">${picked.length ? picked.map((p, n) => `<button class="token" data-slot="${n}">${esc(p.t)}</button>`).join("") : `<span class="muted small">Bấm vào các từ bên dưới theo đúng thứ tự</span>`}</div>
      <div class="token-bank">${bank.map((b) => `<button class="token ${picked.includes(b) ? "used" : ""}" data-k="${b.k}">${esc(b.t)}</button>`).join("")}</div>
      <div id="fb"></div>
      <div class="row" style="justify-content:center;margin-top:16px">
        ${checked ? `<button class="btn primary" id="next">${i + 1 < items.length ? "Câu tiếp →" : "Xem kết quả"}</button>` : `<button class="btn ghost" id="clear">Xóa</button><button class="btn primary" id="check" ${picked.length === it.tokens.length ? "" : "disabled"}>Kiểm tra</button>`}
      </div></div>`;
    bind();
  };
  function bind() {
    const it = items[i];
    el.querySelectorAll(".token-bank .token").forEach((b) => (b.onclick = () => {
      if (checked) return;
      const tok = bank.find((x) => x.k === Number(b.dataset.k));
      if (!picked.includes(tok)) { picked.push(tok); draw(); }
    }));
    el.querySelectorAll("[data-slot]").forEach((b) => (b.onclick = () => { if (checked) return; picked.splice(Number(b.dataset.slot), 1); draw(); }));
    el.querySelector("#clear")?.addEventListener("click", () => { picked = []; draw(); });
    el.querySelector("#check")?.addEventListener("click", () => {
      const ok = picked.map((p) => p.t).join("") === it.tokens.join("");
      if (ok) score++;
      recordAnswer(ok);
      checked = true;
      draw();
      el.querySelector("#fb").innerHTML = `<div class="feedback ${ok ? "ok" : "bad"}">${ok ? "✅ Chính xác!" : "❌ Chưa đúng. Câu đúng là:"}
        <div class="row" style="margin-top:8px">${sayTextBtn(it.zh, "sm")}<div class="sent"><div class="hz" style="font-size:1.2rem">${esc(it.zh)}</div><div class="py">${esc(it.py)}</div></div></div></div>`;
      playText(it.zh);
    });
    el.querySelector("#next")?.addEventListener("click", () => {
      stopAudio();
      i++; picked = []; checked = false;
      if (i < items.length) draw();
      else {
        el.innerHTML = `<div class="game-shell view"><div class="card result-card"><div class="big">🧱</div><div class="score-big">${score}/${items.length}</div>${finishMsg("builder", score, items.length)}
          <div class="row" style="justify-content:center;margin-top:14px"><button class="btn primary" id="again">🔄 Chơi lại</button><a class="btn ghost" href="#/games">Trò chơi khác</a></div></div></div>`;
        el.querySelector("#again").onclick = () => builder(el);
      }
    });
  }
  draw();
}

/* ---------------- Flashcards ---------------- */
function flash(el) {
  let cat = "all";
  const chooser = () => {
    el.innerHTML = `<div class="view game-shell">
      <div class="page-head"><h1>🃏 Thẻ ghi nhớ</h1><p>Chọn chủ đề. Mỗi bộ 12 thẻ: chạm để lật, rồi tự đánh giá “Đã nhớ” hoặc “Chưa nhớ”. Thẻ không tự động đánh dấu từ là đã thuộc.</p></div>
      <div class="chips"><button class="chip active" data-c="all">🎲 Ngẫu nhiên</button>${D.categories.map((c) => `<button class="chip" data-c="${c.id}">${c.icon} ${esc(c.name)}</button>`).join("")}</div>
      <div class="row section"><button class="btn primary lg" id="go">Bắt đầu</button><a class="btn ghost" href="#/games">← Trò chơi</a></div></div>`;
    el.querySelectorAll("[data-c]").forEach((b) => (b.onclick = () => { cat = b.dataset.c; el.querySelectorAll("[data-c]").forEach((x) => x.classList.toggle("active", x === b)); }));
    el.querySelector("#go").onclick = () => play(sample(D.words.filter((w) => cat === "all" || w.cat === cat), 12));
  };
  const play = (deck) => {
    let i = 0; const known = [], unknown = [];
    const show = () => {
      const w = deck[i];
      el.innerHTML = `<div class="game-shell view">
        <div class="game-top"><a class="icon-btn" href="#/games" aria-label="Thoát">✕</a><div class="progress red"><span style="width:${(i / deck.length) * 100}%"></span></div><span class="score">${i + 1}/${deck.length}</span></div>
        <div class="flash-wrap"><div class="flash" id="card" tabindex="0" role="button" aria-label="Lật thẻ">
          <div class="face front"><div style="width:120px">${pic(w)}</div><div class="hz">${esc(w.zh)}</div><div class="hint">Chạm để lật · phím Space</div></div>
          <div class="face back"><div class="py force" style="font-size:1.6rem;font-weight:700">${esc(w.py)}</div><div style="font-size:1.3rem;font-weight:700">${esc(w.vi)}</div>
            <div class="sent"><div class="hz" style="font-size:1.05rem">${esc(w.ex.zh)}</div><div class="vi small muted">${esc(w.ex.vi)}</div></div>
            <div class="row">${sayBtn(w.id)}${sayTextBtn(w.ex.zh)}</div></div>
        </div></div>
        <div class="row" style="justify-content:center;margin-top:20px">
          <button class="btn rate-forgot lg" id="no">😕 Chưa nhớ</button><button class="btn rate-good lg" id="yes">😄 Đã nhớ</button></div></div>`;
      const card = el.querySelector("#card");
      const flip = () => { card.classList.toggle("flipped"); if (card.classList.contains("flipped")) playWord(w); };
      card.onclick = (e) => { if (!e.target.closest("button")) flip(); };
      card.onkeydown = (e) => { if (e.code === "Space" || e.key === "Enter") { e.preventDefault(); flip(); } };
      card.focus();
      el.querySelector("#yes").onclick = () => { known.push(w); recordAnswer(true, w.id); nxt(); };
      el.querySelector("#no").onclick = () => { unknown.push(w); recordAnswer(false, w.id); nxt(); };
    };
    const nxt = () => { stopAudio(); i++; i < deck.length ? show() : done(); };
    const done = () => {
      const prev = store.games.flash?.best || 0;
      recordGame("flash", known.length * 10, deck.length * 10);
      el.innerHTML = `<div class="game-shell view"><div class="card result-card"><div class="big">🃏</div><div class="score-big">${known.length}/${deck.length}</div>
        <p class="muted">Đã nhớ ${known.length} thẻ · chưa nhớ ${unknown.length} thẻ${known.length * 10 > prev ? " · 🏆 kỷ lục mới" : ""}</p>
        ${unknown.length ? `<div class="related" style="justify-content:center;margin:10px 0">${unknown.map((w) => `<button data-word="${w.id}">${esc(w.zh)} <span class="small muted">${esc(w.vi)}</span></button>`).join("")}</div>
          <button class="btn ink" id="addU">➕ Đưa ${unknown.length} từ chưa nhớ vào lịch ôn tập</button>` : ""}
        <div class="row" style="justify-content:center;margin-top:14px">${unknown.length ? `<button class="btn primary" id="retryU">🔁 Học lại thẻ chưa nhớ</button>` : ""}<button class="btn ghost" id="again">Bộ thẻ khác</button></div></div></div>`;
      el.querySelector("#addU")?.addEventListener("click", (e) => { const n = addToDeck(unknown.map((w) => w.id)); toast(n ? `Đã thêm ${n} từ vào ôn tập` : "Các từ đã có trong ôn tập", "ok"); e.target.disabled = true; });
      el.querySelector("#retryU")?.addEventListener("click", () => play(shuffle(unknown)));
      el.querySelector("#again").onclick = chooser;
    };
    show();
  };
  chooser();
}

/* ---------------- Daily challenge ---------------- */
function daily(el) {
  const key = dayKey();
  const rnd = seeded(`mj-${key}`);
  const words = shuffleWith(D.words, rnd);
  const pics = shuffleWith(D.words.filter(pictureable), rnd);
  const bases = shuffleWith(D.pinyin.toneGamePool, rnd);
  // deterministic question set for the day (option order may vary)
  const qs = [qPicture(pics[0]), qListen(words[0]), qPinyin(words[1]), toneQuestion(bases[0], rnd), qMeaning(words[2]),
    qPicture(pics[1]), qHanzi(words[3]), qListen(words[4]), toneQuestion(bases[1], rnd), qPinyin(words[5])];
  const prev = store.daily[key];
  runQuiz(el, qs, {
    title: `Thử thách ngày ${key.split("-").reverse().join("/")}${prev ? ` · đã làm (tốt nhất ${prev.score}/${prev.max})` : ""}`,
    backHref: "#/games", backLabel: "Trò chơi khác", retry: () => daily(el),
    onFinish: (score, total) => {
      const first = !store.daily[key];
      store.daily[key] = { score: Math.max(score, prev?.score || 0), max: total };
      save();
      const msg = finishMsg("daily", score, total);
      if (first) { addXP(20); checkAchievements(); }
      return `${first ? `<div class="notice ok" style="justify-content:center">📅 Hoàn thành thử thách hôm nay! +20 XP thưởng</div>` : ""}${msg}<p class="small muted">Ngày mai sẽ có bộ câu hỏi mới.</p>`;
    },
  });
}
