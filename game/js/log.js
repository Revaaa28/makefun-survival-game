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
