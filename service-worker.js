// 登山天氣查詢 PWA service worker
// 版本號：改版時遞增，舊快取自動清除
const VERSION = "v12-20261221";
const SHELL_CACHE = `hike-shell-${VERSION}`;
const DATA_CACHE = `hike-data-${VERSION}`;
const SHELL = ["./", "./index.html", "./manifest.json", "./icons/icon.svg"];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(SHELL_CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => !k.endsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET") return;

  // 衛星雲圖／累積雨量（中央氣象署）：不快取，永遠即時
  if (url.hostname.endsWith("cwa.gov.tw")) return;

  // 天氣 API（Open-Meteo）：network-first，失敗回上次快取（頁面本身標示抓取時間）
  if (url.hostname.endsWith("open-meteo.com")) {
    e.respondWith(
      fetch(e.request)
        .then((res) => {
          const copy = res.clone();
          caches.open(DATA_CACHE).then((c) => c.put(e.request, copy));
          return res;
        })
        .catch(() => caches.match(e.request))
    );
    return;
  }

  // App 殼（同源）：stale-while-revalidate，先開舊殼、背景更新，下次開啟新版
  if (url.origin === self.location.origin) {
    e.respondWith(
      caches.match(e.request).then((cached) => {
        const network = fetch(e.request)
          .then((res) => {
            const copy = res.clone();
            caches.open(SHELL_CACHE).then((c) => c.put(e.request, copy));
            return res;
          })
          .catch(() => cached);
        return cached || network;
      })
    );
  }
});
