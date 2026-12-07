// Speaking practice: listen → record → (optional) browser speech recognition → character-level comparison.
// This is text matching of what the browser recognised, NOT a pronunciation score.
import { D, allSentences } from "./data.js";
import { esc, toast, shuffle } from "./ui.js";
import { playWord, playText, stopAudio } from "./audio.js";
import { recordSpeaking, store } from "./progress.js";

const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const canRecord = !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);

const DIG = "零一二三四五六七八九";
function num2zh(n) {
  n = Number(n);
  if (!Number.isFinite(n) || n > 9999) return String(n);
  if (n < 10) return DIG[n];
  const units = [[1000, "千"], [100, "百"], [10, "十"]];
  let out = "", zero = false;
  for (const [u, c] of units) {
    const d = Math.floor(n / u) % 10;
    if (d) { if (zero) out += "零"; out += (u === 10 && d === 1 && n < 20 ? "" : DIG[d]) + c; zero = false; }
    else if (out) zero = true;
  }
  const last = n % 10;
  if (last) out += (zero ? "零" : "") + DIG[last];
  return out;
}
export function normalizeZh(s) {
  return s.replace(/\d+/g, (m) => num2zh(m)).replace(/[^\p{Script=Han}]/gu, "");
}

/** Character-level LCS alignment between expected and recognised text. */
export function compareZh(expected, heard) {
  const a = [...normalizeZh(expected)], b = [...normalizeZh(heard)];
  const dp = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--)
    dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const ops = [];
  let i = 0, j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) { ops.push({ t: "ok", c: a[i] }); i++; j++; }
    else if (j < b.length && (i >= a.length || dp[i][j + 1] >= dp[i + 1][j])) { ops.push({ t: "extra", c: b[j] }); j++; }
    else { ops.push({ t: "miss", c: a[i] }); i++; }
  }
  return { ops, matched: dp[0][0], total: a.length };
}

const SOURCES = [["words", "🖼️ Từ vựng"], ["sentences", "🗣️ Câu ví dụ"], ["dialogues", "💬 Câu hội thoại"]];

