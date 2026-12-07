// Chinese characters: pictographic origins, Hán-Việt readings, stroke-order animation and writing practice (Hanzi Writer).
import { D } from "./data.js";
import { esc, toast } from "./ui.js";
import { playSyllable } from "./audio.js";
import { parseSyllable } from "./audio.js";
import { addXP } from "./progress.js";

const GRID = `<svg class="grid" viewBox="0 0 100 100" aria-hidden="true"><g stroke="#e2dccf" stroke-width=".6" stroke-dasharray="2 2">
  <line x1="0" y1="0" x2="100" y2="100"/><line x1="100" y1="0" x2="0" y2="100"/><line x1="50" y1="0" x2="50" y2="100"/><line x1="0" y1="50" x2="100" y2="50"/></g>
  <rect x=".5" y=".5" width="99" height="99" fill="none" stroke="#d9d2c3" stroke-width="1" rx="6"/></svg>`;

export function renderChars(el, ch) {
  if (ch) return detail(el, ch);
  const C = D.characters;
  el.innerHTML = `<div class="view">
    <div class="page-head"><h1>✍️ Học chữ Hán</h1>
      <p>Chữ Hán không phải ký hiệu ngẫu nhiên: nhiều chữ bắt nguồn từ hình vẽ. Mỗi chữ có <b>âm Hán Việt</b> — lợi thế lớn của người Việt. Bấm vào chữ để xem thứ tự nét và luyện viết.</p></div>
    ${C.groups.map((g) => `<section class="section"><div class="section-head"><h2>${esc(g.name)}</h2><span class="small muted">${esc(g.desc)}</span></div>
      <div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(110px,1fr))">
      ${C.characters.filter((c) => c.group === g.id).map((c) => `<a class="card click char-tile" href="#/chars/${encodeURIComponent(c.char)}" style="text-decoration:none;color:inherit">
        <span class="c hz">${esc(c.char)}</span><span class="py small">${esc(c.py)}</span><span class="hv">${esc(c.hv)} · ${esc(c.vi)}</span></a>`).join("")}
      </div></section>`).join("")}
    <section class="section"><div class="section-head"><h2>Tất cả chữ trong từ vựng</h2><span class="small muted">Bấm để xem cách viết</span></div>
      <div class="chips">${[...new Set(D.words.flatMap((w) => [...w.zh].filter((c) => /\p{Script=Han}/u.test(c))))].map((c) => `<a class="chip zh" href="#/chars/${encodeURIComponent(c)}" style="text-decoration:none;font-size:1.1rem">${esc(c)}</a>`).join("")}</div>
    </section>
  </div>`;
}

function detail(el, ch) {
  const info = D.characters.characters.find((c) => c.char === ch);
  const words = D.words.filter((w) => w.zh.includes(ch));
  const py = info?.py || words.find((w) => w.zh === ch)?.py || "";
  const syl = py ? parseSyllable(py) : null;
  el.innerHTML = `<div class="view">
    <a href="#/chars" class="small">← Tất cả chữ Hán</a>
    <div class="char-detail section">
      <div class="stack" style="align-items:center">
        <div class="writer-box">${GRID}<div class="hw" id="hw"></div></div>
        <div class="row" style="justify-content:center">
          <button class="btn sm primary" id="anim">▶ Thứ tự nét</button>
          <button class="btn sm ghost" id="loop">🔁 Lặp lại</button>
          <button class="btn sm ink" id="quiz">✍️ Luyện viết</button>
        </div>
        <p class="small muted" id="wmsg" style="text-align:center;margin:0">Chế độ luyện viết: dùng chuột hoặc ngón tay vẽ từng nét theo đúng thứ tự.</p>
      </div>
      <div class="stack">
        <div class="row"><span class="kai hz" style="font-size:4rem;line-height:1">${esc(ch)}</span>
          <div><div class="py force" style="font-size:1.4rem;font-weight:700">${esc(py)}</div>
          ${info ? `<div>Hán Việt: <b style="text-transform:capitalize">${esc(info.hv)}</b> · ${esc(info.vi)}</div><div class="small muted">${info.strokes} nét · ${esc(D.characters.groups.find((g) => g.id === info.group).name)}</div>` : ""}</div>
          ${syl && syl.tone && D.syllableSet.has(syl.file) ? `<button class="icon-btn" data-syl="${syl.file}" aria-label="Nghe">🔊</button>` : ""}
        </div>
        ${info ? `<div class="card block"><h3>💡 Cách ghi nhớ</h3><p>${esc(info.story)}</p></div>` : ""}
        ${words.length ? `<div class="card flat"><h3>Từ có chữ ${esc(ch)}</h3><div class="related">${words.map((w) => `<button data-word="${w.id}"><span class="zh">${esc(w.zh)}</span> <span class="small muted">${esc(w.py)} · ${esc(w.vi)}</span></button>`).join("")}</div></div>` : ""}
      </div>
    </div></div>`;

  const msg = el.querySelector("#wmsg");
  if (!window.HanziWriter) { msg.textContent = "Không tải được thư viện vẽ nét chữ."; return; }
  const box = el.querySelector("#hw");
  const size = box.clientWidth || 260;
  const writer = window.HanziWriter.create(box, ch, {
    width: size, height: size, padding: 18, showOutline: true, strokeColor: "#2b3a67", radicalColor: "#e0533d", outlineColor: "#ddd6c8",
    drawingColor: "#e0533d", strokeAnimationSpeed: 1, delayBetweenStrokes: 220, highlightOnComplete: true,
    charDataLoader: (c, onLoad, onError) => fetch(`assets/strokes/${encodeURIComponent(c)}.json`).then((r) => { if (!r.ok) throw new Error(); return r.json(); }).then(onLoad).catch(onError),
    onLoadCharDataError: () => { msg.textContent = "Chưa có dữ liệu nét viết cho chữ này."; },
  });
  setTimeout(() => writer.animateCharacter(), 300);
  el.querySelector("#anim").onclick = () => { writer.cancelQuiz?.(); writer.showCharacter(); writer.animateCharacter(); };
  el.querySelector("#loop").onclick = () => { writer.cancelQuiz?.(); writer.loopCharacterAnimation(); };
  el.querySelector("#quiz").onclick = () => {
    writer.hideCharacter();
    msg.textContent = "Hãy vẽ nét đầu tiên…";
    writer.quiz({
      onCorrectStroke: (d) => { msg.textContent = `✅ Đúng nét ${d.strokeNum + 1}/${d.strokeNum + 1 + d.strokesRemaining}`; },
      onMistake: (d) => { msg.textContent = `❌ Chưa đúng — thử lại nét ${d.strokeNum + 1} (gợi ý sẽ hiện sau vài lần sai)`; },
      onComplete: (s) => { msg.textContent = `🎉 Hoàn thành! Số lần sai: ${s.totalMistakes}`; addXP(s.totalMistakes === 0 ? 5 : 2); toast("Viết xong chữ " + ch, "ok"); },
    });
  };
}
