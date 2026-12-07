// Conversation practice: dialogue list, line-by-line audio, play-all, translation toggle and role-play.
import { D } from "./data.js";
import { esc, toast } from "./ui.js";
import { playSequence, playText, stopAudio, speak } from "./audio.js";
import { addXP } from "./progress.js";

const AV_COLORS = { A: "#e0533d", B: "#2b6fd6", C: "#1f9e89" };

export function renderDialogues(el, id) {
  if (id && D.dialogueById[id]) return detail(el, D.dialogueById[id]);
  el.innerHTML = `<div class="view">
    <div class="page-head"><h1>💬 Luyện hội thoại</h1>
      <p>${D.dialogues.length} tình huống giao tiếp thực tế. Nghe cả đoạn, nghe từng câu, ẩn bản dịch để tự kiểm tra, hoặc nhập vai một nhân vật.</p></div>
    <div class="grid c3">${D.dialogues.map((d) => `<a class="card click" href="#/dialogues/${d.id}" style="text-decoration:none;color:inherit">
      <div style="font-size:2rem">${d.icon}</div><h3 style="margin:6px 0 4px">${esc(d.title)}</h3>
      <p class="small muted" style="margin:0 0 8px">${esc(d.scene)}</p>
      <div class="row"><span class="pill">${d.lines.length} câu</span><span class="pill ink">Cấp ${d.level}</span></div></a>`).join("")}</div>
  </div>`;
}