export function renderSpeaking(el) {
  let src = "sentences";
  let items = [], idx = 0;
  let recorder = null, recog = null, chunks = [], recUrl = null, active = false;

  const load = () => {
    if (src === "words") items = shuffle(D.words).map((w) => ({ zh: w.zh, py: w.py, vi: w.vi, word: w }));
    else if (src === "dialogues") items = shuffle(D.dialogues.flatMap((d) => d.lines.map((l) => ({ zh: l.zh, py: l.py, vi: l.vi }))));
    else items = shuffle(D.words.map((w) => w.ex));
    idx = 0;
  };
  load();

  const playModel = (rate) => { const it = items[idx]; return it.word ? playWord(it.word, { rate }) : playText(it.zh, { rate }); };

  function draw() {
    const it = items[idx];
    el.innerHTML = `<div class="view">
      <div class="page-head"><h1>🎤 Luyện nói</h1>
        <p>1) Nghe mẫu → 2) Đọc chữ Hán & Pinyin → 3) Nghe lại → 4) Bấm micro và đọc to → 5) Xem chữ được nhận dạng và so sánh → 6) Thử lại.</p></div>
      <div class="notice warn">⚠️ <div><b>Lưu ý:</b> đây là <b>nhận dạng giọng nói</b> của trình duyệt (chuyển lời nói thành chữ) rồi so khớp từng chữ — <b>không phải</b> chấm điểm phát âm chuyên nghiệp. Thanh điệu sai đôi khi vẫn được nhận đúng chữ, và ngược lại.
        ${SR ? " Trên Chrome/Edge, âm thanh được gửi tới dịch vụ nhận dạng của nhà cung cấp trình duyệt để xử lý." : ""}</div></div>
      ${!SR ? `<div class="notice" style="margin-top:10px">ℹ️ Trình duyệt này không hỗ trợ nhận dạng giọng nói. Bạn vẫn có thể <b>ghi âm</b> giọng mình, nghe lại so với mẫu và tự đánh giá. (Hãy dùng Chrome hoặc Edge để có nhận dạng.)</div>` : ""}
      ${!canRecord && !SR ? `<div class="notice danger" style="margin-top:10px">Trình duyệt không hỗ trợ micro. Bạn có thể luyện bằng cách nghe mẫu và đọc theo.</div>` : ""}
      <div class="chips section" style="margin-top:18px">${SOURCES.map(([k, n]) => `<button class="chip ${k === src ? "active" : ""}" data-src="${k}">${n}</button>`).join("")}</div>
      <div class="card section" style="text-align:center;padding:30px 20px">
        <div class="small muted">Câu ${idx + 1}/${items.length}</div>
        <div class="hz" style="font-family:var(--font-zh);font-size:${it.zh.length > 8 ? "2rem" : "3rem"};margin:8px 0">${esc(it.zh)}</div>
        <div class="py" style="font-size:1.15rem">${esc(it.py)}</div>
        <div style="margin-top:6px">${esc(it.vi)}</div>
        <div class="row" style="justify-content:center;margin:18px 0">
          <button class="btn ink" id="model">🔊 Nghe mẫu</button><button class="btn ghost" id="slow">🐢 Nghe chậm</button>
        </div>
        ${SR || canRecord ? `<button class="mic-btn ${active ? "rec" : ""}" id="mic" aria-label="${active ? "Dừng" : "Bắt đầu nói"}">${active ? "⏹" : "🎤"}</button>
          <div class="small muted" id="micMsg" style="margin-top:10px">${active ? "Đang nghe… hãy đọc to câu trên" : SR ? "Bấm micro và đọc câu" : "Bấm micro để ghi âm, bấm lần nữa để dừng"}</div>` : ""}
        <div id="result" style="margin-top:18px"></div>
        <div class="row" style="justify-content:center;margin-top:16px">
          <button class="btn ghost" id="prev">← Câu trước</button><button class="btn primary" id="next">Câu tiếp →</button>
        </div>
      </div>
      <div class="card section"><h3>Lịch sử luyện nói</h3>
        ${store.speaking.history.length ? store.speaking.history.slice(0, 6).map((h) => `<div class="history-item"><span class="zh">${esc(h.expected)}</span><span class="muted">${h.mode === "recognition" ? `nhận dạng khớp ${h.matched}/${h.total} chữ` : h.mode === "self" ? `tự đánh giá: ${h.self === "good" ? "giống mẫu" : "cần luyện thêm"}` : "ghi âm"}</span></div>`).join("") : `<p class="muted small">Chưa có lần luyện nào.</p>`}
      </div>
    </div>`;
    bind();
  }

  function showResult(heard) {
    const it = items[idx];
    const box = el.querySelector("#result");
    const audio = recUrl ? `<div style="margin-top:12px"><div class="small muted">Giọng của bạn:</div><audio controls src="${recUrl}" style="max-width:100%"></audio></div>` : "";
    if (heard === null) {
      // recording only: self assessment
      box.innerHTML = `${audio}<p class="small" style="margin-top:10px">Nghe lại giọng bạn và so với mẫu. Bạn thấy thế nào?</p>
        <div class="row" style="justify-content:center"><button class="btn sm ghost" id="playModel2">🔊 Nghe mẫu</button><button class="btn sm jade" data-self="good">👍 Giống mẫu</button><button class="btn sm ghost" data-self="again">🔁 Cần luyện thêm</button></div>`;
      box.querySelector("#playModel2").onclick = () => playModel();
      box.querySelectorAll("[data-self]").forEach((b) => (b.onclick = () => { recordSpeaking({ expected: it.zh, mode: "self", self: b.dataset.self }); toast("Đã lưu", "ok"); box.querySelectorAll("[data-self]").forEach((x) => (x.disabled = true)); }));
      return;
    }
    if (!heard) {
      box.innerHTML = `<div class="feedback bad">Không nhận dạng được lời nói. Hãy nói to, rõ và gần micro hơn, rồi thử lại.</div>${audio}`;
      return;
    }
    const r = compareZh(it.zh, heard);
    recordSpeaking({ expected: it.zh, heard, matched: r.matched, total: r.total, mode: "recognition" });
    const all = r.matched === r.total && !r.ops.some((o) => o.t === "extra");
    box.innerHTML = `<div class="small muted">Trình duyệt nghe được:</div><div class="zh" style="font-size:1.3rem;margin-bottom:8px">${esc(heard)}</div>
      <div class="diff">${r.ops.map((o) => `<span class="${o.t}" title="${o.t === "ok" ? "Khớp" : o.t === "miss" ? "Thiếu / nhận dạng khác" : "Thừa"}">${esc(o.c)}</span>`).join("")}</div>
      <div class="legend" style="justify-content:center;margin-top:6px"><span><i style="background:var(--jade-soft);border:1px solid var(--jade)"></i>Khớp</span><span><i style="background:var(--danger-soft);border:1px solid var(--danger)"></i>Thiếu / sai</span><span><i style="background:var(--gold-soft);border:1px solid var(--gold)"></i>Thừa</span></div>
      <div class="feedback ${all ? "ok" : "bad"}">${all ? "✅ Văn bản nhận dạng khớp hoàn toàn với câu mẫu!" : `Khớp ${r.matched}/${r.total} chữ. Nghe lại mẫu, chú ý các chữ màu đỏ rồi thử lại.`}</div>${audio}`;
  }

  async function startMic() {
    stopAudio();
    chunks = []; recUrl = null;
    let stream = null;
    if (canRecord) {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        recorder = new MediaRecorder(stream);
        recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
        recorder.onstop = () => {
          stream.getTracks().forEach((t) => t.stop());
          if (chunks.length) recUrl = URL.createObjectURL(new Blob(chunks, { type: recorder.mimeType || "audio/webm" }));
          if (!SR) { active = false; draw(); showResult(null); }
          else if (finalHeard !== undefined) { const h = finalHeard; active = false; draw(); showResult(h); }
        };
        recorder.start();
      } catch (err) {
        toast("Không truy cập được micro. Hãy cho phép quyền micro trong trình duyệt.", "err");
        if (!SR) return;
      }
    }
    let finalHeard;
    if (SR) {
      recog = new SR();
      recog.lang = "zh-CN";
      recog.interimResults = true;
      recog.maxAlternatives = 1;
      let heard = "";
      recog.onresult = (e) => {
        heard = [...e.results].map((r) => r[0].transcript).join("");
        const msg = el.querySelector("#micMsg");
        if (msg) msg.textContent = `Đang nghe: ${heard}`;
      };
      recog.onerror = (e) => {
        if (e.error === "not-allowed") toast("Trình duyệt chặn micro / nhận dạng giọng nói.", "err");
        else if (e.error === "network") toast("Nhận dạng giọng nói cần kết nối Internet.", "err");
      };
      recog.onend = () => {
        finalHeard = heard;
        if (recorder && recorder.state === "recording") recorder.stop();  // onstop will draw
        else { active = false; draw(); showResult(heard); }
      };
      try { recog.start(); } catch { /* already started */ }
    }
    active = true;
    draw();
  }

  function stopMic() {
    if (recog) { try { recog.stop(); } catch {} }
    else if (recorder && recorder.state === "recording") recorder.stop();
  }

  function bind() {
    el.querySelectorAll("[data-src]").forEach((b) => (b.onclick = () => { if (active) stopMic(); src = b.dataset.src; load(); draw(); }));
    el.querySelector("#model").onclick = () => playModel();
    el.querySelector("#slow").onclick = () => playModel(0.6);
    el.querySelector("#mic")?.addEventListener("click", () => (active ? stopMic() : startMic()));
    el.querySelector("#next").onclick = () => { if (active) stopMic(); idx = (idx + 1) % items.length; draw(); playModel(); };
    el.querySelector("#prev").onclick = () => { if (active) stopMic(); idx = (idx - 1 + items.length) % items.length; draw(); playModel(); };
  }
  draw();
}
