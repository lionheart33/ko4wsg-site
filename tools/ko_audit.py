#!/usr/bin/env python3
"""Read-only audit of ko4wsg.com.  Usage: python3 ko_audit.py [URL or local.html]"""
import re, sys, collections, urllib.request
from html.parser import HTMLParser
from urllib.parse import urljoin

SRC = sys.argv[1] if len(sys.argv) > 1 else "https://ko4wsg.com/"
UA = {"User-Agent": "Mozilla/5.0 (ko_audit)"}

def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=20) as r:
        return r.status, dict(r.headers), r.read()

def say(level, msg): print(f"[{level:5}] {msg}")

class P(HTMLParser):
    def __init__(s):
        super().__init__(); s.ids=[]; s.links=[]; s.loads=[]; s.hashes=[]; s.fields=[]; s.labels=set(); s.noalt=0; s.depth=0
    def handle_starttag(s, tag, attrs):
        a = dict(attrs)
        if a.get("id"): s.ids.append(a["id"])
        if tag == "label":
            s.depth += 1
            if a.get("for"): s.labels.add(a["for"])
        h = a.get("href") or ""
        if tag == "a" and h.startswith("http"): s.links.append(h)
        if tag == "a" and h.startswith("#") and len(h) > 1: s.hashes.append(h[1:])
        if tag in ("script","img","iframe","audio","video","source") and a.get("src"): s.loads.append(a["src"])
        if tag == "link" and h and a.get("rel") in ("stylesheet","preload","preconnect","manifest","icon"): s.loads.append(h)
        if tag == "img" and "alt" not in a: s.noalt += 1
        if tag in ("input","select","textarea") and a.get("type") not in ("hidden","submit","button"):
            named = s.depth or a.get("aria-label") or a.get("aria-labelledby") or a.get("title")
            if not named: s.fields.append(a.get("id") or a.get("name") or f"<{tag}>")
    def handle_endtag(s, tag):
        if tag == "label" and s.depth: s.depth -= 1

is_web = SRC.startswith("http")
if is_web:
    status, headers, body = get(SRC)
    h = {k.lower(): v for k, v in headers.items()}
    say("INFO", f"HTTP {status}, {len(body)/1024:.0f} KB")
    for k in ("content-security-policy","strict-transport-security","x-content-type-options","referrer-policy","cache-control"):
        say("OK" if k in h else "WARN", f"header {k}: {h.get(k,'missing')[:90]}")
else:
    body = open(SRC, "rb").read()
text = body.decode("utf-8", "replace")
p = P(); p.feed(text)

for i, n in collections.Counter(p.ids).items():
    if n > 1: say("BUG", f"duplicate id '{i}' x{n}")
missing = sorted(set(p.hashes) - set(p.ids))
if missing: say("CHECK", f"#links with no matching id (fine if JS routes them): {missing}")
loose = [f for f in p.fields if f not in p.labels]
if loose: say("BUG", f"form fields with no label: {loose}")
if p.noalt: say("BUG", f"{p.noalt} image(s) without alt")
ext = [u for u in p.loads if u.startswith(("http","//"))]
say("BUG" if ext else "OK", f"third-party loads: {ext or 'none found in markup'}")

checks = [
 ("BUG",  r"www\.wcars\.org", "old WCARS domain; club lists wcars-club.org"),
 ("CHECK",r"google-analytics|googletagmanager|fonts\.googleapis|plausible|hotjar", "conflicts with zero-tracker claim"),
 ("CHECK",r"innerHTML|insertAdjacentHTML|document\.write", "if posts/imports reach this unescaped = script injection"),
 ("CHECK",r"001428", "hard-coded counter? must be a real number or removed"),
 ("CHECK",r"MON DEC 28", "hard-coded date? should be set by JS"),
 ("CHECK",r"\beval\(|new Function", "dynamic code execution"),
]
for lvl, rx, why in checks:
    n = len(re.findall(rx, text, re.I))
    if n: say(lvl, f"{n}x /{rx}/ : {why}")
for rx, why in [(r"serviceWorker","no service worker: the hosted URL will not reliably open offline"),
                (r'rel=["\']manifest',"no manifest: not installable"),
                (r"try\s*\{[^}]{0,200}localStorage","localStorage not obviously wrapped in try/catch"),
                (r"@media\s+print","no print stylesheet")]:
    if not re.search(rx, text): say("WARN", why)

if is_web:
    for u in sorted(set(p.links)):
        try: say("OK", f"link {get(u)[0]} {u}")
        except Exception as e: say("CHECK", f"link failed: {u} ({e})")
    for f in ("robots.txt","sitemap.xml","favicon.ico","sw.js","manifest.webmanifest"):
        try: say("INFO", f"/{f}: {get(urljoin(SRC,f))[0]}")
        except Exception as e: say("WARN", f"/{f}: {e}")
