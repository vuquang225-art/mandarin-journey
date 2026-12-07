// Reusable multiple-choice quiz engine + question generators.
import { D } from "./data.js";
import { esc, pic, shuffle, sample, sayBtn, toast } from "./ui.js";
import { playWord, playText, stopAudio } from "./audio.js";
import { recordAnswer } from "./progress.js";

/* ---------- tone helpers ---------- */
const TONES = { a: "āáǎà", e: "ēéěè", i: "īíǐì", o: "ōóǒò", u: "ūúǔù", ü: "ǖǘǚǜ" };
const MARKED = Object.entries(TONES).flatMap(([v, s]) => [...s].map((c, i) => [c, v, i + 1]));
const markInfo = (ch) => MARKED.find(([c]) => c === ch);

/** Produce a plausible wrong pinyin by changing the tone of one syllable. */
export function toneVariant(py, rnd = Math.random) {
  const chars = [...py];
  const marked = chars.map((c, i) => (markInfo(c) ? i : -1)).filter((i) => i >= 0);
  if (marked.length) {
    const idx = marked[Math.floor(rnd() * marked.length)];
    const [, v, t] = markInfo(chars[idx]);
    const others = [1, 2, 3, 4].filter((x) => x !== t);
    chars[idx] = TONES[v][others[Math.floor(rnd() * others.length)] - 1];
    return chars.join("");
  }
  // neutral-tone only: add a tone to the first vowel
  const vi = chars.findIndex((c) => TONES[c.toLowerCase()]);
  if (vi < 0) return py + "?";
  chars[vi] = TONES[chars[vi].toLowerCase()][Math.floor(rnd() * 4)];
  return chars.join("");
}

function distractors(word, n, key = "vi", pool = D.words) {
  const same = pool.filter((w) => w.id !== word.id && w.cat === word.cat && w[key] !== word[key]);
  const other = pool.filter((w) => w.id !== word.id && w.cat !== word.cat && w[key] !== word[key]);
  const out = [];
  const seen = new Set([word[key]]);
  for (const w of [...shuffle(same), ...shuffle(other)]) {
    if (out.length >= n) break;
    if (seen.has(w[key])) continue;
    seen.add(w[key]);
    out.push(w);
  }
  return out;
}

/* ---------- question generators ---------- */
export function qMeaning(w) {
  const opts = shuffle([w, ...distractors(w, 3, "vi")]);
  return { wordId: w.id, q: "Từ này nghĩa là gì?", prompt: `<span class="zhw"><span class="hz">${esc(w.zh)}</span><span class="py">${esc(w.py)}</span></span><div style="margin-top:8px">${sayBtn(w.id)}</div>`,
    options: opts.map((o) => ({ value: o.id, html: esc(o.vi) })), answer: w.id, after: () => playWord(w), explain: `${w.zh} (${w.py}) = ${w.vi}` };
}
export function qHanzi(w) {
  const opts = shuffle([w, ...distractors(w, 3, "zh")]);
  return { wordId: w.id, q: "Chọn chữ Hán đúng", prompt: `<div style="font-size:1.6rem;font-weight:700">${esc(w.vi)}</div>`,
    options: opts.map((o) => ({ value: o.id, html: `<span class="zh-opt hz force">${esc(o.zh)}</span>` })), answer: w.id, after: () => playWord(w), explain: `${w.vi} = ${w.zh} (${w.py})` };
}
export function qListen(w) {
  const opts = shuffle([w, ...distractors(w, 3, "zh")]);
  return { wordId: w.id, q: "Nghe và chọn từ đúng", prompt: `<button class="mic-btn" style="width:84px;height:84px;font-size:2rem" data-say="${w.id}" aria-label="Nghe lại">🔊</button><div class="small muted" style="margin-top:8px">Bấm để nghe lại</div>`,
    autoplay: () => playWord(w), options: opts.map((o) => ({ value: o.id, html: `<span><span class="zh-opt hz force">${esc(o.zh)}</span></span>` })), answer: w.id,
    explain: `${w.zh} (${w.py}) — ${w.vi}` };
}
export const PICTURE_CATS = ["family", "people", "food", "drink", "shop", "place", "thing", "verb", "adj"];
export const pictureable = (w) => w.img && PICTURE_CATS.includes(w.cat);
export function qPicture(w) {
  const pool = D.words.filter(pictureable);
  const opts = shuffle([w, ...distractors(w, 3, "img", pool)]);
  return { wordId: w.id, q: "Chọn hình đúng với từ", pics: true, prompt: `<span class="zhw"><span class="hz">${esc(w.zh)}</span><span class="py">${esc(w.py)}</span></span><div style="margin-top:8px">${sayBtn(w.id)}</div>`,
    options: opts.map((o) => ({ value: o.id, html: pic(o) })), answer: w.id, after: () => playWord(w), explain: `${w.zh} (${w.py}) = ${w.vi}` };
}
export function qPinyin(w) {
  const wrong = new Set();
  let guard = 0;
  while (wrong.size < 3 && guard++ < 40) { const v = toneVariant(w.py); if (v !== w.py) wrong.add(v); }
  for (const d of distractors(w, 6, "py")) { if (wrong.size >= 3) break; wrong.add(d.py); }
  const opts = shuffle([w.py, ...[...wrong].slice(0, 3)]);
  return { wordId: w.id, q: "Chọn Pinyin đúng (chú ý dấu thanh)", prompt: `<span class="kai hz force" style="font-size:3.4rem">${esc(w.zh)}</span><div class="muted">${esc(w.vi)}</div>`,
    options: opts.map((p) => ({ value: p, html: `<span style="font-size:1.2rem">${esc(p)}</span>` })), answer: w.py, after: () => playWord(w), explain: `${w.zh} đọc là ${w.py}` };
}
export function qCustom(item) {
  return { q: "Chọn đáp án đúng", prompt: `<div style="font-size:1.15rem;font-weight:650">${esc(item.q)}</div>`,
    options: shuffle(item.options).map((o) => ({ value: o, html: `<span class="zh">${esc(o)}</span>` })), answer: item.answer, explain: item.explain };
}

