// Structured lessons: list by level, lesson detail, end-of-lesson quiz.
import { D } from "./data.js";
import { store, lessonDone, recordLesson } from "./progress.js";
import { esc, pic, sayBtn, sayTextBtn, slowTextBtn, toast, sample, shuffle } from "./ui.js";
import { addToDeck, stateBadge } from "./review.js";
import { runQuiz, qCustom, wordQuiz } from "./quiz.js";
import { srcLabel } from "./audio.js";

export function renderLessons(el) {
  const total = D.lessons.length, done = D.lessons.filter((l) => lessonDone(l.id)).length;
  el.innerHTML = `<div class="view">
    <div class="page-head"><h1>📘 Lộ trình bài học</h1>
      <p>${D.levels.length} cấp độ · ${total} bài học từ con số 0. Mỗi bài có giải thích bằng tiếng Việt, từ vựng có hình và âm thanh, câu mẫu và bài kiểm tra cuối bài (đạt ≥ 70% để hoàn thành).</p>
      <div class="progress" style="max-width:420px;margin-top:12px"><span style="width:${(done / total) * 100}%"></span></div>
      <p class="small" style="margin-top:6px">Đã hoàn thành <b>${done}/${total}</b> bài</p></div>
    ${D.levels.map((lv) => `<section class="level">
      <div class="level-head"><div class="level-icon" style="background:${lv.color}">${lv.icon}</div>
        <div><h2>${esc(lv.title)}</h2><p>${esc(lv.desc)}</p></div></div>
      <div class="grid c2">
        ${lv.lessons.map((ls) => {
          const st = store.lessons[ls.id];
          const ok = lessonDone(ls.id);
          return `<a class="card click lesson-card ${ok ? "done" : ""}" href="#/lesson/${ls.id}" style="text-decoration:none;color:inherit">
            <div class="l-ico">${ok ? "✅" : ls.icon}</div>
            <div><h3>${esc(ls.title)}</h3><p>${esc(ls.summary)}</p>
            <div class="meta">${ls.vocab?.length ? `<span class="pill">${ls.vocab.length} từ</span>` : ""}${ls.dialogue ? `<span class="pill ink">Hội thoại</span>` : ""}${ls.grammar?.length ? `<span class="pill plum">Ngữ pháp</span>` : ""}
            ${st ? `<span class="pill ${ok ? "jade" : "gold"}">Điểm cao nhất ${st.best}%</span>` : ""}</div></div></a>`;
        }).join("")}
      </div></section>`).join("")}
  </div>`;
}

function grammarCard(g) {
  return `<div class="card flat grammar-card">
    <h3>${esc(g.title)}</h3><div class="pattern">${esc(g.pattern)}</div>
    <p class="muted">${esc(g.explain)}</p>
    ${g.examples.map((e) => `<div class="sentence-row">${sayTextBtn(e.zh, "sm")}<div class="sent"><div class="hz" style="font-size:1.15rem">${esc(e.zh)}</div><div class="py">${esc(e.py)}</div><div class="vi">${esc(e.vi)}</div></div></div>`).join("")}
    ${g.mistakes.map((m) => `<div class="mistake"><span>❌</span><span class="w">${esc(m.wrong)}</span><span>✅</span><span class="r">${esc(m.right)}</span><span></span><span class="small muted">${esc(m.why)}</span></div>`).join("")}
  </div>`;
}

export { grammarCard };

