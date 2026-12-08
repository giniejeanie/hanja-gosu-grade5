/* 한자고수 서비스 워커
   - 앱 화면(같은 주소의 파일)은 "네트워크 우선, 느리거나 오프라인이면 캐시" → 새 버전이 올라가면 다음 접속 때 바로 반영
   - Apps Script 로 가는 요청(다른 주소)은 건드리지 않음 → 데이터는 항상 서버/앱의 로컬 저장소가 담당 */
const CACHE = "hanja-gosu-shell-v1";
const SHELL = ["./", "./index.html", "./manifest.json", "./config.js", "./icon.svg", "./icon-192.png", "./icon-512.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => Promise.all(SHELL.map((u) => c.add(u).catch(() => null))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  if (new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(networkFirst(req));
});

async function networkFirst(req) {
  const cache = await caches.open(CACHE);
  try {
    const res = await Promise.race([
      fetch(req),
      new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 4000)),
    ]);
    if (res && res.ok) cache.put(req, res.clone());
    return res;
  } catch (err) {
    const hit = (await cache.match(req, { ignoreSearch: true }))
      || (req.mode === "navigate" ? await cache.match("./index.html") : null);
    if (hit) return hit;
    throw err;
  }
}
