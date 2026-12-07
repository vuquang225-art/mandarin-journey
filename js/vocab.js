// Visual vocabulary: search, category & status filters, word detail modal.
import { D } from "./data.js";
import { esc, pic, sayBtn, sayTextBtn, slowTextBtn, modal, toast, plainPinyin } from "./ui.js";
import { addToDeck, inDeck, removeFromDeck, stateBadge, wordState, STATE_NAME } from "./review.js";
import { srcLabel, playWord } from "./audio.js";

const ui = { q: "", cat: "all", state: "all" };

function matches(w, q) {
  if (!q) return true;
  const s = q.trim().toLowerCase();
  const plainQ = plainPinyin(s).replace(/\s+/g, "");
  return w.zh.includes(s) || w.vi.toLowerCase().includes(s) || w.en.toLowerCase().includes(s)
    || w.py.toLowerCase().includes(s) || plainPinyin(w.py).replace(/[\s']/g, "").includes(plainQ);
}

export function renderVocab(el, catParam) {
  if (catParam && D.catById[catParam]) ui.cat = catParam;
  el.innerHTML = `<div class="view">
    <div class="page-head"><h1>🖼️ Từ vựng bằng hình ảnh</h1>
      <p>${D.words.length} từ cơ bản, mỗi từ có hình minh họa, chữ Hán giản thể, Pinyin, nghĩa tiếng Việt, âm thanh và câu ví dụ. Bấm vào thẻ để xem chi tiết.</p></div>
    <div class="vocab-toolbar">
      <input class="input" id="q" type="search" placeholder="🔍 Tìm theo chữ Hán, Pinyin (có hoặc không dấu), tiếng Việt hoặc tiếng Anh…" value="${esc(ui.q)}" aria-label="Tìm từ vựng">
      <select class="select" id="stateSel" style="max-width:none;padding:10px 14px;border-radius:14px" aria-label="Lọc theo trạng thái">
        <option value="all">Mọi trạng thái</option>${Object.entries(STATE_NAME).map(([k, v]) => `<option value="${k}" ${ui.state === k ? "selected" : ""}>${v}</option>`).join("")}
      </select>
    </div>
    <div class="chips scroll-sm" id="cats">
      <button class="chip ${ui.cat === "all" ? "active" : ""}" data-cat="all">Tất cả</button>
      ${D.categories.map((c) => `<button class="chip ${ui.cat === c.id ? "active" : ""}" data-cat="${c.id}">${c.icon} ${esc(c.name)}</button>`).join("")}
    </div>
    <div class="row between" style="margin:16px 0 10px"><span class="small muted" id="count"></span>
      <div class="row"><button class="btn sm ghost" id="addShown">➕ Thêm các từ đang hiện vào ôn tập</button><a class="btn sm ink" href="#/games/flash">🃏 Học bằng thẻ</a></div></div>
    <div class="grid auto-sm" id="list"></div>
  </div>`;

  const list = el.querySelector("#list");
  const draw = () => {
    const shown = D.words.filter((w) => (ui.cat === "all" || w.cat === ui.cat) && (ui.state === "all" || wordState(w.id) === ui.state) && matches(w, ui.q));
    el.querySelector("#count").textContent = `${shown.length} từ`;
    list.innerHTML = shown.length ? shown.map((w) => `<div class="card vcard click" data-word="${w.id}" tabindex="0" role="button" aria-label="${esc(w.zh)} ${esc(w.vi)}">
      ${pic(w)}
      <span class="zhw"><span class="hz">${esc(w.zh)}</span><span class="py">${esc(w.py)}</span></span>
      <div class="vi">${esc(w.vi)}</div>
      <div class="foot">${sayBtn(w.id, "sm")}${stateBadge(w.id)}</div></div>`).join("")
      : `<div class="empty" style="grid-column:1/-1"><div class="big">🔎</div>Không tìm thấy từ nào. Thử từ khóa khác, ví dụ “ni hao”, “táo” hoặc “家”.</div>`;
    list._shown = shown;
  };
  draw();

  el.querySelector("#q").addEventListener("input", (e) => { ui.q = e.target.value; draw(); });
  el.querySelector("#stateSel").onchange = (e) => { ui.state = e.target.value; draw(); };
  el.querySelector("#cats").addEventListener("click", (e) => {
    const b = e.target.closest("[data-cat]");
    if (!b) return;
    ui.cat = b.dataset.cat;
    el.querySelectorAll("#cats .chip").forEach((c) => c.classList.toggle("active", c === b));
    draw();
  });
  el.querySelector("#addShown").onclick = () => {
    const n = addToDeck(list._shown.map((w) => w.id));
    toast(n ? `Đã thêm ${n} từ vào bộ ôn tập` : "Các từ này đã có trong bộ ôn tập", "ok");
    draw();
  };
  list.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.dataset.word) openWord(e.target.dataset.word); });
}

