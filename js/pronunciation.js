// Pinyin Academy: tones, initials, finals, syllable builder and Vietnamese-specific mistakes.
import { D } from "./data.js";
import { esc, toast, pick, shuffle } from "./ui.js";
import { playSyllable, stopAudio } from "./audio.js";
import { recordAnswer, addXP } from "./progress.js";

const MARKS = { a: "āáǎà", e: "ēéěè", i: "īíǐì", o: "ōóǒò", u: "ūúǔù", "ü": "ǖǘǚǜ" };

/** Put a tone mark on a toneless syllable: placeTone("hao", 3) → "hǎo". */
export function placeTone(syl, tone) {
  if (!tone) return syl;
  let idx = syl.indexOf("a");
  if (idx < 0) idx = syl.indexOf("e");
  if (idx < 0 && syl.includes("ou")) idx = syl.indexOf("o");
  if (idx < 0) { for (let k = syl.length - 1; k >= 0; k--) if ("iouü".includes(syl[k])) { idx = k; break; } }
  if (idx < 0) return syl;
  return syl.slice(0, idx) + MARKS[syl[idx]][tone - 1] + syl.slice(idx + 1);
}
/** "nuu3" → "nǚ" */
export function fileToPinyin(file) {
  const m = file.match(/^([a-z]+?)(\d)?$/);
  if (!m) return file;
  return placeTone(m[1].replace(/uu/g, "ü"), Number(m[2] || 0));
}
const fileFor = (syl, tone) => syl.replace(/ü/g, "uu") + tone;
const firstTone = (syl) => [1, 4, 2, 3].find((t) => D.syllableSet.has(fileFor(syl, t)));

const STANDALONE = { i: "yi", in: "yin", ing: "ying", ia: "ya", ie: "ye", iao: "yao", iu: "you", ian: "yan", iang: "yang", iong: "yong",
  u: "wu", ua: "wa", uo: "wo", uai: "wai", ui: "wei", uan: "wan", un: "wen", uang: "wang", ueng: "weng",
  "ü": "yu", "üe": "yue", "üan": "yuan", "ün": "yun" };
export function spell(initial, final) {
  if (!initial) return STANDALONE[final] || final;
  if (final.startsWith("ü") && "jqx".includes(initial)) return initial + final.replace("ü", "u");
  return initial + final;
}

const TABS = [["tones", "🎵 Thanh điệu"], ["initials", "🅱️ Thanh mẫu"], ["finals", "🅰️ Vận mẫu"], ["builder", "🧪 Ghép âm tiết"], ["mistakes", "⚠️ Lỗi thường gặp"]];

export function renderPinyin(el, tab = "tones") {
  if (!TABS.some(([t]) => t === tab)) tab = "tones";
  el.innerHTML = `<div class="view">
    <div class="page-head"><h1>🔤 Học viện Pinyin</h1>
      <p>Tất cả âm tiết trong mục này là <b>bản ghi giọng người thật</b> (bộ âm thanh Pinyin công cộng, xem mục Giấy phép). Bấm vào bất kỳ ô nào để nghe.</p></div>
    <div class="tabs" role="tablist">${TABS.map(([t, n]) => `<a class="tab ${t === tab ? "active" : ""}" href="#/pinyin/${t}" role="tab">${n}</a>`).join("")}</div>
    <div id="pane"></div></div>`;
  const pane = el.querySelector("#pane");
  ({ tones, initials, finals, builder, mistakes })[tab](pane);
}

