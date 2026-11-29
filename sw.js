/* Folio offline worker: keeps the app and its reading engines on the device. */
const VERSION = 'folio-2d3f3033bb';
const FILES = ["./", "index.html", "manifest.webmanifest", "lib/jszip.min.js", "lib/pdf.min.js", "lib/pdf.worker.min.js", "icons/apple-180.png", "icons/icon-192.png", "icons/icon-512.png", "icons/maskable-512.png", "lib/standard_fonts/FoxitDingbats.pfb", "lib/standard_fonts/FoxitFixed.pfb", "lib/standard_fonts/FoxitFixedBold.pfb", "lib/standard_fonts/FoxitFixedBoldItalic.pfb", "lib/standard_fonts/FoxitFixedItalic.pfb", "lib/standard_fonts/FoxitSerif.pfb", "lib/standard_fonts/FoxitSerifBold.pfb", "lib/standard_fonts/FoxitSerifBoldItalic.pfb", "lib/standard_fonts/FoxitSerifItalic.pfb", "lib/standard_fonts/FoxitSymbol.pfb", "lib/standard_fonts/LiberationSans-Bold.ttf", "lib/standard_fonts/LiberationSans-BoldItalic.ttf", "lib/standard_fonts/LiberationSans-Italic.ttf", "lib/standard_fonts/LiberationSans-Regular.ttf", "lib/wasm/jbig2.wasm", "lib/wasm/jbig2_nowasm_fallback.js", "lib/wasm/openjpeg.wasm", "lib/wasm/openjpeg_nowasm_fallback.js", "lib/wasm/qcms_bg.wasm"];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('folio-') && k !== VERSION && k !== 'folio-share' && k !== 'folio-fonts').map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const req = e.request; const url = new URL(req.url);
  if (req.method === 'POST' && url.pathname.endsWith('/share')) {
    e.respondWith((async () => {
      try { const fd = await req.formData(); const c = await caches.open('folio-share'); let i = 0;
        for (const f of fd.getAll('file')) { if (!f || !f.size) continue; await c.put(new Request('./shared/' + Date.now() + '-' + (i++)), new Response(f, { headers: { 'content-type': f.type || 'application/octet-stream', 'x-name': encodeURIComponent(f.name || 'shared-file') } })); }
      } catch (err) { }
      return Response.redirect(new URL('./?share=1', self.registration.scope).href, 303);
    })()); return;
  }
  if (req.method !== 'GET') return;
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.open('folio-fonts').then(async c => { const hit = await c.match(req); const net = fetch(req).then(r => { if (r && (r.ok || r.type === 'opaque')) c.put(req, r.clone()); return r; }).catch(() => hit); return hit || net; })); return;
  }
  if (url.origin !== location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith((async () => {
      try { const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 3500); const res = await fetch(req, { cache: 'no-store', signal: ctl.signal }); clearTimeout(t); if (res.ok) { const c = await caches.open(VERSION); c.put('index.html', res.clone()); } return res; }
      catch { return (await caches.match('index.html', { ignoreSearch: true })) || Response.error(); }
    })()); return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(r => r || fetch(req).then(res => { if (res.ok) { const cp = res.clone(); caches.open(VERSION).then(c => c.put(req, cp)); } return res; })));
});
