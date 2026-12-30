/* === 1-BIT ATKINSON DITHERED BLUE RIDGE POSTCARD === */
function drawRidgePostcard(canvas, stamped) {
  const w = 160;
  const h = 100;
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const gray = new Float32Array(w * h);

  // Build layered Blue Ridge horizon
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let v = 225 - y * 1.1; // sky gradient
      const r1 = 44 + Math.sin(x * 0.045) * 9 + Math.cos(x * 0.02) * 5;
      const r2 = 60 + Math.sin(x * 0.06 + 1.4) * 8 + Math.cos(x * 0.03) * 4;
      const r3 = 76 + Math.sin(x * 0.08 + 2.8) * 6;
      if (y > r1) v = 135;
      if (y > r2) v = 80;
      if (y > r3) v = 35;
      // Moon / sun disc
      const dx = x - 122;
      const dy = y - 24;
      if (dx * dx + dy * dy < 85) v = 250;
      gray[y * w + x] = v;
    }
  }

  // Atkinson 1-bit dithering
  const img = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      const oldP = gray[idx];
      const newP = oldP < 128 ? 0 : 255;
      const err = (oldP - newP) / 8;
      const offsets = [[1, 0], [2, 0], [-1, 1], [0, 1], [1, 1], [0, 2]];
      for (const [ox, oy] of offsets) {
        const nx = x + ox;
        const ny = y + oy;
        if (nx >= 0 && nx < w && ny >= 0 && ny < h) {
          gray[ny * w + nx] += err;
        }
      }
      const p = idx * 4;
      img.data[p] = newP ? 242 : 20;
      img.data[p + 1] = newP ? 234 : 18;
      img.data[p + 2] = newP ? 218 : 16;
      img.data[p + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  if (stamped) {
    ctx.strokeStyle = '#b5482e';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(130, 24, 18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#b5482e';
    ctx.font = 'bold 6px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('ASHEVILLE', 130, 23);
    ctx.fillText('NC · 2026', 130, 31);
  }
}

// RELAY_GUARD_V1
function classifyRelayEnvelope(envelope, priorChain = [], guard = {}) {
  const maxBytes = Number(guard.maxPayloadBytes || 240);
  const defaultState = guard.importDefaultState || "quarantine";
  const body = envelope && typeof envelope.body === "string" ? envelope.body : "";
  const bytes = new TextEncoder().encode(body).length;
  if (!envelope || !envelope.msgId || bytes > maxBytes) {
    return { status: "quarantine", reason: "invalid-or-oversize" };
  }
  const prev = envelope.prevMsgId || "";
  if (!prev) {
    return { status: defaultState === "chained" ? "chained" : "quarantine", reason: "root-envelope" };
  }
  const matched = Array.isArray(priorChain) && priorChain.some((hop) => hop && hop.msgId === prev);
  return matched
    ? { status: "chained", reason: "hash-chain-match" }
    : { status: "quarantine", reason: "unverified-prev-hop" };
}

// MAIDENHEAD_GRID_V1
function normalizeMaidenheadGrid(raw, precision = 4) {
  if (typeof raw !== "string") return "";
  const cleaned = raw.trim().toUpperCase().replace(/[^A-R0-9]/g, "");
  const maxLen = precision === 4 ? 4 : 6;
  const m4 = cleaned.match(/^[A-R]{2}[0-9]{2}/);
  if (!m4) return "";
  if (maxLen === 6) {
    const m6 = cleaned.match(/^[A-R]{2}[0-9]{2}[A-X]{2}/);
    return m6 ? m6[0] : m4[0];
  }
  return m4[0];
}