export function openWord(id) {
  const w = D.wordById[id];
  if (!w) return;
  const cat = D.catById[w.cat];
  const chars = [...w.zh].filter((c) => /\p{Script=Han}/u.test(c));
  const m = modal(`
    <div class="word-detail">
      ${pic(w)}
      <div class="stack" style="gap:8px">
        <span class="pill">${cat.icon} ${esc(cat.name)}</span>
        <span class="zhw"><span class="hz">${esc(w.zh)}</span><span class="py">${esc(w.py)}</span></span>
        <div style="font-size:1.2rem;font-weight:700">${esc(w.vi)}</div>
        <div class="muted small">English: ${esc(w.en)}</div>
        <div class="row">
          ${sayBtn(w.id, "", "Nghe tốc độ đã chọn")}
          <button class="btn sm ghost" data-say="${w.id}" data-rate="0.6">🐢 Chậm</button>
          <button class="btn sm ghost" data-say="${w.id}" data-rate="1">▶ Bình thường</button>
          <button class="btn sm ghost" data-say="${w.id}" data-times="3">🔁 Lặp 3 lần</button>
        </div>
        <div>${srcLabel(w)}</div>
      </div>
    </div>
    <div class="divider"></div>
    <h3>Câu ví dụ</h3>
    <div class="sentence-row" style="border:0">
      <div class="row" style="gap:6px;flex-wrap:nowrap">${sayTextBtn(w.ex.zh)}${slowTextBtn(w.ex.zh)}</div>
      <div class="sent"><div class="hz">${esc(w.ex.zh)}</div><div class="py">${esc(w.ex.py)}</div><div class="vi">${esc(w.ex.vi)}</div></div>
    </div>
    <p class="small muted">🤖 Câu ví dụ được đọc bằng giọng máy của trình duyệt.</p>
    <h3 style="margin-top:14px">Từ liên quan</h3>
    <div class="related">${w.related.map((r) => D.wordById[r]).filter(Boolean).map((r) => `<button data-open="${r.id}">${esc(r.zh)} <span class="small muted">${esc(r.vi)}</span></button>`).join("")}</div>
    <div class="divider"></div>
    <div class="row between">
      <div class="row">Trạng thái: ${stateBadge(w.id)}</div>
      <div class="row">
        ${chars.length ? `<a class="btn sm ghost" href="#/chars/${encodeURIComponent(chars[0])}" data-close>✍️ Cách viết</a>` : ""}
        ${wordState(w.id) !== "new" ? `<span class="pill jade">✓ Đang trong lịch ôn tập</span>` : `<button class="btn sm ${inDeck(w.id) ? "ghost" : "primary"}" id="deckBtn">${inDeck(w.id) ? "✓ Đã thêm (bấm để bỏ ra)" : "➕ Thêm vào ôn tập"}</button>`}
      </div>
    </div>`);
  m.el.addEventListener("click", (e) => {
    const o = e.target.closest("[data-open]");
    if (o) { m.close(); openWord(o.dataset.open); return; }
    if (e.target.closest("[data-close]")) m.close();
  });
  const db = m.el.querySelector("#deckBtn");
  if (db) db.onclick = () => {
    if (inDeck(w.id)) { removeFromDeck(w.id); toast("Đã bỏ từ khỏi bộ ôn tập"); }
    else { addToDeck([w.id]); toast("Đã thêm vào bộ ôn tập", "ok"); }
    m.close();
    openWord(w.id);
  };
  playWord(w);
}
