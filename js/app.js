// Application bootstrap: data, settings, global audio delegation and routes.
import { D, loadData } from "./data.js";
import { store, save, startStudyTimer, setAchievementContext, renderProgress, checkAchievements } from "./progress.js";
import { initAudio, playWord, playText, playSyllable, zhVoices, hasTTS, stopAudio } from "./audio.js";
import { route, startRouter, renderNav, initDrawer } from "./navigation.js";
import { esc, toast } from "./ui.js";
import { srsCounts, upcoming, dueQueue, renderReview, wordState } from "./review.js";
import { renderHome, levelInfo } from "./home.js";
import { renderLessons, renderLesson } from "./lessons.js";
import { renderVocab, openWord } from "./vocab.js";
import { renderPinyin } from "./pronunciation.js";
import { renderChars } from "./characters.js";
import { renderDialogues } from "./dialogues.js";
import { renderListening } from "./listening.js";
import { renderSpeaking } from "./speaking.js";
import { renderGames } from "./games.js";
import { renderAbout } from "./about.js";
import { initPwa } from "./pwa.js";

function applyDisplaySettings() {
  const s = store.settings;
  document.body.classList.toggle("hide-pinyin", !s.showPinyin);
  document.body.classList.toggle("hide-hanzi", !s.showHanzi);
  document.getElementById("togglePinyin").setAttribute("aria-pressed", String(s.showPinyin));
  document.getElementById("toggleHanzi").setAttribute("aria-pressed", String(s.showHanzi));
  document.getElementById("rateSelect").value = String(s.rate);
}

function initTopbar() {
  const tp = document.getElementById("togglePinyin");
  const th = document.getElementById("toggleHanzi");
  tp.onclick = () => { store.settings.showPinyin = !store.settings.showPinyin; save(); applyDisplaySettings(); };
  th.onclick = () => {
    if (store.settings.showHanzi && !store.settings.showPinyin) store.settings.showPinyin = true; // never hide both
    store.settings.showHanzi = !store.settings.showHanzi; save(); applyDisplaySettings();
  };
  document.getElementById("rateSelect").onchange = (e) => { store.settings.rate = Number(e.target.value); save(); toast(`Tốc độ đọc: ${e.target.value}x`); };

  const vs = document.getElementById("voiceSelect");
  initAudio((voices) => {
    if (!hasTTS()) { vs.innerHTML = `<option>Không hỗ trợ giọng máy</option>`; vs.disabled = true; return; }
    if (!voices.length) { vs.innerHTML = `<option value="">Chưa có giọng zh-CN</option>`; return; }
    vs.innerHTML = voices.map((v) => `<option value="${esc(v.voiceURI)}">${esc(v.name.replace(/Microsoft |Google /, ""))} (${esc(v.lang)})</option>`).join("");
    const cur = voices.find((v) => v.voiceURI === store.settings.voiceURI) || voices.find((v) => /zh[-_]CN/i.test(v.lang)) || voices[0];
    vs.value = cur.voiceURI;
  });
  vs.onchange = () => { store.settings.voiceURI = vs.value; save(); playText("你好，欢迎学习中文。"); };

  const np = document.getElementById("nowPlaying");
  window.addEventListener("mj:audio", (e) => {
    const { kind, label } = e.detail;
    np.className = `now-playing ${kind}`;
    np.textContent = `${kind === "rec" ? "🎙️" : kind === "tts" ? "🤖" : "⚠️"} ${label}`;
    if (kind === "none") toast(label, "err");
  });
}

/** Global click delegation for audio buttons and word links, so every page gets working audio for free. */
function initDelegation() {
  document.addEventListener("click", async (e) => {
    const t = e.target.closest("[data-say],[data-say-text],[data-syl],[data-word]");
    if (!t) return;
    if (t.dataset.word && !t.dataset.say) { e.preventDefault(); openWord(t.dataset.word); return; }

    const rate = t.dataset.rate ? Number(t.dataset.rate) : undefined;
    const times = t.dataset.times ? Number(t.dataset.times) : 1;
    t.classList.add("playing");
    try {
      if (t.dataset.say) { const w = D.wordById[t.dataset.say]; if (w) await playWord(w, { rate, times }); }
      else if (t.dataset.sayText) await playText(t.dataset.sayText, { rate, times });
      else if (t.dataset.syl) await playSyllable(t.dataset.syl, { rate });
    } finally { t.classList.remove("playing"); }
  }, true);
}

function bootError(err) {
  const isFile = location.protocol === "file:";
  document.getElementById("view").innerHTML = `<div class="card" style="max-width:640px;margin:40px auto">
    <h2>⚠️ Không tải được dữ liệu</h2>
    ${isFile ? `<p>Bạn đang mở tệp trực tiếp (<code>file://</code>). Trình duyệt chặn việc đọc tệp JSON theo cách này.</p>
      <p><b>Cách chạy:</b> mở thư mục dự án trong terminal và chạy:</p>
      <pre style="background:var(--surface-2);padding:12px;border-radius:10px">python -m http.server 8080</pre>
      <p>rồi mở <a href="http://localhost:8080">http://localhost:8080</a>. Trên Windows có thể bấm đúp <b>start-server.bat</b>.</p>` : `<p>${esc(err.message)}</p>`}
  </div>`;
}

async function main() {
  applyDisplaySettings();
  initPwa();
  initTopbar();
  initDrawer();
  initDelegation();
  try { await loadData(); }
  catch (err) { console.error(err); bootError(err); return; }

  setAchievementContext(() => {
    const c = srsCounts();
    return { learned: c.familiar + c.mastered, mastered: c.mastered };
  });

  route("home", (el) => renderHome(el));
  route("pinyin", (el, p) => renderPinyin(el, p[0]));
  route("lessons", (el) => renderLessons(el));
  route("lesson", (el, p) => renderLesson(el, p[0], p[1]));
  route("vocab", (el, p) => renderVocab(el, p[0]));
  route("chars", (el, p) => renderChars(el, p[0]));
  route("dialogues", (el, p) => renderDialogues(el, p[0]));
  route("listening", (el) => renderListening(el));
  route("speaking", (el) => renderSpeaking(el));
  route("games", (el, p) => renderGames(el, p[0]));
  route("review", (el) => renderReview(el));
  route("progress", (el) => renderProgress(el, { D, srsCounts, upcoming, levelInfo }));
  route("about", (el) => renderAbout(el));
  route("notfound", (el) => { el.innerHTML = `<div class="empty"><div class="big">🧭</div><h2>Không tìm thấy trang</h2><a class="btn primary" href="#/home">Về trang chủ</a></div>`; });

  const refreshBadge = () => renderNav(dueQueue().length);
  startRouter(refreshBadge);
  startStudyTimer();
  checkAchievements();
  window.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") { stopAudio(); save(); } });

  // expose a tiny API for debugging / automated tests
  window.MJ = { D, store, wordState };
}

main();
