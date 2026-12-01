/* LASTLIGHT — log.js: the event log (80 stored, last 7 shown) and milestone toasts. */
'use strict';

function logLine(text, cls) {
  S.logLines.push({ text: text, cls: cls || '' });
  if (S.logLines.length > 80) S.logLines.splice(0, S.logLines.length - 80);
  renderLog();
}

function renderLog() {
  const box = document.getElementById('log');
  if (!box) return;
  const last = S.logLines.slice(-7);
  box.innerHTML = '';
  for (const l of last) {
    const d = document.createElement('div');
    if (l.cls) d.className = l.cls;
    d.textContent = l.text;
    box.appendChild(d);
  }
}

/* ---------------- consequence ledger ----------------
   One line pairing the real cost of the last trade-off action with the
   survival gain it bought, in the game's own numbers. Live play fades it
   after ~4s; staged scenes pin it (their screenshots freeze the moment). */
function noteConsequence(paid, gain) {
  S.lastConsequence = { paid: paid, gain: gain, at: S.time };
  renderLedger();
}

let ledgerText = '';
function renderLedger() {
  const box = el('ledger');
  if (!box) return;
  const c = S.lastConsequence;
  const show = !!c && (S.stagedScene || (S.time - c.at) <= 4);
  if (!show) { box.classList.add('hidden'); ledgerText = ''; return; }
  const text = c.paid + '|' + c.gain;
  if (text !== ledgerText) {
    ledgerText = text;
    box.innerHTML = '';
    const paid = document.createElement('span');
    paid.className = 'led-paid'; paid.textContent = 'PAID ' + c.paid;
    const arrow = document.createElement('span');
    arrow.className = 'led-arrow'; arrow.textContent = '→';
    const gain = document.createElement('span');
    gain.className = 'led-gain'; gain.textContent = 'GAIN ' + c.gain;
    box.append(paid, arrow, gain);
  }
  box.classList.remove('hidden');
}

function toast(text) {
  const box = document.getElementById('toasts');
  if (!box) return;
  const d = document.createElement('div');
  d.className = 'toast';
  d.textContent = text;
  box.appendChild(d);
  setTimeout(() => { d.style.opacity = '0'; }, 2600);
  setTimeout(() => { d.remove(); }, 3300);
  while (box.children.length > 3) box.firstChild.remove();
}
