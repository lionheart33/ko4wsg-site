#!/usr/bin/env python3
"""Build index.html + auto-stamped sw.js from src/ and run the 10-second gate."""

import hashlib
import json
import pathlib
import re
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / "src"
INDEX = ROOT / "index.html"
SW = ROOT / "sw.js"
CNAME = ROOT / "CNAME"
AUDIT = ROOT / "tools" / "ko_audit.py"

FORBIDDEN_RE = re.compile(
    r'(<script[^>]+src=["\']https?://|<link[^>]+href=["\']https?://|fonts\.googleapis\.com|cdn\.jsdelivr|unpkg\.com|googletagmanager)',
    re.IGNORECASE,
)


def fail(msg: str) -> None:
    print(f"[STOP-SHIP] {msg}", file=sys.stderr)
    sys.exit(1)


def run_gate() -> None:
    # 1. CNAME lock (11 bytes)
    if not CNAME.exists():
        fail("CNAME is missing.")
    cname_size = CNAME.stat().st_size
    if cname_size != 11:
        fail(f"CNAME size is {cname_size} bytes (expected 11).")

    # 2. Validate pack.json if present
    pack = SRC / "content" / "pack.json"
    if pack.exists():
        try:
            json.loads(pack.read_text(encoding="utf-8"))
        except json.JSONDecodeError as e:
            fail(f"src/content/pack.json is invalid JSON: {e}")

    # 3. Check index.html for zero external trackers/CDNs/fonts
    if not INDEX.exists():
        fail("index.html is missing.")
    html = INDEX.read_text(encoding="utf-8")
    hit = FORBIDDEN_RE.search(html)
    if hit:
        fail(f"Forbidden external dependency found in index.html: {hit.group(0)}")

    # 4. Run tools/ko_audit.py if present
    if AUDIT.exists():
        res = subprocess.run([sys.executable, str(AUDIT), str(INDEX)])
        if res.returncode != 0:
            fail("tools/ko_audit.py reported errors.")

    print("[GATE PASS] CNAME=11B, JSON valid, zero external loads, audit clean.")


def build() -> None:
    template_path = SRC / "template.html"
    pack_path = SRC / "content" / "pack.json"
    css_files = [
        SRC / "skin" / "tokens.css",
        SRC / "skin" / "rooms.css",
        SRC / "skin" / "griddown.css",
    ]
    js_files = [
        SRC / "app" / "storage.js",
        SRC / "app" / "nav.js",
        SRC / "app" / "postcard.js",
        SRC / "app" / "radio.js",
    ]

    missing = [p for p in [template_path, pack_path, *css_files, *js_files] if not p.exists()]
    if missing:
        rel = ", ".join(str(p.relative_to(ROOT)) for p in missing)
        fail(f"Build aborted — missing source files: {rel}")

    pack_raw = pack_path.read_text(encoding="utf-8")
    json.loads(pack_raw)  # Validate before writing anything

    css_bundle = "\n\n".join(p.read_text(encoding="utf-8") for p in css_files)
    js_bundle = "\n\n".join(p.read_text(encoding="utf-8") for p in js_files)

    html = template_path.read_text(encoding="utf-8")
    html = html.replace("/*__STYLES__*/", css_bundle)
    html = html.replace("/*__PACK_JSON__*/", pack_raw)
    html = html.replace("/*__SCRIPTS__*/", js_bundle)

    banner = "<!-- GENERATED FILE — DO NOT EDIT DIRECTLY. Edit src/ and run python3 scripts/build.py -->\n"
    if not html.startswith("<!-- GENERATED FILE"):
        html = banner + html

    INDEX.write_text(html, encoding="utf-8")

    pack_obj = json.loads(pack_raw) if "pack_raw" in locals() else json.loads(PACK.read_text(encoding="utf-8"))
    for req in ("schema", "site", "rooms", "themes", "frequencies", "compass", "compat"):
        if req not in pack_obj:
            raise SystemExit(f"[STOP] pack.json missing required field: {req}")

    digest = hashlib.sha256(html.encode("utf-8")).hexdigest()[:8]
    sw_code = f"""// GENERATED FILE — DO NOT EDIT DIRECTLY (build {digest})
const CACHE_NAME = 'lp-{digest}';
const ASSETS = ['./', './index.html', './manifest.webmanifest'];

self.addEventListener('install', (e) => {{
  e.waitUntil(caches.open(CACHE_NAME).then((c) => c.addAll(ASSETS)));
  self.skipWaiting();
}});

self.addEventListener('activate', (e) => {{
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
}});

self.addEventListener('fetch', (e) => {{
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request, {{ ignoreSearch: true }}).then((hit) => hit || fetch(e.request)));
}});
"""
    SW.write_text(sw_code, encoding="utf-8")
    print(f"[BUILT] index.html + sw.js (cache lp-{digest})")
    run_gate()


if __name__ == "__main__":
    if "--check-only" in sys.argv:
        run_gate()
    else:
        build()
