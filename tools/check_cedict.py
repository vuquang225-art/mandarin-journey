"""Cross-check headword pinyin in data/vocabulary.json against CC-CEDICT.

CC-CEDICT is NOT bundled with the app (it is only used as a validation reference).
Download it from https://www.mdbg.net/chinese/dictionary?page=cc-cedict and run:

    python tools/check_cedict.py path/to/cedict_ts.u8
"""
import json, re, sys, unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MARKS = {"̄": 1, "́": 2, "̌": 3, "̀": 4}

def to_numbered(py):
    """'nǚ'ér' -> ['nv3', 'er2'] using syllable segmentation from build_data."""
    sys.path.insert(0, str(ROOT / "tools"))
    from build_data import segment, strip_tones
    out = []
    for chunk in re.split(r"[\s'’]+", py.lower()):
        if not chunk:
            continue
        seg = segment(strip_tones(chunk))
        # walk original chunk to attach tones to syllables
        pos = 0
        nfd = unicodedata.normalize("NFD", chunk)
        letters, tones = [], []
        for ch in nfd:
            if ch in MARKS:
                tones[-1] = MARKS[ch]
            elif ch == "̈":
                letters[-1] = "v"
            else:
                letters.append(ch); tones.append(0)
        for s in seg:
            n = len(s)
            t = max(tones[pos:pos + n]) or 5
            out.append("".join(letters[pos:pos + n]) + str(t))
            pos += n
    return out

def main(path):
    ced = {}
    for line in open(path, encoding="utf-8"):
        if line.startswith("#"):
            continue
        m = re.match(r"(\S+) (\S+) \[([^\]]+)\]", line)
        if m:
            p = m.group(3).lower().replace("u:", "v").split()
            ced.setdefault(m.group(2), []).append(p)
    vocab = json.loads((ROOT / "data" / "vocabulary.json").read_text(encoding="utf-8"))
    problems = 0
    for w in vocab["words"]:
        mine = to_numbered(w["py"])
        entries = ced.get(w["zh"])
        if not entries:
            print(f"  (not in CEDICT as one entry) {w['zh']} {w['py']}")
            continue
        def norm(seq):  # treat neutral tone loosely: CEDICT marks some as 5, others keep citation tone
            return [s[:-1] for s in seq]
        exact = any(e == mine for e in entries)
        if exact:
            continue
        loose = any(norm(e) == norm(mine) and all(a == b or a.endswith("5") or b.endswith("5")
                    for a, b in zip(e, mine)) for e in entries)
        tag = "neutral-tone difference" if loose else "MISMATCH"
        if not loose:
            problems += 1
        print(f"  {tag}: {w['zh']} mine={' '.join(mine)} cedict={[' '.join(e) for e in entries]}")
    print(f"\n{len(vocab['words'])} words checked, {problems} real mismatches")

if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main(sys.argv[1])
