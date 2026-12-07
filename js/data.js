// Loads every JSON data file once and builds lookup indexes.

const FILES = ["curriculum", "vocabulary", "pinyin", "grammar", "dialogues", "exercises", "characters", "audio-manifest"];

export const D = {
  levels: [], lessons: [], lessonById: {}, words: [], wordById: {}, categories: [], catById: {},
  grammar: {}, dialogues: [], dialogueById: {}, pinyin: null, exercises: null, characters: null, audio: { words: {}, syllables: [] },
  syllableSet: new Set(),
};

export async function loadData() {
  const results = await Promise.all(FILES.map(async (f) => {
    const res = await fetch(`data/${f}.json`, { cache: "no-cache" });
    if (!res.ok) throw new Error(`Không tải được data/${f}.json (${res.status})`);
    return res.json();
  }));
  const [cur, voc, pin, gram, dlg, ex, chars, audio] = results;

  D.levels = cur.levels;
  D.lessons = [];
  for (const lv of cur.levels) {
    for (const ls of lv.lessons) {
      ls.level = lv.id;
      ls.index = D.lessons.length;
      D.lessons.push(ls);
      D.lessonById[ls.id] = ls;
    }
  }
  D.categories = voc.categories;
  D.categories.forEach((c) => (D.catById[c.id] = c));
  D.words = voc.words;
  D.words.forEach((w) => (D.wordById[w.id] = w));
  D.pinyin = pin;
  gram.points.forEach((g) => (D.grammar[g.id] = g));
  D.dialogues = dlg.dialogues;
  D.dialogues.forEach((d) => (D.dialogueById[d.id] = d));
  D.exercises = ex;
  D.characters = chars;
  D.audio = audio;
  D.syllableSet = new Set(audio.syllables);
  return D;
}

/** Every example sentence in the app (word examples, lesson sentences, dialogue lines). */
export function allSentences() {
  const out = [];
  for (const w of D.words) out.push({ ...w.ex, src: `Ví dụ: ${w.zh}`, wordId: w.id });
  for (const l of D.lessons) for (const s of l.sentences || []) out.push({ ...s, src: l.title });
  for (const d of D.dialogues) for (const s of d.lines) out.push({ zh: s.zh, py: s.py, vi: s.vi, src: d.title });
  const seen = new Set();
  return out.filter((s) => (seen.has(s.zh) ? false : seen.add(s.zh)));
}
