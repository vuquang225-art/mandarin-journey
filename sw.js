// Mandarin Journey service worker — makes the site installable and usable offline.
// VERSION and SHELL_FILES are rewritten by tools/build_pwa.py; run it after changing app files.
const VERSION = "47286c9fd6";
const SHELL_FILES = ["./", "index.html", "manifest.webmanifest", "css/lessons.css", "css/main.css", "css/responsive.css", "js/about.js", "js/app.js", "js/audio.js", "js/characters.js", "js/data.js", "js/dialogues.js", "js/games.js", "js/home.js", "js/lessons.js", "js/listening.js", "js/navigation.js", "js/progress.js", "js/pronunciation.js", "js/pwa.js", "js/quiz.js", "js/review.js", "js/speaking.js", "js/ui.js", "js/vocab.js", "data/audio-manifest.json", "data/characters.json", "data/curriculum.json", "data/dialogues.json", "data/exercises.json", "data/grammar.json", "data/offline-files.json", "data/pinyin.json", "data/vocabulary.json", "assets/vendor/hanzi-writer.min.js", "assets/icons/apple-touch-icon.png", "assets/icons/favicon.svg", "assets/icons/icon-192.png", "assets/icons/icon-512.png", "assets/icons/maskable-512.png"];

const SHELL = `mj-shell-${VERSION}`;
const ASSETS = "mj-assets-v1"; // audio, images, stroke data: never change, kept across versions
const BASE = new URL("./", self.location).href;

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(SHELL_FILES.map((f) => new Request(BASE + f, { cache: "reload" })))).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("mj-shell-") && k !== SHELL).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (e) => { if (e.data === "skipWaiting") self.skipWaiting(); });

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || !req.url.startsWith(BASE)) return;
  const path = req.url.slice(BASE.length).split(/[?#]/)[0];
  if (/^assets\/(audio|images|strokes)\//.test(path)) e.respondWith(assetFirst(req));
  else e.respondWith(shellNetworkFirst(req));
});

/** App code and lesson data: fresh from the network when online (3 s limit), cached copy otherwise. */
async function shellNetworkFirst(req) {
  const cache = await caches.open(SHELL);
  const key = req.mode === "navigate" ? BASE + "index.html" : req.url.split("#")[0];
  try {
    const res = await Promise.race([fetch(req), new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 3000))]);
    if (res.ok) cache.put(key, res.clone());
    return res;
  } catch {
    const hit = (await cache.match(key, { ignoreSearch: true })) || (await caches.match(key, { ignoreSearch: true }));
    if (hit) return hit;
    return new Response("Ngoại tuyến — chưa có dữ liệu này trong bộ nhớ máy.", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
}

/** Recordings, pictures and stroke data: cache first; stored the first time they are used. */
async function assetFirst(req) {
  const cache = await caches.open(ASSETS);
  const url = req.url.split("#")[0];
  let res = await cache.match(url);
  if (!res) {
    try {
      const net = await fetch(url); // full file, without the Range header, so it can be cached
      if (!net.ok) return net;
      await cache.put(url, net.clone());
      res = net;
    } catch {
      return new Response("", { status: 504 });
    }
  }
  return withRange(req, res);
}

// <audio> (especially Safari on iPhone) asks for byte ranges and needs a 206 answer.
async function withRange(req, res) {
  const range = req.headers.get("range");
  if (!range) return res;
  const m = /bytes=(\d*)-(\d*)/.exec(range);
  if (!m) return res;
  const buf = await res.arrayBuffer();
  const size = buf.byteLength;
  const start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
  const end = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
  if (start >= size) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
  return new Response(buf.slice(start, end + 1), {
    status: 206,
    headers: {
      "Content-Type": res.headers.get("Content-Type") || "audio/mpeg",
      "Content-Range": `bytes ${start}-${end}/${size}`,
      "Content-Length": String(end - start + 1),
      "Accept-Ranges": "bytes",
    },
  });
}
