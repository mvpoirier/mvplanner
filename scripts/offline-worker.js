// Service worker for the website: keeps a copy of the page so it opens without internet.
// vite.config.ts fills in the build and the file list and writes this to dist/sw.js.
//
// - The page itself: from the site first, the saved copy only when the site can't be reached.
// - Its files (their names change with every version): from the copy first.
// - Nothing else is touched, and nothing about the user's plans is ever stored here.

const BUILD = '__BUILD__';
const FILES = __FILES__;
const PREFIX = 'mvplanner-offline-';
const CACHE = PREFIX + BUILD;
const SCOPE = new URL(self.registration.scope);
const PAGE = SCOPE.href;
/** Slow school Wi-Fi: after this long, open the saved copy instead. */
const PAGE_WAIT = 5000;

async function save() {
  const cache = await caches.open(CACHE);
  // The page first, and only if it is this build: just after a release the site can still send the old one
  const page = await fetch(PAGE, { cache: 'reload' });
  if (!page.ok || !(await page.clone().text()).includes(BUILD)) throw new Error('The page is not this build yet');
  await Promise.all(
    FILES.map(async (file) => {
      const url = new URL(file, PAGE).href;
      // A file with a hash in its name never changes: take it from the last copy instead of downloading it again
      const old = file.startsWith('assets/') ? await caches.match(url) : undefined;
      const res = old ?? (await fetch(url, { cache: 'reload' }));
      if (!res.ok) throw new Error(`${file}: ${res.status}`);
      await cache.put(url, res);
    }),
  );
  await cache.put(PAGE, page); // last, so a half-saved copy is never opened
}

self.addEventListener('install', (e) => {
  e.waitUntil(
    save().catch(async (err) => {
      await caches.delete(CACHE);
      throw err; // the browser keeps the copy it has and tries again later
    }),
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    (async () => {
      // Keep the copy before this one: a tab still on that version may need its files
      const old = (await caches.keys()).filter((k) => k.startsWith(PREFIX) && k !== CACHE);
      await Promise.all(old.slice(0, -1).map((k) => caches.delete(k)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('message', (e) => {
  if (e.data?.type === 'build') e.ports[0]?.postMessage(BUILD);
  if (e.data?.type === 'use') void self.skipWaiting();
});

async function openPage(request) {
  const saved = async () => (await caches.open(CACHE)).match(PAGE);
  const site = fetch(request);
  site.catch(() => undefined);
  try {
    const res = await Promise.race([
      site,
      new Promise((_, no) => setTimeout(() => no(new Error('slow')), PAGE_WAIT)),
    ]);
    return res.status >= 500 ? ((await saved()) ?? res) : res;
  } catch {
    return (await saved()) ?? site;
  }
}

async function openFile(request) {
  const own = await (await caches.open(CACHE)).match(request);
  if (own) return own;
  for (const key of await caches.keys()) {
    if (!key.startsWith(PREFIX)) continue; // other apps on this address have their own
    const hit = await (await caches.open(key)).match(request);
    if (hit) return hit;
  }
  return fetch(request);
}

const KNOWN = new Set(FILES.map((f) => new URL(f, PAGE).href));

self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== SCOPE.origin || !url.pathname.startsWith(SCOPE.pathname)) return;
  const path = url.pathname.slice(SCOPE.pathname.length);
  if (request.mode === 'navigate') {
    if (path === '' || path === 'index.html') e.respondWith(openPage(request));
  } else if (path.startsWith('assets/') || KNOWN.has(url.origin + url.pathname)) e.respondWith(openFile(request));
});
