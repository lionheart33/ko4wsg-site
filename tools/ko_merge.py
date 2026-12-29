#!/usr/bin/env python3
"""Sneakernet merge of exported JSON files.
Usage: python3 ko_merge.py a.json b.json ... > board.json
Publishes ONLY list sections whose key looks public. Everything else is dropped."""
import json, sys, re
PUBLIC = re.compile(r"classified|listing|swap|dispatch|bulletin|postcard|repl", re.I)
PRIVATE = re.compile(r"quiet|draft|profile|member|regret|unsent|check", re.I)
board, seen = {}, set()

def walk(node, key=""):
    if PRIVATE.search(key): return
    if isinstance(node, dict):
        for k, v in node.items(): walk(v, k)
    elif isinstance(node, str) and node[:1] in "[{":
        try: walk(json.loads(node), key)
        except ValueError: pass
    elif isinstance(node, list) and PUBLIC.search(key):
        for item in node:
            sig = key + json.dumps(item, sort_keys=True)
            if sig not in seen:
                seen.add(sig); board.setdefault(key, []).append(item)

if len(sys.argv) < 2: sys.exit(__doc__)
for f in sys.argv[1:]:
    with open(f, encoding="utf-8") as fh: walk(json.load(fh))
print(f"sections: { {k: len(v) for k, v in board.items()} }", file=sys.stderr)
print("READ board.json BEFORE SHARING IT.", file=sys.stderr)
json.dump(board, sys.stdout, indent=2, ensure_ascii=False)