function detail(el, d) {
  const roles = Object.keys(d.speakers);
  let role = null; // learner plays this role (its lines are hidden until revealed)
  const gender = (s) => d.speakers[s].voice;
  const pitch = (s) => (s === roles[0] ? 1.0 : s === roles[1] ? 1.15 : 0.9);

  const draw = () => {
    el.innerHTML = `<div class="view">
      <a href="#/dialogues" class="small">← Tất cả hội thoại</a>
      <div class="lesson-hero" style="margin-top:12px"><div class="big-ico">${d.icon}</div>
        <div><h1 style="margin:0 0 4px">${esc(d.title)}</h1><p class="muted" style="margin:0">${esc(d.scene)}</p></div></div>
      <div class="card row between" style="position:sticky;top:calc(var(--topbar-h) + 8px);z-index:5">
        <div class="row">
          <button class="btn primary" id="playAll">▶ Nghe cả đoạn</button>
          <button class="btn ghost" id="stop">⏹ Dừng</button>
          <button class="toggle" id="trans" aria-pressed="${!document.body.classList.contains("hide-trans")}">Bản dịch</button>
        </div>
        <div class="row small"><span class="muted">Nhập vai:</span>
          <button class="chip ${role === null ? "active" : ""}" data-role="">Không</button>
          ${roles.map((r) => `<button class="chip ${role === r ? "active" : ""}" data-role="${r}">${esc(d.speakers[r].vi)}</button>`).join("")}</div>
      </div>
      ${role ? `<div class="notice" style="margin-top:12px">🎭 Bạn đóng vai <b>${esc(d.speakers[role].vi)}</b>. Khi đến lượt bạn, đoạn hội thoại tạm dừng — hãy nói câu của mình, rồi bấm “Hiện câu” để kiểm tra và nghe mẫu.</div>` : ""}
      <div class="stack section" id="lines" style="gap:4px">
        ${d.lines.map((l, i) => {
          const sp = d.speakers[l.s];
          const right = l.s !== roles[0];
          const hidden = role === l.s;
          return `<div class="line ${right ? "right" : ""}" data-i="${i}">
            <div class="avatar" style="background:${AV_COLORS[l.s] || "#888"}">${esc(sp.name.slice(0, 2))}</div>
            <div class="bubble ${hidden ? "roleplay-hidden" : ""}">
              <div class="who">${esc(sp.vi)}</div>
              <div class="hz">${esc(l.zh)}</div><div class="py">${esc(l.py)}</div><div class="vi">${esc(l.vi)}</div>
              <div class="row" style="margin-top:6px;${right ? "justify-content:flex-end" : ""}">
                <button class="icon-btn sm" data-line="${i}" aria-label="Nghe câu">🔊</button>
                <button class="icon-btn sm" data-line="${i}" data-slow="1" aria-label="Nghe chậm">🐢</button>
                ${hidden ? `<button class="btn sm ghost" data-reveal="${i}">👁 Hiện câu</button>` : ""}
              </div>
            </div></div>`;
        }).join("")}
      </div>
      <p class="small muted">🤖 Hội thoại được đọc bằng giọng máy của trình duyệt (zh-CN); hai nhân vật dùng cao độ giọng khác nhau. Không phải bản ghi người thật.</p>
      ${d.vocab?.length ? `<div class="card section"><h3>Từ vựng trong bài</h3><div class="related">${d.vocab.map((v) => D.wordById[v]).filter(Boolean).map((w) => `<button data-word="${w.id}"><span class="zh">${esc(w.zh)}</span> <span class="small muted">${esc(w.vi)}</span></button>`).join("")}</div></div>` : ""}
      <div class="section row"><a class="btn ink" href="#/speaking">🎤 Luyện nói các câu này</a><a class="btn ghost" href="#/listening">🎧 Luyện nghe</a></div>
    </div>`;
    bind();
  };

  const highlight = (i) => el.querySelectorAll(".line").forEach((n) => n.classList.toggle("current", Number(n.dataset.i) === i));

  async function playAll() {
    stopAudio();
    for (let i = 0; i < d.lines.length; i++) {
      const l = d.lines[i];
      highlight(i);
      el.querySelector(`.line[data-i="${i}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
      if (role === l.s) {
        // pause for the learner's turn
        const goOn = await new Promise((resolve) => {
          const b = el.querySelector(`[data-reveal="${i}"]`);
          if (!b) return resolve(true);
          b.textContent = "👉 Lượt bạn — nói rồi bấm để tiếp tục";
          b.classList.add("primary");
          b.onclick = () => { reveal(i); resolve(true); };
          el.querySelector("#stop").addEventListener("click", () => resolve(false), { once: true });
        });
        if (!goOn) break;
      }
      const ok = await speak(l.zh, { gender: gender(l.s), pitch: pitch(l.s) });
      if (!ok && !document.body.contains(el)) break;
      if (el.dataset.stopped === "1") break;
      await new Promise((r) => setTimeout(r, 400));
    }
    highlight(-1);
    if (el.dataset.stopped !== "1") addXP(3);
  }

  function reveal(i) {
    const n = el.querySelector(`.line[data-i="${i}"] .bubble`);
    n?.classList.remove("roleplay-hidden");
    el.querySelector(`[data-reveal="${i}"]`)?.remove();
  }

  function bind() {
    el.dataset.stopped = "0";
    el.querySelector("#playAll").onclick = () => { el.dataset.stopped = "0"; playAll(); };
    el.querySelector("#stop").onclick = () => { el.dataset.stopped = "1"; stopAudio(); highlight(-1); };
    el.querySelector("#trans").onclick = (e) => {
      const hide = document.body.classList.toggle("hide-trans");
      e.currentTarget.setAttribute("aria-pressed", String(!hide));
    };
    el.querySelectorAll("[data-role]").forEach((b) => (b.onclick = () => { stopAudio(); role = b.dataset.role || null; draw(); }));
    el.querySelector("#lines").addEventListener("click", (e) => {
      const b = e.target.closest("[data-line]");
      if (b) {
        const l = d.lines[Number(b.dataset.line)];
        stopAudio();
        highlight(Number(b.dataset.line));
        speak(l.zh, { gender: gender(l.s), pitch: pitch(l.s), rate: b.dataset.slow ? 0.6 : undefined }).then(() => highlight(-1));
        return;
      }
      const r = e.target.closest("[data-reveal]");
      if (r && !r.classList.contains("primary")) reveal(Number(r.dataset.reveal));
    });
  }
  draw();
}