/* ---------- engine ---------- */
/**
 * runQuiz(el, questions, { title, subtitle, onFinish(score, total), backHref, backLabel, retry })
 */
export function runQuiz(el, questions, opts = {}) {
  let i = 0, score = 0, answered = false;
  const total = questions.length;

  function render() {
    const q = questions[i];
    answered = false;
    el.innerHTML = `<div class="game-shell view">
      <div class="game-top">
        ${opts.backHref ? `<a class="icon-btn" href="${opts.backHref}" aria-label="Thoát">✕</a>` : ""}
        <div class="progress red"><span style="width:${(i / total) * 100}%"></span></div>
        <span class="score">${score} / ${total}</span>
      </div>
      ${opts.title ? `<div class="small muted" style="margin-bottom:8px;text-align:center">${esc(opts.title)} · Câu ${i + 1}/${total}</div>` : ""}
      <div class="card prompt">
        <div class="q">${esc(q.q)}</div>
        ${q.prompt}
      </div>
      <div class="options ${q.pics ? "pics" : ""}" style="margin-top:16px">
        ${q.options.map((o, k) => `<button class="opt" data-v="${esc(o.value)}"><kbd class="small" style="opacity:.6">${k + 1}</kbd> ${o.html}</button>`).join("")}
      </div>
      <div id="fb"></div>
    </div>`;
    el.querySelectorAll(".opt").forEach((b) => (b.onclick = () => choose(b)));
    if (q.autoplay) setTimeout(() => q.autoplay(), 250);
  }

  function choose(btn) {
    if (answered) return;
    answered = true;
    const q = questions[i];
    const ok = btn.dataset.v === String(q.answer);
    if (ok) score++;
    recordAnswer(ok, q.wordId);
    el.querySelectorAll(".opt").forEach((b) => {
      b.disabled = true;
      if (b.dataset.v === String(q.answer)) b.classList.add("correct");
      else if (b === btn) b.classList.add("wrong");
      else b.classList.add("dim");
    });
    el.querySelector(".score").textContent = `${score} / ${total}`;
    el.querySelector("#fb").innerHTML = `<div class="feedback ${ok ? "ok" : "bad"}">
      ${ok ? "✅ Chính xác!" : "❌ Chưa đúng."} ${q.explain ? `<span style="font-weight:500">${esc(q.explain)}</span>` : ""}</div>
      <div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn primary" id="next">${i + 1 < total ? "Câu tiếp theo →" : "Xem kết quả"} <kbd style="background:transparent;color:inherit;border-color:rgba(255,255,255,.5)">Enter</kbd></button></div>`;
    el.querySelector("#next").onclick = next;
    el.querySelector("#next").focus();
    q.after?.();
  }

  function next() {
    stopAudio();
    i++;
    if (i < total) render();
    else finish();
  }

  function finish() {
    const pct = Math.round((score / total) * 100);
    const extra = opts.onFinish?.(score, total) || "";
    el.innerHTML = `<div class="game-shell view"><div class="card result-card">
      <div class="big">${pct >= 90 ? "🏆" : pct >= 70 ? "🎉" : pct >= 40 ? "💪" : "📚"}</div>
      <div class="score-big">${score}/${total}</div>
      <p class="muted">${pct}% — ${pct >= 90 ? "Xuất sắc!" : pct >= 70 ? "Làm tốt lắm!" : pct >= 40 ? "Khá rồi, luyện thêm chút nữa nhé." : "Đừng nản, hãy xem lại bài và thử lại."}</p>
      ${extra}
      <div class="row" style="justify-content:center;margin-top:16px">
        <button class="btn primary" id="again">🔄 Làm lại</button>
        ${opts.backHref ? `<a class="btn ghost" href="${opts.backHref}">${esc(opts.backLabel || "Quay lại")}</a>` : ""}
      </div></div></div>`;
    el.querySelector("#again").onclick = () => (opts.retry ? opts.retry() : runQuiz(el, questions.map((q) => ({ ...q, options: shuffle(q.options) })), opts));
  }

  const onKey = (e) => {
    if (!document.body.contains(el) || !el.querySelector(".opt, #next, #again")) { document.removeEventListener("keydown", onKey); return; }
    if (e.target.matches("input, textarea, select")) return;
    if (e.key === "Enter" && el.querySelector("#next")) { e.preventDefault(); next(); return; }
    const n = Number(e.key);
    if (n >= 1 && n <= 4 && !answered) { const b = el.querySelectorAll(".opt")[n - 1]; if (b) choose(b); }
  };
  if (window.__mjQuizKey) document.removeEventListener("keydown", window.__mjQuizKey);
  window.__mjQuizKey = onKey;
  document.addEventListener("keydown", onKey);
  render();
}

/** Build a mixed quiz from a word list. */
export function wordQuiz(words, n = 8, kinds = ["meaning", "listen", "hanzi", "pinyin", "picture"]) {
  const gen = { meaning: qMeaning, listen: qListen, hanzi: qHanzi, pinyin: qPinyin, picture: qPicture };
  return sample(words, Math.min(n, words.length)).map((w, k) => {
    const kind = kinds[k % kinds.length];
    return gen[kind === "picture" && !pictureable(w) ? "meaning" : kind](w);
  });
}
