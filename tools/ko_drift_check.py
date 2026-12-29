import re, sys
from pathlib import Path

repo = Path(__file__).resolve().parent.parent
idx = repo / "index.html"
base = repo / "baselines" / "locked.html"
cname = repo / "CNAME"

assert cname.exists() and cname.read_text().strip() == "ko4wsg.com", "DRIFT: CNAME changed"
assert idx.exists(), "DRIFT: index.html missing"
txt = idx.read_text(encoding="utf-8", errors="ignore")

required = ["quote-line", "classifieds-broadsheet", "data-requires-internet"]
missing = [k for k in required if k not in txt]
assert not missing, f"DRIFT: missing markers {missing}"

for m in re.finditer(r'https?://(?:www\.)?(?:youtube\.com|youtu\.be)/[^\s"\'<>]+', txt):
    ctx = txt[max(0, m.start() - 240):m.end() + 120]
    assert "data-requires-internet" in ctx, f"DRIFT: ungated YouTube link {m.group(0)}"

if base.exists():
    ratio = idx.stat().st_size / max(1, base.stat().st_size)
    assert ratio >= 0.75, f"DRIFT: index.html shrank to {ratio:.0%} of locked baseline"
    print(f"OK: size ratio {ratio:.0%} vs baseline, markers intact, CNAME locked")
else:
    print("OK: markers intact, CNAME locked (no baselines/locked.html yet)")
