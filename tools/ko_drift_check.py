import re
from pathlib import Path

repo = Path(__file__).resolve().parent.parent
idx = repo / "index.html"
base = repo / "baselines" / "locked.html"
cname = repo / "CNAME"

assert cname.exists() and cname.read_text(encoding="utf-8").strip() == "ko4wsg.com", "DRIFT: CNAME changed"
assert idx.exists(), "DRIFT: index.html missing"
txt = idx.read_text(encoding="utf-8", errors="ignore")

has_quote = any(k in txt for k in ("quote-line", "p-quote", "postcard"))
has_gaz = any(k in txt for k in ("classifieds-broadsheet", "classified", "gazette"))
assert has_quote and has_gaz, f"DRIFT: missing markers quote={has_quote} gaz={has_gaz}"

# Only flag rendered HTML <a>/<iframe> YouTube tags that lack a nearby internet gate
tag_pat = re.compile(r'<(?:a|iframe)\b[^>]*?(?:youtube\.com|youtu\.be)[^>]*>', re.I)
for m in tag_pat.finditer(txt):
    ctx = txt[max(0, m.start() - 280):m.end() + 120]
    assert "data-requires-internet" in ctx or "requiresInternet" in ctx, f"DRIFT: ungated YouTube tag {m.group(0)}"

if base.exists():
    ratio = idx.stat().st_size / max(1, base.stat().st_size)
    assert ratio >= 0.75, f"DRIFT: index.html shrank to {ratio:.0%} of locked baseline"
    print(f"OK: size ratio {ratio:.0%} vs baseline, markers intact, CNAME locked")
else:
    print("OK: markers intact, CNAME locked (no baselines/locked.html yet)")