function tones(el) {
  const P = D.pinyin;
  const color = ["var(--t0)", "var(--t1)", "var(--t2)", "var(--t3)", "var(--t4)"];
  el.innerHTML = `
    <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(170px,1fr))">
      ${P.tones.map((t) => {
        const d = "M" + t.contour.map(([x, y]) => `${10 + x * 1.2},${y * 0.6 + 5}`).join(" L");
        const file = t.n ? `ma${t.n}` : null;
        return `<div class="card tone-card">
          <span class="pill" style="background:${color[t.n]};color:#fff">${t.name}</span>
          <div class="mark" style="color:${color[t.n]}">${t.mark}</div>
          <svg viewBox="0 0 140 70" aria-hidden="true"><line x1="10" x2="130" y1="5" y2="5" stroke="var(--line)"/><line x1="10" x2="130" y1="65" y2="65" stroke="var(--line)"/><path d="${d}" stroke="${color[t.n]}"/></svg>
          <div class="small muted">${esc(t.shape)}</div>
          <div class="ex">${esc(t.ex.zh)} <span class="small">${esc(t.ex.py)}</span></div>
          <div class="small">${esc(t.ex.vi)}</div>
          ${file ? `<button class="btn sm primary" data-syl="${file}">🔊 Nghe “${esc(t.ex.py)}”</button>` : `<button class="btn sm ghost" data-say-text="妈妈">🔊 māma (🤖)</button>`}
          <p class="small muted" style="margin:0">${esc(t.vi)}</p>
        </div>`;
      }).join("")}
    </div>
    <div class="section"><div class="section-head"><h2>Luyện 4 thanh với cùng một âm</h2><span class="small muted">Bấm từng ô hoặc “Nghe cả 4 thanh”</span></div>
      <div class="stack">${P.toneDrill.map((r, ri) => `<div class="card">
        <div class="row between" style="margin-bottom:10px"><b style="font-size:1.1rem">${esc(r.base)}</b><button class="btn sm ghost" data-all="${ri}">▶ Nghe cả 4 thanh</button></div>
        <div class="drill">${r.chars.map((c, i) => `<button data-syl="${r.base}${i + 1}"><span class="hz">${esc(c)}</span><span class="pyl tone${i + 1}">${placeTone(r.base, i + 1)}</span><span class="vi">${esc(r.vi[i])}</span></button>`).join("")}</div>
      </div>`).join("")}</div></div>
    <div class="section card block"><h3>Biến điệu cần nhớ</h3>
      <p>• <b>3 + 3 → 2 + 3</b>: 你好 nǐ hǎo đọc “ní hǎo”; 很好 hěn hǎo đọc “hén hǎo”.<br>
      • <b>不</b> trước thanh 4 đọc <b>bú</b>: 不是 bú shì, 不去 bú qù.<br>
      • <b>一</b> trước thanh 4 đọc <b>yí</b> (一个 yí ge); trước thanh 1, 2, 3 đọc <b>yì</b> (一杯 yì bēi, 一年 yì nián, 一起 yìqǐ).</p>
      <div class="row" style="margin-top:10px">${["你好", "很好", "不是", "一个", "一起"].map((z) => `<button class="btn sm ghost" data-say-text="${z}">🔊 ${z} 🤖</button>`).join("")}</div></div>
    <div class="section row"><a class="btn primary" href="#/games/tone">🎮 Chơi “Nhận diện thanh điệu”</a><a class="btn ghost" href="#/lesson/l1-1">📘 Bài học về thanh điệu</a></div>`;
  el.querySelectorAll("[data-all]").forEach((b) => (b.onclick = async () => {
    const r = D.pinyin.toneDrill[b.dataset.all];
    for (let t = 1; t <= 4; t++) { if (!(await playSyllable(`${r.base}${t}`))) break; await new Promise((ok) => setTimeout(ok, 250)); }
  }));
}

function soundGrid(items, key) {
  const groups = [...new Set(items.map((x) => x.group))];
  return groups.map((g) => `<div class="section" style="margin-top:20px"><h3>${esc(g)}</h3><div class="sound-grid">
    ${items.filter((x) => x.group === g).map((x) => {
      const t = firstTone(x.ex);
      return `<button class="sound" data-${key}="${esc(x[key === "ini" ? "i" : "f"])}" ${t ? `data-syl="${fileFor(x.ex, t)}"` : ""}>
        <span class="big">${esc(x[key === "ini" ? "i" : "f"])}</span><span class="exs">${t ? placeTone(x.ex, t) : esc(x.ex)}</span>
        ${x.aspirated ? `<span class="asp">bật hơi</span>` : ""}</button>`;
    }).join("")}</div></div>`).join("");
}

