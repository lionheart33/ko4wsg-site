/* === RADIO BENCH: VFD FREQUENCIES + 25-WORD ARRL RADIOGRAM HELPER === */
function renderRadioBench(container, pack) {
  const grid = el('div', { className: 'vfd-grid' });
  for (const f of pack.frequencies) {
    grid.appendChild(
      el('div', { className: 'vfd-tile' },
        el('div', { className: 'vfd-sub', text: f.label }),
        el('div', { className: 'vfd-freq', text: f.freq }),
        el('div', { className: 'vfd-sub', text: f.detail })
      )
    );
  }
  container.appendChild(grid);

  container.appendChild(
    el('p', {
      className: 'helper-line',
      text: 'LOCAL DRAFT ONLY — DOES NOT TRANSMIT. Direct USB/Bluetooth radio pairing is held back until notes, safe import, and offline caching are verified.'
    })
  );

  const area = el('textarea', {
    id: 'radiogram-input',
    rows: '3',
    placeholder: 'Draft a 25-word ARRL radiogram (e.g., ALL SAFE AT HOME X POWER OUT SINCE 0600 X BATTERY GOOD)...'
  });
  const countLabel = el('span', { className: 'byte-counter', text: '0 / 25 words · 0 bytes' });
  const copyStatus = el('span', { className: 'helper-line', text: '' });

  area.addEventListener('input', () => {
    const words = area.value.trim() ? area.value.trim().split(/\s+/).length : 0;
    countLabel.textContent = words + ' / 25 words · ' + utf8Bytes(area.value) + ' bytes';
  });

  const copyBtn = el('button', {
    type: 'button',
    text: 'Copy Radiogram',
    onClick: () => {
      if (!area.value.trim()) return;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(area.value.trim()).then(() => {
          copyStatus.textContent = 'Copied to clipboard.';
        }).catch(() => {
          copyStatus.textContent = 'Select and copy the text above.';
        });
      }
    }
  });

  const clearBtn = el('button', {
    type: 'button',
    text: 'Clear',
    onClick: () => {
      area.value = '';
      countLabel.textContent = '0 / 25 words · 0 bytes';
      copyStatus.textContent = '';
    }
  });

  container.appendChild(
    el('div', { className: 'field-row' },
      el('label', { for: 'radiogram-input', text: 'ARRL 25-Word Radiogram Draft' }),
      area,
      el('div', { className: 'form-actions' }, countLabel, el('div', { className: 'mode-group' }, copyBtn, clearBtn)),
      copyStatus
    )
  );
}
