"""Build data/vocabulary.json from tools/vocab_source.txt and validate all lesson data.

Usage:  python tools/build_data.py          (build + validate)
        python tools/build_data.py --check  (validate only)

Validation performed:
  * every pinyin string uses only valid tone-marked vowels;
  * the number of pinyin syllables matches the number of Chinese characters
    (erhua 儿 = final "r");
  * every example sentence contains the headword (except a few particles);
  * every id referenced by lessons / dialogues / exercises exists.
"""
import json, re, sys, unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"

TONE_MARKS = {
    "ā": ("a", 1), "á": ("a", 2), "ǎ": ("a", 3), "à": ("a", 4),
    "ē": ("e", 1), "é": ("e", 2), "ě": ("e", 3), "è": ("e", 4),
    "ī": ("i", 1), "í": ("i", 2), "ǐ": ("i", 3), "ì": ("i", 4),
    "ō": ("o", 1), "ó": ("o", 2), "ǒ": ("o", 3), "ò": ("o", 4),
    "ū": ("u", 1), "ú": ("u", 2), "ǔ": ("u", 3), "ù": ("u", 4),
    "ǖ": ("ü", 1), "ǘ": ("ü", 2), "ǚ": ("ü", 3), "ǜ": ("ü", 4),
}

def load_syllables():
    names = (ROOT / "tools" / "pinyin_audio_files.txt").read_text().split()
    syl = set()
    for n in names:
        base = re.sub(r"\d$", "", n).replace("uu", "ü")
        syl.add(base)
    # syllables that exist in Mandarin but may be missing from the audio set
    syl.update({"r", "m", "n", "ng", "hm", "lo", "yo", "ê", "dei", "shei", "nei", "zhei"})
    return syl

SYL = load_syllables()

def strip_tones(s):
    out = []
    for ch in s:
        if ch in TONE_MARKS:
            out.append(TONE_MARKS[ch][0])
        else:
            out.append(ch)
    return "".join(out).lower()

def segment(word):
    """Split a toneless pinyin chunk into syllables (DP, longest-first)."""
    n = len(word)
    best = [None] * (n + 1)
    best[0] = []
    for i in range(n):
        if best[i] is None:
            continue
        for j in range(min(n, i + 6), i, -1):
            piece = word[i:j]
            if piece in SYL and (best[j] is None or len(best[j]) > len(best[i]) + 1):
                best[j] = best[i] + [piece]
    return best[n]

HAN = re.compile(r"[一-鿿〇]")

def count_syllables(py):
    total = 0
    for chunk in re.split(r"[\s'’\-—,.!?;:，。！？…()]+", py):
        if not chunk:
            continue
        t = strip_tones(chunk)
        seg = segment(t)
        if seg is None:
            return None, chunk
        total += len(seg)
    return total, None

def check_pair(zh, py, where, errors):
    py = py.lower()
    bad = [c for c in py if ord(c) > 127 and c not in TONE_MARKS and c not in "ü’—…，。！？" ]
    if bad:
        errors.append(f"{where}: unexpected characters in pinyin {bad!r}: {py}")
    n_han = len(HAN.findall(zh))
    n_syl, failed = count_syllables(py)
    if n_syl is None:
        errors.append(f"{where}: cannot segment pinyin chunk '{failed}' in: {py}")
    elif n_syl != n_han:
        errors.append(f"{where}: {n_han} characters but {n_syl} syllables: {zh} / {py}")

def build():
    src = (ROOT / "tools" / "vocab_source.txt").read_text(encoding="utf-8")
    cats, words = [], []
    cur = None
    for line in src.splitlines():
        line = line.strip()
        if not line or (line.startswith("#") and not line.startswith("## cat:")):
            continue
        if line.startswith("## cat:"):
            _, cid, name, icon = line.split(":", 3)
            cur = cid
            cats.append({"id": cid, "name": name, "icon": icon})
            continue
        parts = [p.strip() for p in line.split("|")]
        if len(parts) != 9:
            raise SystemExit(f"Bad line ({len(parts)} fields): {line}")
        wid, zh, py, vi, en, img, exzh, expy, exvi = parts
        words.append({
            "id": wid, "zh": zh, "py": py, "vi": vi, "en": en, "cat": cur, "img": img,
            "ex": {"zh": exzh, "py": expy, "vi": exvi},
        })
    # related vocabulary: neighbours in the same category
    by_cat = {}
    for w in words:
        by_cat.setdefault(w["cat"], []).append(w["id"])
    for w in words:
        ids = by_cat[w["cat"]]
        i = ids.index(w["id"])
        rel = [ids[(i + k) % len(ids)] for k in (1, 2, -1, -2)]
        w["related"] = [r for r in dict.fromkeys(rel) if r != w["id"]][:4]
    out = {"categories": cats, "words": words}
    (DATA / "vocabulary.json").write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"Wrote {len(words)} words in {len(cats)} categories")

