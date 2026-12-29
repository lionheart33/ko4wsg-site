#!/usr/bin/env python3
"""Safe edits on a COPY.  Usage: python3 ko_fix.py index.html  ->  writes ./ko_fixed/"""
import sys, re, hashlib, pathlib, json
if len(sys.argv) != 2: sys.exit(__doc__)
src = pathlib.Path(sys.argv[1]); html = src.read_text(encoding="utf-8")
out = pathlib.Path("ko_fixed"); out.mkdir(exist_ok=True)

def sub(old, new, label):
    global html
    n = html.count(old)
    html = html.replace(old, new)
    print(f"{'FIXED' if n else 'NOT FOUND (edit by hand)'}: {label} ({n})")

sub("https://www.wcars.org/", "https://wcars-club.org/", "WCARS link")
for a in ("Radio/scanner → Headlamp → Phone SMS → Medical gear",
          "Radio/scanner &rarr; Headlamp &rarr; Phone SMS &rarr; Medical gear"):
    if a in html:
        sub(a, "Life-support medical gear → Radio/scanner → Light → Phone SMS", "power priority"); break
else: print("NOT FOUND (edit by hand): power priority. Medical gear goes FIRST.")

if "serviceWorker" not in html and "</body>" in html:
    sub("</body>", "<script>if('serviceWorker' in navigator && location.protocol==='https:')"
        "{navigator.serviceWorker.register('./sw.js').catch(()=>{})}</script>\n</body>", "register service worker")
if 'rel="manifest"' not in html:
    sub("</head>", '<link rel="manifest" href="./manifest.webmanifest">\n</head>', "link manifest")
(out/"index.html").write_text(html, encoding="utf-8")
ver = hashlib.sha256(html.encode()).hexdigest()[:10]
(out/"sw.js").write_text(f"""const C='ko4wsg-{ver}';
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(['./','./index.html','./manifest.webmanifest'])).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('ko4wsg-')&&n!==C).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{{if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
e.respondWith(fetch(e.request).then(r=>{{if(r.ok){{const x=r.clone();caches.open(C).then(c=>c.put(e.request,x))}}return r}}).catch(()=>caches.match(e.request).then(m=>m||caches.match('./index.html'))))}});
""", encoding="utf-8")
(out/"manifest.webmanifest").write_text(json.dumps({"name":"KO4WSG The Cozy House","short_name":"Cozy House",
  "start_url":"./","display":"standalone","background_color":"#0f111c","theme_color":"#0f111c"}, indent=2))
print("Wrote ko_fixed/. Test it, then upload all three files together.")