function initials(el) {
  const P = D.pinyin;
  el.innerHTML = `<div class="notice">💡 Thanh mẫu không đọc một mình được, nên mỗi ô phát âm kèm vận mẫu quen thuộc (bo, de, ji, zhi…). Bấm để nghe và xem mẹo so sánh với tiếng Việt.</div>
    <div class="card section" id="tip" style="margin-top:16px"><b>Chọn một thanh mẫu</b> để xem mẹo phát âm.</div>
    ${soundGrid(P.initials, "ini")}`;
  el.addEventListener("click", (e) => {
    const b = e.target.closest("[data-ini]");
    if (!b) return;
    const x = P.initials.find((i) => i.i === b.dataset.ini);
    el.querySelectorAll(".sound").forEach((s) => s.classList.toggle("active", s === b));
    el.querySelector("#tip").innerHTML = `<div class="row"><span style="font-size:2.2rem;font-weight:800;color:var(--red)">${esc(x.i)}</span>
      <div><b>${esc(x.group)}</b>${x.aspirated ? ` · <span class="pill red">bật hơi</span>` : ""}<div>${esc(x.vi)}</div></div></div>`;
  });
}

function finals(el) {
  const P = D.pinyin;
  el.innerHTML = `<div class="notice">💡 Khi đứng một mình, nhiều vận mẫu được viết với y / w (i → yi, u → wu, ü → yu…). Âm mẫu bên dưới mỗi ô là cách viết thực tế.</div>
    <div class="card section" id="tip" style="margin-top:16px"><b>Chọn một vận mẫu</b> để xem mẹo phát âm.</div>
    ${soundGrid(P.finals, "fin")}`;
  el.addEventListener("click", (e) => {
    const b = e.target.closest("[data-fin]");
    if (!b) return;
    const x = P.finals.find((i) => i.f === b.dataset.fin);
    el.querySelectorAll(".sound").forEach((s) => s.classList.toggle("active", s === b));
    el.querySelector("#tip").innerHTML = `<div class="row"><span style="font-size:2.2rem;font-weight:800;color:var(--red)">${esc(x.f)}</span>
      <div><b>${esc(x.group)}</b> · viết khi đứng một mình: <b>${esc(x.ex)}</b><div>${esc(x.vi)}</div></div></div>`;
  });
}

function builder(el) {
  const P = D.pinyin;
  const st = { ini: "m", fin: "a", tone: 1 };
  const exists = (ini, fin) => [1, 2, 3, 4].some((t) => D.syllableSet.has(fileFor(spell(ini, fin), t)));
  const draw = () => {
    const syl = spell(st.ini, st.fin);
    const file = fileFor(syl, st.tone);
    const ok = D.syllableSet.has(file);
    el.innerHTML = `<div class="builder">
      <div class="card"><h3>1. Thanh mẫu</h3><div class="picker" id="pi"><button data-i="" class="${st.ini === "" ? "active" : ""}">(không)</button>
        ${P.initials.map((x) => `<button data-i="${x.i}" class="${st.ini === x.i ? "active" : ""}">${x.i}</button>`).join("")}</div></div>
      <div class="card"><h3>2. Vận mẫu</h3><div class="picker" id="pf">
        ${P.finals.map((x) => `<button data-f="${esc(x.f)}" class="${st.fin === x.f ? "active" : ""}" ${exists(st.ini, x.f) ? "" : "disabled"}>${esc(x.f)}</button>`).join("")}</div>
        <p class="small muted" style="margin:8px 0 0">Các ô mờ là tổ hợp không tồn tại trong tiếng phổ thông.</p></div>
      <div class="card"><h3>3. Thanh điệu</h3><div class="picker" id="pt">${[1, 2, 3, 4].map((t) => `<button data-t="${t}" class="${st.tone === t ? "active" : ""}" ${D.syllableSet.has(fileFor(syl, t)) ? "" : "disabled"}>Thanh ${t}</button>`).join("")}</div></div>
      <div class="result">
        <div class="syl tone${st.tone}">${placeTone(syl, st.tone)}</div>
        <div class="small muted">${esc(st.ini || "∅")} + ${esc(st.fin)} + thanh ${st.tone}${syl !== (st.ini + st.fin) ? ` → viết là <b>${esc(syl)}</b>` : ""}</div>
        <div class="row" style="justify-content:center;margin-top:12px">
          ${ok ? `<button class="btn primary" data-syl="${file}">🔊 Nghe</button><button class="btn ghost" data-syl="${file}" data-rate="0.6">🐢 Chậm</button>` : `<span class="pill">Âm tiết này không có thanh ${st.tone}</span>`}
        </div>
      </div></div>`;
  };
  draw();
  el.addEventListener("click", (e) => {
    const b = e.target.closest("[data-i],[data-f],[data-t]");
    if (!b || b.disabled) return;
    if (b.dataset.i !== undefined) {
      st.ini = b.dataset.i;
      if (!exists(st.ini, st.fin)) st.fin = P.finals.find((f) => exists(st.ini, f.f))?.f || "a";
    }
    if (b.dataset.f !== undefined) st.fin = b.dataset.f;
    if (b.dataset.t !== undefined) st.tone = Number(b.dataset.t);
    const syl = spell(st.ini, st.fin);
    if (!D.syllableSet.has(fileFor(syl, st.tone))) st.tone = [1, 2, 3, 4].find((t) => D.syllableSet.has(fileFor(syl, t))) || 1;
    draw();
    const f = fileFor(spell(st.ini, st.fin), st.tone);
    if (D.syllableSet.has(f)) playSyllable(f);
  });
}

