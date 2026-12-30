/* === SAFE STORAGE, DOM HELPERS & JSON BACKUP/MERGE (ZERO innerHTML) === */
const LP_KEY = 'lp_notebook_v1';
const LP_PREFS_KEY = 'lp_prefs_v1';
const UTF8 = new TextEncoder();

function utf8Bytes(str) {
  return UTF8.encode(str || '').length;
}

function el(tag, attrs, ...children) {
  const node = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v === null || v === undefined) continue;
      if (k === 'className') node.className = v;
      else if (k === 'text') node.textContent = v;
      else if (k.startsWith('on') && typeof v === 'function') {
        node.addEventListener(k.slice(2).toLowerCase(), v);
      } else {
        node.setAttribute(k, String(v));
      }
    }
  }
  for (const child of children) {
    if (child === null || child === undefined) continue;
    node.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
  }
  return node;
}

function clearNode(node) {
  while (node.firstChild) node.removeChild(node.firstChild);
}

function safeGet(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function safeSet(key, val) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
    return true;
  } catch {
    return false;
  }
}

const DEFAULT_NOTEBOOK = {
  schema: 1,
  entries: []
};

const DEFAULT_PREFS = {
  theme: 'datsun-81',
  mode: 'standard',
  font: 'md',
  contrast: 'normal',
  motion: 'normal',
  town: 'Asheville',
  handle: '',
  room: 'foyer'
};

let NOTEBOOK = safeGet(LP_KEY, DEFAULT_NOTEBOOK);
if (!NOTEBOOK || !Array.isArray(NOTEBOOK.entries)) NOTEBOOK = DEFAULT_NOTEBOOK;

let PREFS = Object.assign({}, DEFAULT_PREFS, safeGet(LP_PREFS_KEY, {}));

function saveNotebook() {
  safeSet(LP_KEY, NOTEBOOK);
}

function savePrefs() {
  safeSet(LP_PREFS_KEY, PREFS);
}

function addEntry(room, text, extra) {
  const clean = String(text || '').trim();
  if (!clean) return null;
  const item = Object.assign({
    id: 'n-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7),
    room: String(room),
    town: PREFS.town || 'Asheville',
    author: (PREFS.handle || '').trim() || 'Neighbor',
    text: clean,
    ts: new Date().toISOString()
  }, extra || {});
  NOTEBOOK.entries.unshift(item);
  saveNotebook();
  return item;
}

function exportNotebookFile() {
  const blob = new Blob([JSON.stringify(NOTEBOOK, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = el('a', { href: url, download: 'listening-post-notebook.json' });
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function mergeNotebookFile(file, onDone) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result || '{}'));
      if (!parsed || !Array.isArray(parsed.entries)) {
        onDone('File did not match notebook format.');
        return;
      }
      const seen = new Set(NOTEBOOK.entries.map((e) => e.id));
      let added = 0;
      for (const raw of parsed.entries) {
        if (!raw || typeof raw.text !== 'string' || typeof raw.room !== 'string') continue;
        const id = typeof raw.id === 'string' ? raw.id : 'm-' + Math.random().toString(36).slice(2, 9);
        if (seen.has(id)) continue;
        seen.add(id);
        const guard = (typeof PACK === "object" && PACK && PACK.relayGuard) || {};
        // MAIDENHEAD_STORAGE_V1
        const rawGrid = typeof raw.grid === "string" ? raw.grid : (typeof raw.locator === "string" ? raw.locator : "");
        const grid = typeof normalizeMaidenheadGrid === "function"
          ? normalizeMaidenheadGrid(rawGrid, Number(guard.gridPrecision || 4))
          : "";
        const verdict = classifyImportedEntry(
          { id, prevMsgId: raw.prevMsgId || raw.prevId || "", text: raw.text.slice(0, 600) },
          NOTEBOOK.entries,
          guard
        );
        NOTEBOOK.entries.push({
          id,
          room: raw.room.slice(0, 24),
          tag: typeof raw.tag === 'string' ? raw.tag.slice(0, 24) : undefined,
          town: typeof raw.town === 'string' ? raw.town.slice(0, 32) : 'Asheville',
          author: typeof raw.author === 'string' ? raw.author.slice(0, 32) : 'Neighbor',
          text: raw.text.slice(0, 600),
          ts: typeof raw.ts === 'string' ? raw.ts : new Date().toISOString()
        },
          relayStatus: verdict.status,
          relayReason: verdict.reason,
          ...(grid ? { grid } : {})
        });
        added++;
      }
      NOTEBOOK.entries.sort((a, b) => String(b.ts).localeCompare(String(a.ts)));
      saveNotebook();
      onDone('Merged ' + added + ' new note' + (added === 1 ? '' : 's') + ' safely.');
    } catch {
      onDone('Could not read that file — make sure it is a saved notebook .json file.');
    }
  };
  reader.readAsText(file);
}

function pulseMorse(pipEl, isOn) {
  if (!pipEl) return;
  const mode = document.documentElement.getAttribute('data-mode');
  const motion = document.documentElement.getAttribute('data-motion');
  pipEl.setAttribute('data-state', isOn ? 'on' : 'off');
  if (mode === 'quiet' || mode === 'grid-down' || motion === 'still') return;
  pipEl.classList.remove('pulse-on', 'pulse-off');
  void pipEl.offsetWidth;
  pipEl.classList.add(isOn ? 'pulse-on' : 'pulse-off');
}

// RELAY_STORAGE_GUARD_V1
function classifyImportedEntry(entry, priorEntries, guard) {
  const envelope = entry && typeof entry === "object"
    ? {
        msgId: entry.msgId || entry.id || "",
        prevMsgId: entry.prevMsgId || entry.prevId || "",
        body: typeof entry.body === "string" ? entry.body : (typeof entry.text === "string" ? entry.text : "")
      }
    : null;
  const priorChain = Array.isArray(priorEntries)
    ? priorEntries.map((hop) => hop && typeof hop === "object" ? { msgId: hop.msgId || hop.id || "" } : hop)
    : [];
  if (typeof classifyRelayEnvelope === "function") {
    return classifyRelayEnvelope(envelope, priorChain, guard);
  }
  return { status: "quarantine", reason: "guard-unavailable" };
}
