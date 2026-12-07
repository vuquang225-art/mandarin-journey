// Listening practice: words and sentences, results saved to progress.
import { D, allSentences } from "./data.js";
import { esc, sample, shuffle } from "./ui.js";
import { playWord, playText } from "./audio.js";
import { runQuiz, qListen } from "./quiz.js";
import { recordListening, store } from "./progress.js";
import { srcLabel } from "./audio.js";

const MODES = [
  { id: "word-hanzi", icon: "🔤", name: "Nghe từ → chọn chữ Hán", desc: "Nghe một từ và chọn chữ Hán tương ứng.", audio: "🎙️ Phần lớn là bản ghi người thật" },
  { id: "word-meaning", icon: "🇻🇳", name: "Nghe từ → chọn nghĩa", desc: "Nghe và chọn nghĩa tiếng Việt, không nhìn chữ.", audio: "🎙️ Phần lớn là bản ghi người thật" },
  { id: "sent-meaning", icon: "🗣️", name: "Nghe câu → chọn nghĩa", desc: "Nghe cả câu và chọn bản dịch đúng.", audio: "🤖 Giọng máy" },
  { id: "sent-hanzi", icon: "📝", name: "Nghe câu → chọn câu đúng", desc: "Phân biệt các câu gần giống nhau.", audio: "🤖 Giọng máy" },
];

export function renderListening(el, mode) {
  const L = store.listening;
  el.innerHTML = `<div class="view">
    <div class="page-head"><h1>🎧 Luyện nghe</h1>
      <p>Mỗi lượt 10 câu. Âm thanh tự phát khi hiện câu hỏi — bấm 🔊 để nghe lại. Đổi tốc độ 0.6x–1.2x ở thanh trên cùng.</p></div>
    <div class="grid c2">${MODES.map((m) => `<button class="card click game-tile" data-mode="${m.id}" style="text-align:left;border:0">
      <div class="g-ico" style="background:var(--ink-soft)">${m.icon}</div><h3>${esc(m.name)}</h3><p>${esc(m.desc)}</p><span class="small muted">${m.audio}</span></button>`).join("")}</div>
    <div class="card section"><h3>Kết quả gần đây</h3>
      ${L.sessions.length ? L.sessions.slice(0, 8).map((s) => `<div class="history-item"><span>${esc(MODES.find((m) => m.id === s.mode)?.name || s.mode)}</span><span class="muted">${s.correct}/${s.total} · ${new Date(s.t).toLocaleString("vi-VN")}</span></div>`).join("") : `<p class="muted small">Chưa có kết quả. Hãy chọn một chế độ ở trên.</p>`}
      ${L.total ? `<p style="margin-top:10px"><b>Tổng:</b> ${L.correct}/${L.total} câu đúng (${Math.round((L.correct / L.total) * 100)}%)</p>` : ""}
    </div>
    <div class="section row"><a class="btn ghost" href="#/dialogues">💬 Nghe hội thoại</a><a class="btn ghost" href="#/games/listen">🎮 Trò chơi “Nghe và chọn”</a></div>
  </div>`;
  el.querySelectorAll("[data-mode]").forEach((b) => (b.onclick = () => start(el, b.dataset.mode)));
}

function start(el, mode) {
  let qs;
  if (mode === "word-hanzi") qs = sample(D.words, 10).map(qListen);
  else if (mode === "word-meaning") {
    qs = sample(D.words, 10).map((w) => {
      const opts = shuffle([w, ...sample(D.words.filter((x) => x.vi !== w.vi && x.id !== w.id), 3)]);
      return { wordId: w.id, q: "Nghe và chọn nghĩa đúng", prompt: `<button class="mic-btn" style="width:84px;height:84px;font-size:2rem" data-say="${w.id}" aria-label="Nghe lại">🔊</button><div style="margin-top:8px">${srcLabel(w)}</div>`,
        autoplay: () => playWord(w), options: opts.map((o) => ({ value: o.id, html: esc(o.vi) })), answer: w.id, explain: `${w.zh} (${w.py}) = ${w.vi}` };
    });
  } else {
    const all = allSentences().filter((s) => s.zh.length <= 16);
    qs = sample(all, 10).map((s) => {
      const others = sample(all.filter((x) => x.zh !== s.zh && x.vi !== s.vi), 3);
      const byHanzi = mode === "sent-hanzi";
      const opts = shuffle([s, ...others]);
      return { q: byHanzi ? "Nghe và chọn câu bạn nghe được" : "Nghe và chọn nghĩa của câu",
        prompt: `<button class="mic-btn" style="width:84px;height:84px;font-size:2rem" data-say-text="${esc(s.zh)}" aria-label="Nghe lại">🔊</button>
          <div class="row" style="justify-content:center;margin-top:8px"><button class="btn sm ghost" data-say-text="${esc(s.zh)}" data-rate="0.6">🐢 Nghe chậm</button><span class="src tts">🤖 Giọng máy</span></div>`,
        autoplay: () => playText(s.zh), options: opts.map((o) => ({ value: o.zh, html: byHanzi ? `<span class="zh-opt hz force" style="font-size:1.15rem">${esc(o.zh)}</span>` : esc(o.vi) })),
        answer: s.zh, explain: `${s.zh} — ${s.py} — ${s.vi}` };
    });
  }
  runQuiz(el, qs, {
    title: MODES.find((m) => m.id === mode).name, backHref: "#/listening", backLabel: "Chọn chế độ khác",
    retry: () => start(el, mode),
    onFinish: (score, total) => { recordListening(score, total, mode); return ""; },
  });
}
