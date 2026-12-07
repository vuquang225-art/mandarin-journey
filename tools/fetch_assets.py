"""Download the open-licensed assets used by the app (run once; results are committed).

  * Pinyin syllable recordings — davinfifield/mp3-chinese-pinyin-sound (Unlicense / public domain)
  * Word recordings — hugolpz/audio-cmn, speaker Yue Tan, Shtooka project (CC BY-SA 3.0)
  * Illustrations — OpenMoji (CC BY-SA 4.0)
  * Stroke-order data — hanzi-writer-data (Arphic Public License, from Make Me a Hanzi)
  * Hanzi Writer library (MIT)

Usage: python tools/fetch_assets.py
Writes assets/... and data/audio-manifest.json (which words have a human recording).
"""
import json, sys, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
A = ROOT / "assets"
UA = {"User-Agent": "mandarin-journey-asset-fetcher"}

def get(url):
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30) as r:
            return r.read()
    except Exception:
        return None

def save(url, dest):
    if dest.exists() and dest.stat().st_size > 0:
        return True
    data = get(url)
    if not data:
        return False
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_bytes(data)
    return True

def pool(jobs):
    with ThreadPoolExecutor(16) as ex:
        return list(ex.map(lambda j: save(*j), jobs))

def main():
    vocab = json.loads((ROOT / "data/vocabulary.json").read_text(encoding="utf-8"))
    chars = json.loads((ROOT / "data/characters.json").read_text(encoding="utf-8"))

    # 1. Pinyin syllables (full set, ~1600 short files)
    names = (ROOT / "tools/pinyin_audio_files.txt").read_text().split()
    base = "https://raw.githubusercontent.com/davinfifield/mp3-chinese-pinyin-sound/master/mp3/"
    ok = pool([(base + n + ".mp3", A / "audio/pinyin" / (n + ".mp3")) for n in names])
    syllables = sorted(n for n, good in zip(names, ok) if good)
    print(f"pinyin syllables: {len(syllables)}/{len(names)}")

    # 2. Word recordings (human voice)
    base = "https://raw.githubusercontent.com/hugolpz/audio-cmn/master/64k/hsk/cmn-"
    words = {w["id"]: w["zh"] for w in vocab["words"]}
    uniq = sorted(set(words.values()))
    ok = pool([(base + urllib.parse.quote(z) + ".mp3", A / "audio/words" / (z + ".mp3")) for z in uniq])
    have = {z for z, good in zip(uniq, ok) if good}
    print(f"word recordings: {len(have)}/{len(uniq)}")

    manifest = {"words": {wid: f"assets/audio/words/{z}.mp3" for wid, z in words.items() if z in have},
                "syllables": syllables}
    (ROOT / "data/audio-manifest.json").write_text(json.dumps(manifest, ensure_ascii=False), encoding="utf-8")

    # 3. OpenMoji illustrations
    def code(e):
        return "-".join(f"{ord(c):04X}" for c in e if ord(c) != 0xFE0F)
    emojis = sorted({w["img"] for w in vocab["words"]} | {c["icon"] for c in vocab["categories"]})
    base = "https://raw.githubusercontent.com/hfg-gmuend/openmoji/master/color/svg/"
    ok = pool([(base + code(e) + ".svg", A / "images/openmoji" / (code(e) + ".svg")) for e in emojis])
    missing = [e for e, good in zip(emojis, ok) if not good]
    # retry keeping FE0F for sequences that need it
    for e in missing[:]:
        c2 = "-".join(f"{ord(c):04X}" for c in e)
        if save(base + c2 + ".svg", A / "images/openmoji" / (code(e) + ".svg")):
            missing.remove(e)
    print(f"openmoji: {len(emojis) - len(missing)}/{len(emojis)} missing={missing}")

    # 4. Hanzi Writer + stroke data for every character used in vocabulary and characters.json
    save("https://cdn.jsdelivr.net/npm/hanzi-writer@3.7.3/dist/hanzi-writer.min.js", A / "vendor/hanzi-writer.min.js")
    hz = sorted({c for w in vocab["words"] for c in w["zh"] if "一" <= c <= "鿿"} | {c["char"] for c in chars["characters"]})
    base = "https://cdn.jsdelivr.net/npm/hanzi-writer-data@2.0.1/"
    ok = pool([(base + urllib.parse.quote(c) + ".json", A / "strokes" / (c + ".json")) for c in hz])
    print(f"stroke data: {sum(ok)}/{len(hz)}")

if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main()
