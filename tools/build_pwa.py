"""Prepare the installable/offline app (PWA).

Run after changing any app file (html, css, js, data, icons):
    python tools/build_pwa.py

- writes the app-shell file list and a content hash into sw.js, so installed apps update;
- writes data/offline-files.json: the assets the "Tải để học ngoại tuyến" button downloads.
"""
import hashlib, json, os, re, urllib.parse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
rel = lambda p: os.path.relpath(p, ROOT).replace(os.sep, "/")

def files(folder, exts):
    out = []
    for d, _, fs in os.walk(os.path.join(ROOT, folder)):
        out += [os.path.join(d, f) for f in fs if f.lower().endswith(exts)]
    return sorted(out)

# 1. Offline asset lists (core = words, pictures, strokes; pinyin = 1,632 syllable recordings)
groups = {
    "core": files("assets/audio/words", (".mp3",)) + files("assets/images/openmoji", (".svg",)) + files("assets/strokes", (".json",)),
    "pinyin": files("assets/audio/pinyin", (".mp3",)),
}
offline = {k: {"bytes": sum(os.path.getsize(p) for p in v), "files": [urllib.parse.quote(rel(p)) for p in v]} for k, v in groups.items()}
with open(os.path.join(ROOT, "data", "offline-files.json"), "w", encoding="utf-8") as f:
    json.dump(offline, f, ensure_ascii=False, separators=(",", ":"))

# 2. App shell
shell = ["index.html", "manifest.webmanifest"]
shell += [rel(p) for p in files("css", (".css",)) + files("js", (".js",)) + files("data", (".json",))]
shell += ["assets/vendor/hanzi-writer.min.js"] + [rel(p) for p in files("assets/icons", (".svg", ".png"))]
h = hashlib.sha256()
for p in shell:
    with open(os.path.join(ROOT, p), "rb") as f: h.update(p.encode() + f.read())
version = h.hexdigest()[:10]

sw_path = os.path.join(ROOT, "sw.js")
with open(sw_path, encoding="utf-8") as f: sw = f.read()
sw = re.sub(r'const VERSION = ".*?";', f'const VERSION = "{version}";', sw, count=1)
sw = re.sub(r"const SHELL_FILES = \[.*?\];", "const SHELL_FILES = " + json.dumps(["./"] + shell, ensure_ascii=False) + ";", sw, count=1, flags=re.S)
with open(sw_path, "w", encoding="utf-8", newline="\n") as f: f.write(sw)

print(f"sw.js version {version}: {len(shell)} shell files")
for k, v in offline.items(): print(f"offline {k}: {len(v['files'])} files, {v['bytes'] / 1e6:.1f} MB")
