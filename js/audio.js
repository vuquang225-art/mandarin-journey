// Audio engine: real recordings first, browser speech synthesis (zh-CN) as a clearly-labelled fallback.
import { D } from "./data.js";
import { store } from "./progress.js";

const TONE = { "ā": ["a", 1], "á": ["a", 2], "ǎ": ["a", 3], "à": ["a", 4], "ē": ["e", 1], "é": ["e", 2], "ě": ["e", 3], "è": ["e", 4],
  "ī": ["i", 1], "í": ["i", 2], "ǐ": ["i", 3], "ì": ["i", 4], "ō": ["o", 1], "ó": ["o", 2], "ǒ": ["o", 3], "ò": ["o", 4],
  "ū": ["u", 1], "ú": ["u", 2], "ǔ": ["u", 3], "ù": ["u", 4], "ǖ": ["ü", 1], "ǘ": ["ü", 2], "ǚ": ["ü", 3], "ǜ": ["ü", 4] };

/** "hǎo" → { base: "hao", tone: 3, file: "hao3" }; tone 0 = neutral. */
export function parseSyllable(py) {
  let tone = 0, base = "";
  for (const ch of py.toLowerCase()) {
    if (TONE[ch]) { base += TONE[ch][0]; tone = TONE[ch][1]; } else base += ch;
  }
  base = base.replace(/[^a-zü]/g, "");
  return { base, tone, file: base.replace(/ü/g, "uu") + (tone || "") };
}

const A = {
  voices: [],
  current: null,     // HTMLAudioElement
  token: 0,          // increments to cancel queued playback
};

export const hasTTS = () => "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;

export function zhVoices() {
  return A.voices.filter((v) => /^zh|cmn/i.test(v.lang));
}

function pickVoice(gender) {
  const list = zhVoices();
  if (!list.length) return null;
  const chosen = list.find((v) => v.voiceURI === store.settings.voiceURI);
  if (chosen && !gender) return chosen;
  const cn = list.filter((v) => /zh[-_]CN|cmn/i.test(v.lang));
  const pool = cn.length ? cn : list;
  if (gender) {
    const female = /female|xiaoxiao|xiaoyi|huihui|yaoyao|ting|li-mu|meijia|xiaochen|xiaohan|xiaomo|xiaorui|xiaoxuan/i;
    const male = /male|yunxi|yunyang|kangkang|yunjian|yunze|yunfeng|yunhao/i;
    const re = gender === "male" ? male : female;
    const g = pool.find((v) => re.test(v.name) && !(gender === "male" && /female/i.test(v.name)));
    if (g) return g;
  }
  return chosen || pool[0];
}

export function initAudio(onVoices) {
  if (!hasTTS()) { onVoices?.([]); return; }
  const load = () => {
    A.voices = speechSynthesis.getVoices();
    onVoices?.(zhVoices());
  };
  load();
  speechSynthesis.onvoiceschanged = load;
}

function announce(kind, label) {
  window.dispatchEvent(new CustomEvent("mj:audio", { detail: { kind, label } }));
}

export function stopAudio() {
  A.token++;
  if (A.current) { A.current.pause(); A.current = null; }
  if (hasTTS()) speechSynthesis.cancel();
  document.querySelectorAll(".icon-btn.playing").forEach((b) => b.classList.remove("playing"));
}

const rateNow = (r) => r ?? Number(store.settings.rate || 1);

/** Play an audio file. Resolves when finished (or rejects if the file is missing). */
export function playFile(url, { rate, label = "Bản ghi người thật" } = {}) {
  return new Promise((resolve, reject) => {
    const audio = new Audio(url);
    audio.playbackRate = rateNow(rate);
    audio.preservesPitch = true;
    A.current = audio;
    audio.onended = () => resolve(true);
    audio.onerror = () => reject(new Error("missing"));
    audio.play().then(() => announce("rec", label)).catch(reject);
  });
}

/** Speak Chinese text with the browser's zh-CN voice. */
export function speak(text, { rate, gender, pitch } = {}) {
  return new Promise((resolve) => {
    if (!hasTTS()) {
      announce("none", "Trình duyệt không hỗ trợ đọc văn bản");
      resolve(false);
      return;
    }
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "zh-CN";
    const v = pickVoice(gender);
    if (v) u.voice = v;
    u.rate = rateNow(rate);
    if (pitch) u.pitch = pitch;
    u.onend = () => resolve(true);
    u.onerror = () => resolve(false);
    speechSynthesis.speak(u);
    announce("tts", v ? `Giọng máy: ${v.name}` : "Giọng máy (chưa có giọng zh-CN trên máy)");
  });
}

/** What will be used to pronounce a vocabulary word? */
export function wordSource(word) {
  const hanzi = [...word.zh].filter((c) => /\p{Script=Han}/u.test(c));
  if (hanzi.length === 1) {
    const s = parseSyllable(word.py);
    if (s.tone && D.syllableSet.has(s.file)) return { kind: "rec", url: `assets/audio/pinyin/${s.file}.mp3`, label: `Bản ghi người thật (âm tiết ${word.py})` };
  }
  if (D.audio.words[word.id]) return { kind: "rec", url: D.audio.words[word.id], label: "Bản ghi người thật (audio-cmn)" };
  return { kind: "tts" };
}

export const srcLabel = (word) => (wordSource(word).kind === "rec"
  ? `<span class="src rec" title="Bản ghi giọng người bản xứ">🎙️ Người thật</span>`
  : `<span class="src tts" title="Giọng đọc tổng hợp của trình duyệt">🤖 Giọng máy</span>`);

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** Pronounce a vocabulary word, optionally several times. */
export async function playWord(word, { rate, times = 1 } = {}) {
  stopAudio();
  const my = A.token;
  const src = wordSource(word);
  for (let i = 0; i < times && my === A.token; i++) {
    if (src.kind === "rec") {
      try { await playFile(src.url, { rate, label: src.label }); }
      catch { await speak(word.zh, { rate }); }
    } else {
      await speak(word.zh, { rate });
    }
    if (i < times - 1) await wait(700);
  }
}

export async function playText(text, opts = {}) {
  stopAudio();
  const my = A.token;
  const times = opts.times || 1;
  for (let i = 0; i < times && my === A.token; i++) {
    await speak(text, opts);
    if (i < times - 1) await wait(700);
  }
}

/** Play a recorded pinyin syllable such as "ma3". Returns false if no recording exists. */
export async function playSyllable(file, opts = {}) {
  stopAudio();
  if (!D.syllableSet.has(file)) { announce("none", `Chưa có bản ghi cho “${file}”`); return false; }
  try { await playFile(`assets/audio/pinyin/${file}.mp3`, { ...opts, label: `Bản ghi người thật (âm tiết ${file})` }); return true; }
  catch { return false; }
}

/** Play a sequence of [{text, gender}] lines; onLine(i) is called before each line. */
export async function playSequence(lines, onLine) {
  stopAudio();
  const my = A.token;
  for (let i = 0; i < lines.length; i++) {
    if (my !== A.token) return false;
    onLine?.(i);
    await speak(lines[i].text, { gender: lines[i].gender });
    await wait(450);
  }
  onLine?.(-1);
  return true;
}

export const isCancelled = (tokenAtStart) => tokenAtStart !== A.token;
export const currentToken = () => A.token;