export function renderLesson(el, id, mode) {
  const ls = D.lessonById[id];
  if (!ls) { el.innerHTML = `<div class="empty"><div class="big">🔎</div><h2>Không tìm thấy bài học</h2><a class="btn primary" href="#/lessons">Danh sách bài học</a></div>`; return; }
  if (mode === "quiz") return lessonQuiz(el, ls);
  const lv = D.levels.find((l) => l.id === ls.level);
  const prev = D.lessons[ls.index - 1], next = D.lessons[ls.index + 1];
  const words = (ls.vocab || []).map((v) => D.wordById[v]).filter(Boolean);
  const dlg = ls.dialogue ? D.dialogueById[ls.dialogue] : null;
  const st = store.lessons[ls.id];

  el.innerHTML = `<div class="view">
    <a href="#/lessons" class="small">← Tất cả bài học</a>
    <div class="lesson-hero" style="margin-top:12px">
      <div class="big-ico">${ls.icon}</div>
      <div><span class="pill" style="background:${lv.color};color:#fff">${esc(lv.title)}</span>
        <h1 style="margin:6px 0 4px">${esc(ls.title)}</h1><p class="muted" style="margin:0">${esc(ls.summary)}</p></div>
    </div>

    <div class="card"><h3>🎯 Mục tiêu bài học</h3><ul class="goals">${ls.goals.map((g) => `<li>${esc(g)}</li>`).join("")}</ul>
      ${st ? `<p class="small" style="margin:12px 0 0">${lessonDone(ls.id) ? "✅ Đã hoàn thành" : "⏳ Chưa đạt"} · điểm cao nhất <b>${st.best}%</b> · ${st.attempts} lần làm</p>` : ""}</div>

    <div class="section stack">${ls.blocks.map((b) => `<div class="card block"><h3>${esc(b.h)}</h3><p>${b.p}</p></div>`).join("")}</div>

    ${words.length ? `<div class="section"><div class="section-head"><h2>🖼️ Từ vựng (${words.length})</h2>
      <button class="btn sm ghost" id="addAll">➕ Thêm tất cả vào ôn tập</button></div>
      <div class="grid auto-sm">${words.map((w) => `<div class="card vcard click" data-word="${w.id}">
        ${pic(w)}<span class="zhw"><span class="hz">${esc(w.zh)}</span><span class="py">${esc(w.py)}</span></span>
        <div class="vi">${esc(w.vi)}</div><div class="foot">${sayBtn(w.id, "sm")}${stateBadge(w.id)}</div></div>`).join("")}</div></div>` : ""}

    ${ls.sentences?.length ? `<div class="section card"><h2>🗣️ Câu mẫu</h2>${ls.sentences.map((s) => `<div class="sentence-row">
      <div class="row" style="gap:6px;flex-wrap:nowrap">${sayTextBtn(s.zh)}${slowTextBtn(s.zh)}</div>
      <div class="sent"><div class="hz">${esc(s.zh)}</div><div class="py">${esc(s.py)}</div><div class="vi">${esc(s.vi)}</div></div></div>`).join("")}
      <p class="small muted" style="margin:10px 0 0">🤖 Câu mẫu được đọc bằng giọng máy của trình duyệt.</p></div>` : ""}

    ${ls.grammar?.length ? `<div class="section"><h2>🧩 Ngữ pháp</h2><div class="stack">${ls.grammar.map((g) => grammarCard(D.grammar[g])).join("")}</div></div>` : ""}

    ${dlg ? `<div class="section card row between"><div><h3 style="margin:0">💬 Hội thoại: ${esc(dlg.title)}</h3><p class="muted small" style="margin:0">${esc(dlg.scene)}</p></div>
      <a class="btn ink" href="#/dialogues/${dlg.id}">Mở hội thoại →</a></div>` : ""}

    ${ls.links?.length ? `<div class="section row">${ls.links.map((l) => `<a class="btn ghost" href="${l.route}">${esc(l.label)} →</a>`).join("")}</div>` : ""}

    <div class="section card" style="text-align:center;background:var(--red-soft)">
      <h2>📝 Kiểm tra cuối bài</h2><p class="muted">Đạt từ 70% để hoàn thành bài và đưa từ vựng của bài vào lịch ôn tập.</p>
      <a class="btn primary lg" href="#/lesson/${ls.id}/quiz">Bắt đầu kiểm tra</a>
    </div>

    <div class="lesson-nav">
      ${prev ? `<a class="btn ghost" href="#/lesson/${prev.id}">← ${esc(prev.title)}</a>` : "<span></span>"}
      ${next ? `<a class="btn ghost" href="#/lesson/${next.id}">${esc(next.title)} →</a>` : `<a class="btn ghost" href="#/lessons">Danh sách bài học</a>`}
    </div>
  </div>`;

  el.querySelector("#addAll")?.addEventListener("click", () => {
    const n = addToDeck(words.map((w) => w.id));
    toast(n ? `Đã thêm ${n} từ vào bộ ôn tập` : "Các từ này đã có trong bộ ôn tập", "ok");
    renderLesson(el, id);
  });
}

function lessonQuiz(el, ls) {
  const custom = D.exercises.lessonQuiz.filter((q) => q.lesson === ls.id).map(qCustom);
  const words = (ls.vocab || []).map((v) => D.wordById[v]).filter(Boolean);
  const nWords = Math.max(0, 8 - Math.min(custom.length, 4));
  const questions = shuffle([...sample(custom, 4), ...wordQuiz(words, Math.min(nWords, words.length))]);
  if (!questions.length) { el.innerHTML = `<div class="empty">Bài này chưa có câu hỏi.</div>`; return; }
  const next = D.lessons[ls.index + 1];
  runQuiz(el, questions, {
    title: ls.title, backHref: `#/lesson/${ls.id}`, backLabel: "Về bài học",
    retry: () => lessonQuiz(el, ls),
    onFinish: (score, total) => {
      const pct = Math.round((score / total) * 100);
      const passedNow = recordLesson(ls.id, pct);
      let added = 0;
      if (pct >= 70) added = addToDeck(words.map((w) => w.id));
      return `${pct >= 70 ? `<div class="notice ok" style="justify-content:center">✅ ${passedNow ? "Bạn đã hoàn thành bài học!" : "Bài học đã hoàn thành."} ${added ? `Đã thêm ${added} từ vào lịch ôn tập.` : ""}</div>` : `<div class="notice warn" style="justify-content:center">Cần đạt 70% để hoàn thành bài. Hãy xem lại bài và thử lại nhé!</div>`}
        ${pct >= 70 && next ? `<div style="margin-top:12px"><a class="btn jade" href="#/lesson/${next.id}">Bài tiếp theo: ${esc(next.title)} →</a></div>` : ""}`;
    },
  });
}

export { srcLabel };
