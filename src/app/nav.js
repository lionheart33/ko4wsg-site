/* === MAIN APP NAVIGATION, ROOM RENDERER & CONTROLS (ZERO innerHTML) === */
(function () {
  const PACK = JSON.parse(document.getElementById('pack-data').textContent);

  function applyPrefs() {
    const root = document.documentElement;
    root.setAttribute('data-theme', PREFS.theme);
    root.setAttribute('data-mode', PREFS.mode);
    root.setAttribute('data-font', PREFS.font);
    root.setAttribute('data-contrast', PREFS.contrast);
    root.setAttribute('data-motion', PREFS.motion);

    const idx = Math.max(0, PACK.themes.findIndex((t) => t.id === PREFS.theme));
    const theme = PACK.themes[idx] || PACK.themes[0];
    const themeBtn = document.getElementById('theme-btn');
    if (themeBtn) themeBtn.textContent = theme.code + '/' + String(PACK.themes.length).padStart(2, '0');
    const caption = document.getElementById('theme-caption');
    if (caption) caption.textContent = theme.code + ' · ' + theme.name + ' — ' + theme.caption;

    const whisper = document.getElementById('mode-whisper');
    if (whisper && PACK.modes[PREFS.mode]) whisper.textContent = PACK.modes[PREFS.mode].whisper;

    document.querySelectorAll('.mode-btn').forEach((btn) => {
      btn.setAttribute('aria-pressed', btn.getAttribute('data-mode-val') === PREFS.mode ? 'true' : 'false');
    });
  }

  function renderEntries(listEl, roomId, opts) {
    clearNode(listEl);
    const includeQuarantined = !opts || opts.includeQuarantined !== false;
    const items = NOTEBOOK.entries.filter((e) => {
      if (e.room !== roomId) return false;
      if (roomId === 'radio' && !includeQuarantined && e.relayStatus === 'quarantine') return false;
      return true;
    });
    if (!items.length) {
      listEl.appendChild(el('p', { className: 'helper-line', text: 'No local notes in this room yet.' }));
      return;
    }
    items.forEach((item, i) => {
      if (roomId === 'parlor' && i > 0) {
        listEl.appendChild(el('div', { className: 'parlor-divider', text: '◆' }));
      }
      const card = el('article', { className: 'entry-card' });
      if (roomId === 'classifieds' && item.tag) {
        card.appendChild(el('span', { className: 'stamp-tag', text: item.tag }));
      }
      const meta = el('div', { className: 'entry-meta' });
      if (roomId === 'pets' && item.tag) {
        meta.appendChild(el('span', { className: 'pet-pill', text: item.tag }));
      }
      const stamp = (item.town || 'Asheville') + ' · ' + (item.author || 'Neighbor') + ' · ' + String(item.ts || '').slice(0, 10);
      meta.appendChild(document.createTextNode(stamp));
      // MAIDENHEAD_UI_V1
      if (item.grid) {
        meta.appendChild(el('span', { className: 'relay-badge', text: item.grid }));
      }
      if (item.relayStatus) {
        const status = item.relayStatus === 'chained' ? 'chained' : 'quarantine';
        const badgeAttrs = {
          className: 'relay-badge relay-badge--' + status,
          text: status === 'chained' ? 'CHAINED' : 'QUARANTINED'
        };
        if (item.relayReason) badgeAttrs.title = 'relayGuard: ' + item.relayReason;
        meta.appendChild(el('span', badgeAttrs));
      }
      card.appendChild(meta);
      card.appendChild(el('div', { text: item.text }));
      listEl.appendChild(card);
    });
  }

  function buildByteComposer(roomId, opts, onPosted) {
    const maxBytes = opts.maxBytes || 140;
    const inputId = 'composer-' + roomId;
    const area = el('textarea', {
      id: inputId,
      rows: opts.rows || '2',
      placeholder: opts.placeholder || 'Leave a brief porch note (140 bytes max)...'
    });
    const counter = el('span', { className: 'byte-counter', text: '0 / ' + maxBytes + ' bytes · radio-sized' });
    const postBtn = el('button', { type: 'submit', text: opts.submitLabel || 'Save Note' });

    area.addEventListener('input', () => {
      const b = utf8Bytes(area.value);
      counter.textContent = b + ' / ' + maxBytes + ' bytes · radio-sized';
      postBtn.disabled = b > maxBytes;
    });

    let tagSelect = null;
    if (opts.tags) {
      tagSelect = el('select', { id: 'tag-' + roomId, 'aria-label': 'Category' },
        ...opts.tags.map((t) => el('option', { value: t, text: t }))
      );
    }

    const form = el('form', {
      className: 'field-row',
      onSubmit: (ev) => {
        ev.preventDefault();
        if (utf8Bytes(area.value) > maxBytes) return;
        const extra = tagSelect ? { tag: tagSelect.value } : {};
        if (addEntry(roomId, area.value, extra)) {
          area.value = '';
          counter.textContent = '0 / ' + maxBytes + ' bytes · radio-sized';
          onPosted();
        }
      }
    },
      el('label', { for: inputId, text: opts.label || 'Add a Local Note' }),
      tagSelect,
      area,
      el('div', { className: 'form-actions' }, counter, postBtn),
      el('div', {
        className: 'helper-line',
        text: 'Saved privately on your device — no servers, no cloud.'
      })
    );
    return form;
  }

  function renderRoom(roomId) {
    PREFS.room = roomId;
    savePrefs();
    document.querySelectorAll('.room-tab').forEach((btn) => {
      btn.setAttribute('aria-selected', btn.getAttribute('data-room-id') === roomId ? 'true' : 'false');
    });

    const room = PACK.rooms.find((r) => r.id === roomId) || PACK.rooms[0];
    const stage = document.getElementById('room-stage');
    stage.setAttribute('data-room', room.id);
    clearNode(stage);

    stage.appendChild(
      el('div', { className: 'room-head' },
        el('h2', { text: room.name }),
        el('span', { className: 'room-badge', text: room.badge })
      )
    );
    stage.appendChild(el('p', { className: 'room-epigraph', text: room.epigraph }));

    const listEl = el('div', { className: 'entry-list' });

    if (room.id === 'foyer') {
      const switches = el('div', { className: 'foyer-switches' });
      ['All Good', 'Coffee On', 'Trail Clear', 'Need a Hand'].forEach((label) => {
        const pip = el('span', { className: 'morse-pip', 'data-state': 'off' });
        const btn = el('button', {
          type: 'button',
          className: 'porch-switch',
          'aria-pressed': 'false',
          onClick: () => {
            const next = btn.getAttribute('aria-pressed') !== 'true';
            btn.setAttribute('aria-pressed', next ? 'true' : 'false');
            pulseMorse(pip, next);
            if (next) {
              addEntry('foyer', label + ' — porch switch flipped.');
              renderEntries(listEl, 'foyer');
            }
          }
        }, pip, document.createTextNode(label));
        switches.appendChild(btn);
      });
      stage.appendChild(switches);
      stage.appendChild(buildByteComposer('foyer', {
        label: 'Porch Check-In',
        placeholder: 'Leave a brief porch note (140 bytes max)...',
        submitLabel: 'Post Check-In'
      }, () => renderEntries(listEl, 'foyer')));
      stage.appendChild(listEl);
      renderEntries(listEl, 'foyer');
    } else if (room.id === 'classifieds') {
      stage.appendChild(buildByteComposer('classifieds', {
        label: 'Place a Local Notice',
        tags: ['SWAP', 'FREE', 'LEND', 'WANTED'],
        placeholder: 'Tools, seeds, rides, or neighborly swaps (140 bytes max)...',
        submitLabel: 'Pin Notice'
      }, () => renderEntries(listEl, 'classifieds')));
      stage.appendChild(listEl);
      renderEntries(listEl, 'classifieds');
    } else if (room.id === 'writers') {
      stage.appendChild(buildByteComposer('writers', {
        label: 'Field Note',
        maxBytes: 400,
        rows: '4',
        placeholder: 'Set down a mountain observation, memory, or local note...',
        submitLabel: 'Keep Note'
      }, () => renderEntries(listEl, 'writers')));
      stage.appendChild(listEl);
      renderEntries(listEl, 'writers');
    } else if (room.id === 'postcards') {
      let stamped = false;
      const canvas = el('canvas', { className: 'postcard-canvas', 'aria-label': '1-bit Blue Ridge postcard' });
      drawRidgePostcard(canvas, stamped);
      const stampBtn = el('button', {
        type: 'button',
        text: 'Stamp Postmark',
        onClick: () => {
          stamped = !stamped;
          drawRidgePostcard(canvas, stamped);
        }
      });
      const frame = el('div', { className: 'postcard-frame' },
        el('div', null, canvas),
        el('div', { className: 'postcard-right' },
          el('div', { className: 'rubber-stamp', text: '1-BIT INK PRINT' }),
          el('p', { className: 'helper-line', text: 'Tiny black-and-white ink prints made to travel over slow lines.' }),
          el('p', { className: 'postmark-mono', text: 'ASHEVILLE, NC · 2026' }),
          stampBtn
        )
      );
      stage.appendChild(frame);
    } else if (room.id === 'garden') {
      stage.appendChild(el('div', { className: 'botanical-rule', text: '— ✦ —' }));
      stage.appendChild(el('div', { className: 'garden-callout', text: 'Frost & Rainfall Log: Keep local seed-swap and seasonal notes below.' }));
      stage.appendChild(buildByteComposer('garden', {
        label: 'Garden or Seed-Swap Note',
        tags: ['SEEDS', 'FROST', 'HARVEST'],
        placeholder: 'Heirloom seeds to trade or frost observations...',
        submitLabel: 'Log Note'
      }, () => renderEntries(listEl, 'garden')));
      stage.appendChild(listEl);
      renderEntries(listEl, 'garden');
    } else if (room.id === 'pets') {
      stage.appendChild(buildByteComposer('pets', {
        label: 'Share a Sighting',
        tags: ['SPOTTED', 'LOOKING FOR', 'SAFE AT HOME'],
        placeholder: 'Color/breed + last seen cross-street (140 bytes max)...',
        submitLabel: 'Post Sighting'
      }, () => renderEntries(listEl, 'pets')));
      stage.appendChild(listEl);
      renderEntries(listEl, 'pets');
    } else if (room.id === 'radio') {
      let showQuarantined = false;
      const qCount = () => NOTEBOOK.entries.filter((e) => e.room === 'radio' && e.relayStatus === 'quarantine').length;
      const qBtn = el('button', {
        type: 'button',
        className: 'pill-btn',
        'aria-pressed': 'false',
        text: 'Show Quarantined (0)'
      });
      const syncRadioFeed = () => {
        const n = qCount();
        qBtn.setAttribute('aria-pressed', showQuarantined ? 'true' : 'false');
        qBtn.textContent = (showQuarantined ? 'Hide Quarantined' : 'Show Quarantined') + ' (' + n + ')';
        renderEntries(listEl, 'radio', { includeQuarantined: showQuarantined });
      };
      qBtn.addEventListener('click', () => {
        showQuarantined = !showQuarantined;
        syncRadioFeed();
      });
      stage.appendChild(qBtn);
      syncRadioFeed();
      renderRadioBench(stage, PACK);
    } else if (room.id === 'parlor') {
      const today = new Date().toISOString().slice(0, 10);
      const countToday = () => NOTEBOOK.entries.filter((e) => e.room === 'parlor' && String(e.ts).startsWith(today)).length;
      const tokens = el('div', { className: 'tea-tokens' });
      const updateTokens = () => {
        const used = countToday();
        const left = Math.max(0, 2 - used);
        tokens.textContent = (left >= 1 ? '● ' : '○ ') + (left >= 2 ? '● ' : '○ ') + ' (' + left + ' of 2 notes left today)';
      };
      updateTokens();
      stage.appendChild(tokens);
      const composer = buildByteComposer('parlor', {
        label: 'Parlor Note (2 per day)',
        maxBytes: 400,
        rows: '3',
        placeholder: 'Unhurried words for the commons...',
        submitLabel: 'Set Down Note'
      }, () => {
        updateTokens();
        renderEntries(listEl, 'parlor');
      });
      composer.addEventListener('submit', (ev) => {
        if (countToday() >= 2) {
          ev.preventDefault();
          ev.stopImmediatePropagation();
        }
      }, true);
      stage.appendChild(composer);
      stage.appendChild(listEl);
      renderEntries(listEl, 'parlor');
    }
  }

  function init() {
    // Populate Masthead
    document.getElementById('site-title').textContent = PACK.site.title;
    document.getElementById('site-mission').textContent = PACK.site.mission;
    document.getElementById('site-wip').textContent = PACK.site.wipNote || '';
    document.getElementById('status-pill').textContent = PACK.site.statusPill;
    document.getElementById('status-explainer').textContent = PACK.site.statusExplainer;
    const musicLink = document.getElementById('music-link');
    musicLink.textContent = PACK.site.musicLabel;
    musicLink.setAttribute('href', PACK.site.musicUrl);
    document.getElementById('music-note').textContent = PACK.site.musicNote;

    // Author Modal (EM85 lives ONLY here)
    const modal = document.getElementById('station-modal');
    document.getElementById('station-btn').addEventListener('click', () => modal.showModal());
    document.getElementById('close-modal').addEventListener('click', () => modal.close());
    document.getElementById('modal-title').textContent = PACK.authorModal.title;
    document.getElementById('modal-details').textContent =
      'Callsign: ' + PACK.authorModal.callsign +
      ' · Grid: ' + PACK.authorModal.grid +
      ' · DMR: ' + PACK.authorModal.dmr +
      ' · ' + PACK.authorModal.location;
    document.getElementById('modal-note').textContent = PACK.authorModal.note;

    // Mode Buttons
    document.querySelectorAll('.mode-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        PREFS.mode = btn.getAttribute('data-mode-val');
        savePrefs();
        applyPrefs();
      });
    });

    // Theme Switcher (Click forward, Shift+Click backward)
    document.getElementById('theme-btn').addEventListener('click', (ev) => {
      const idx = PACK.themes.findIndex((t) => t.id === PREFS.theme);
      const step = ev.shiftKey ? -1 : 1;
      const next = (idx + step + PACK.themes.length) % PACK.themes.length;
      PREFS.theme = PACK.themes[next].id;
      savePrefs();
      applyPrefs();
    });

    // Display Drawer Controls
    document.getElementById('font-select').value = PREFS.font;
    document.getElementById('font-select').addEventListener('change', (ev) => {
      PREFS.font = ev.target.value;
      savePrefs();
      applyPrefs();
    });
    const hcBtn = document.getElementById('hc-toggle');
    const hcPip = el('span', { className: 'morse-pip', 'data-state': PREFS.contrast === 'high' ? 'on' : 'off' });
    hcBtn.prepend(hcPip);
    hcBtn.addEventListener('click', () => {
      const on = PREFS.contrast !== 'high';
      PREFS.contrast = on ? 'high' : 'normal';
      savePrefs();
      applyPrefs();
      pulseMorse(hcPip, on);
    });
    const stillBtn = document.getElementById('still-toggle');
    const stillPip = el('span', { className: 'morse-pip', 'data-state': PREFS.motion === 'still' ? 'on' : 'off' });
    stillBtn.prepend(stillPip);
    stillBtn.addEventListener('click', () => {
      const on = PREFS.motion !== 'still';
      PREFS.motion = on ? 'still' : 'normal';
      savePrefs();
      applyPrefs();
      pulseMorse(stillPip, on);
    });

    // Status Pill Toggle
    document.getElementById('status-pill').addEventListener('click', () => {
      const exp = document.getElementById('status-explainer');
      exp.hidden = !exp.hidden;
    });

    // Field Guide Tabs
    document.getElementById('fg-subtitle').textContent = PACK.fieldGuide.subtitle;
    const fgList = document.getElementById('fg-list');
    function showGuide(tab) {
      clearNode(fgList);
      const rows = tab === 'operators' ? PACK.fieldGuide.operators : PACK.fieldGuide.neighbors;
      rows.forEach((line) => fgList.appendChild(el('li', { text: line })));
    }
    showGuide('neighbors');
    document.getElementById('fg-tab-neighbors').addEventListener('click', () => showGuide('neighbors'));
    document.getElementById('fg-tab-operators').addEventListener('click', () => showGuide('operators'));

    // 8-Room Navigation Grid
    const roomGrid = document.getElementById('room-grid');
    PACK.rooms.forEach((r) => {
      roomGrid.appendChild(
        el('button', {
          type: 'button',
          className: 'room-tab',
          'data-room-id': r.id,
          'aria-selected': r.id === PREFS.room ? 'true' : 'false',
          onClick: () => renderRoom(r.id)
        },
          el('span', { text: r.name }),
          el('span', { className: 'room-badge', text: r.badge })
        )
      );
    });

    // Keepsake Card
    document.getElementById('ks-quote').textContent = PACK.keepsake.quote;
    document.getElementById('ks-postmark').textContent = PACK.keepsake.postmark + ' · ' + PACK.keepsake.status;
    document.getElementById('ks-stamp').textContent = PACK.keepsake.stamp;

    // 6-Spoke WNC Compass
    const compassGrid = document.getElementById('compass-grid');
    function renderCompass() {
      clearNode(compassGrid);
      PACK.compass.forEach((c) => {
        compassGrid.appendChild(
          el('button', {
            type: 'button',
            className: 'compass-btn',
            'aria-pressed': PREFS.town === c.town ? 'true' : 'false',
            onClick: () => {
              PREFS.town = c.town;
              savePrefs();
              renderCompass();
            }
          },
            el('strong', { text: c.town + ' ' }),
            el('span', { className: 'compass-code', text: '· ' + c.code })
          )
        );
      });
    }
    renderCompass();

    // Your Name or Callsign (un-prefilled placeholder)
    const handleInput = document.getElementById('handle-input');
    handleInput.value = PREFS.handle || '';
    handleInput.addEventListener('input', () => {
      PREFS.handle = handleInput.value;
      savePrefs();
    });

    // Save or Share Your Notebook
    document.getElementById('export-btn').addEventListener('click', exportNotebookFile);
    const mergeInput = document.getElementById('merge-input');
    const mergeStatus = document.getElementById('merge-status');
    document.getElementById('merge-btn').addEventListener('click', () => mergeInput.click());
    mergeInput.addEventListener('change', () => {
      if (!mergeInput.files || !mergeInput.files[0]) return;
      mergeNotebookFile(mergeInput.files[0], (msg) => {
        mergeStatus.textContent = msg;
        renderRoom(PREFS.room);
      });
      mergeInput.value = '';
    });

    // Register Service Worker
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }

    applyPrefs();
    renderRoom(PREFS.room);
  }

  // ADDITIONS_INIT_HOOK_V1
  if (typeof renderAdditionsShelf === 'function' && Array.isArray(PACK.additions)) {
    renderAdditionsShelf(PACK.additions);
  }
  document.addEventListener('DOMContentLoaded', init);
})();
// SIMPLE_THEME_TOGGLE_V1
(() => {
  const THEMES = [
    "datsun-81", "greene", "taliesin", "ronchamp", "eileen-gray",
    "aalto", "black-mtn-48", "scarpa", "blue-ridge-fog", "arcosanti", "phosphor-p31"
  ];
  const KEY = "ko4wsg_theme_idx_v1";
  function applyTheme(idx) {
    const safe = ((idx % THEMES.length) + THEMES.length) % THEMES.length;
    const id = THEMES[safe];
    document.documentElement.setAttribute("data-theme", id);
    document.body && document.body.setAttribute("data-theme", String(safe + 1));
    const btn = document.getElementById("theme-toggle") || document.getElementById("theme-btn");
    if (btn) btn.textContent = String(safe + 1).padStart(2, "0") + "/" + THEMES.length;
    try { localStorage.setItem(KEY, String(safe)); } catch {}
    return safe;
  }
  document.addEventListener("DOMContentLoaded", () => {
    let idx = 0;
    try { idx = parseInt(localStorage.getItem(KEY) || "0", 10) || 0; } catch {}
    idx = applyTheme(idx);
    const btn = document.getElementById("theme-toggle") || document.getElementById("theme-btn");
    if (btn) {
      btn.addEventListener("click", (e) => {
        idx = applyTheme(idx + (e.shiftKey ? -1 : 1));
      });
    }
    const prev = document.getElementById("theme-prev");
    const next = document.getElementById("theme-next");
    if (prev) prev.addEventListener("click", () => { idx = applyTheme(idx - 1); });
    if (next) next.addEventListener("click", () => { idx = applyTheme(idx + 1); });
  });
})();