PARTICLE_OK = {"ma", "ne", "le", "de", "ge", "bu", "yi", "mei", "liang", "kou", "dian", "hao", "nian", "yue", "xingqi"}

def validate():
    errors = []
    vocab = json.loads((DATA / "vocabulary.json").read_text(encoding="utf-8"))
    ids = set()
    for w in vocab["words"]:
        if w["id"] in ids:
            errors.append(f"duplicate id {w['id']}")
        ids.add(w["id"])
        check_pair(w["zh"], w["py"], f"word {w['id']}", errors)
        check_pair(w["ex"]["zh"], w["ex"]["py"], f"example {w['id']}", errors)
        if w["zh"] not in w["ex"]["zh"] and w["id"] not in PARTICLE_OK:
            # allow measure words/numbers appearing in compounds
            if not all(c in w["ex"]["zh"] for c in w["zh"]):
                errors.append(f"example of {w['id']} does not contain {w['zh']}")
    n_ex = len(vocab["words"])

    cur = json.loads((DATA / "curriculum.json").read_text(encoding="utf-8"))
    lesson_ids = set()
    dlg = json.loads((DATA / "dialogues.json").read_text(encoding="utf-8"))
    dlg_ids = {d["id"] for d in dlg["dialogues"]}
    gram = json.loads((DATA / "grammar.json").read_text(encoding="utf-8"))
    gram_ids = {g["id"] for g in gram["points"]}
    for lv in cur["levels"]:
        for ls in lv["lessons"]:
            lesson_ids.add(ls["id"])
            for v in ls.get("vocab", []):
                if v not in ids:
                    errors.append(f"lesson {ls['id']}: unknown word {v}")
            for s in ls.get("sentences", []):
                check_pair(s["zh"], s["py"], f"lesson {ls['id']} sentence", errors)
            if ls.get("dialogue") and ls["dialogue"] not in dlg_ids:
                errors.append(f"lesson {ls['id']}: unknown dialogue {ls['dialogue']}")
            for g in ls.get("grammar", []):
                if g not in gram_ids:
                    errors.append(f"lesson {ls['id']}: unknown grammar {g}")
    for d in dlg["dialogues"]:
        for i, line in enumerate(d["lines"]):
            check_pair(line["zh"], line["py"], f"dialogue {d['id']} line {i+1}", errors)
        for v in d.get("vocab", []):
            if v not in ids:
                errors.append(f"dialogue {d['id']}: unknown word {v}")
    for g in gram["points"]:
        for e in g["examples"]:
            check_pair(e["zh"], e["py"], f"grammar {g['id']}", errors)
    ex = json.loads((DATA / "exercises.json").read_text(encoding="utf-8"))
    for s in ex["sentenceBuilder"]:
        check_pair(s["zh"], s["py"], f"sentenceBuilder {s['id']}", errors)
        if "".join(s["tokens"]) != re.sub(r"[。？！，]", "", s["zh"]):
            errors.append(f"sentenceBuilder {s['id']}: tokens do not rebuild sentence")
    for q in ex["lessonQuiz"]:
        if q["lesson"] not in lesson_ids:
            errors.append(f"lessonQuiz: unknown lesson {q['lesson']}")
        if q["answer"] not in q["options"]:
            errors.append(f"lessonQuiz {q['lesson']}: answer not in options: {q['q']}")
    ch = json.loads((DATA / "characters.json").read_text(encoding="utf-8"))
    for c in ch["characters"]:
        for wid in c.get("words", []):
            if wid not in ids:
                errors.append(f"character {c['char']}: unknown word {wid}")
    n_dlg_lines = sum(len(d["lines"]) for d in dlg["dialogues"])
    print(f"Validated {n_ex} words / {n_ex} example sentences, {len(lesson_ids)} lessons, "
          f"{len(dlg_ids)} dialogues ({n_dlg_lines} lines), {len(gram_ids)} grammar points, "
          f"{len(ex['sentenceBuilder'])} sentence-builder items, {len(ch['characters'])} characters")
    if errors:
        print(f"\n{len(errors)} PROBLEM(S):")
        for e in errors:
            print(" -", e)
        sys.exit(1)
    print("All data checks passed.")

if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    if "--check" not in sys.argv:
        build()
    if (DATA / "curriculum.json").exists():
        validate()