function mistakes(el) {
  const M = D.pinyin.mistakes;
  let quiz = null, score = 0, count = 0;
  el.innerHTML = `
    <div class="card" style="background:var(--ink-soft)">
      <div class="row between"><h3 style="margin:0">🎧 Thử thách: nghe và chọn âm đúng</h3><span class="score" id="qs">0/0</span></div>
      <div id="qz" style="margin-top:12px"><button class="btn ink" id="startQ">Bắt đầu</button></div>
    </div>
    <div class="grid c2 section">${M.map((m) => `<div class="card">
      <h3>${esc(m.title)}</h3><p class="small muted">${esc(m.tip)}</p>
      ${m.pairs.map(([a, b]) => `<div class="pair"><button class="btn sm ghost" data-syl="${a}">🔊 ${fileToPinyin(a)}</button><span class="muted">vs</span><button class="btn sm ghost" data-syl="${b}">🔊 ${fileToPinyin(b)}</button></div>`).join("")}
    </div>`).join("")}</div>`;
  const qz = el.querySelector("#qz");
  const ask = () => {
    const m = pick(M);
    const pair = pick(m.pairs);
    const target = pick(pair);
    quiz = { pair, target };
    qz.innerHTML = `<div class="row"><button class="btn primary" id="replay">🔊 Nghe lại</button><span class="small muted">${esc(m.title)} — bạn nghe thấy âm nào?</span></div>
      <div class="options" style="margin-top:12px">${shuffle(pair).map((p) => `<button class="opt" data-ans="${p}">${fileToPinyin(p)}</button>`).join("")}</div><div id="qf"></div>`;
    qz.querySelector("#replay").onclick = () => playSyllable(target);
    playSyllable(target);
  };
  el.addEventListener("click", (e) => {
    if (e.target.closest("#startQ")) { ask(); return; }
    const b = e.target.closest("[data-ans]");
    if (!b || !quiz || b.disabled) return;
    const ok = b.dataset.ans === quiz.target;
    count++; if (ok) score++;
    recordAnswer(ok);
    if (ok) addXP(1);
    qz.querySelectorAll("[data-ans]").forEach((x) => { x.disabled = true; x.classList.add(x.dataset.ans === quiz.target ? "correct" : x === b ? "wrong" : "dim"); });
    el.querySelector("#qs").textContent = `${score}/${count}`;
    qz.querySelector("#qf").innerHTML = `<div class="feedback ${ok ? "ok" : "bad"}">${ok ? "✅ Đúng rồi!" : `❌ Âm đúng là ${fileToPinyin(quiz.target)}`}</div><button class="btn ink" style="margin-top:10px" id="startQ">Câu tiếp →</button>`;
  });
}
