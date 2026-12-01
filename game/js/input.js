/* LASTLIGHT — input.js: keyboard, mouse, panels (craft / build / backpack), buttons. */
'use strict';

const USABLE_ITEMS = ['berries', 'rawMeat', 'rawFish', 'cookedMeal', 'jerky', 'bandage', 'repairKit', 'torch'];
const KIT_ITEMS = ['campfireKit', 'tentKit', 'cabinKit', 'rackKit', 'snareKit'];
const KIT_LABEL = { campfireKit: 'Campfire Kit', tentKit: 'Tent Kit', cabinKit: 'Cabin Kit', rackKit: 'Drying Rack Kit', snareKit: 'Snare Kit' };

/* The slot bar is rendered by main.js refreshSlotBar(): ITEMS order, then a
   lit-torch pseudo-slot, then the tools. This mirrors that order for clicks/keys. */
function slotItemAt(i) {
  const p = S.player;
  const list = [];
  for (const it of ITEMS) if ((p.inv[it.id] || 0) > 0) list.push(it.id);
  if (p.hasTorchLit && (p.inv.torch || 0) <= 0) list.push('torchLit');
  if (p.tools.axe) list.push('axe');
  if (p.tools.spear) list.push('spear');
  return list[i] || null;
}

function useSlot(i) {
  const id = slotItemAt(i);
  if (id) useItem(id);
}

function useItem(id) {
  const p = S.player;
  if (S.over || p.collapsed) return;
  if (id === 'axe' || id === 'spear' || id === 'torchLit') return;   // passive
  if (KIT_ITEMS.includes(id)) { S.panel = 'build'; syncPanels(); startPlacing(KIT_TO_STRUCT[id]); return; }
  if (id === 'berries' || id === 'rawMeat' || id === 'rawFish' || id === 'cookedMeal' || id === 'jerky') {
    if (eatItem(id)) logLine('You eat the ' + ITEM_LABEL[id].toLowerCase() + '.');
  } else if (id === 'bandage') useBandage();
  else if (id === 'repairKit') useRepairKit();
  else if (id === 'torch') lightTorchItem();
  else return;
  if (S.panel === 'bag') syncBagPanel();
}

function startPlacing(type) {
  S.placing = S.placing === type ? null : type;
}

/* ---------------- panels ---------------- */
function closePanel() { S.panel = null; syncPanels(); }
function togglePanel(which) {
  S.panel = S.panel === which ? null : which;
  syncPanels();
}
function syncPanels() {
  const panel = el('panel');
  if (!S.panel) { panel.classList.add('hidden'); return; }
  panel.classList.remove('hidden');
  if (S.panel === 'craft') renderCraftPanel();
  else if (S.panel === 'build') renderBuildPanel();
  else if (S.panel === 'bag') syncBagPanel();
}

function renderBuildPanel() {
  const panel = el('panel');
  const p = S.player;
  let html = '<button class="panel-close" id="panel-close">✕</button>' +
    '<h3>BUILD</h3><div class="panel-sub">Pick a structure, then it is placed on the tile you face. Kits are consumed on placement.</div>';
  for (const type of PLACEABLE) {
    const def = STRUCT_DEFS[type];
    let status, btn;
    if (type === 'beacon') {
      if (beaconBuilt()) { status = 'Already built'; btn = ''; }
      else if (!beaconUnlocked()) { status = 'Unlocks Day 4 or Crafting Lv 3'; btn = ''; }
      else if (!canAfford(BEACON_COST)) { status = 'Needs ' + Object.keys(BEACON_COST).map(k => ITEM_LABEL[k] + ' ' + BEACON_COST[k]).join(' · '); btn = ''; }
      else { status = 'Ready — materials stocked'; btn = '<button data-build="beacon">Place</button>'; }
    } else {
      const kit = def.kit;
      const have = p.inv[kit] || 0;
      if (have > 0) { status = 'Kit in pack ×' + have; btn = '<button data-build="' + type + '">Place</button>'; }
      else { status = 'No ' + KIT_LABEL[kit] + ' — craft one (C)'; btn = ''; }
    }
    html += '<div class="recipe"><div class="r-head"><span class="r-name">' + def.name + '</span>' + btn + '</div>' +
      '<div class="r-cost">' + status + '</div></div>';
  }
  panel.innerHTML = html;
  panel.querySelectorAll('[data-build]').forEach(b => b.addEventListener('click', () => {
    const type = b.dataset.build;
    if (type === 'beacon') tryPlaceBeacon();
    else startPlacing(type);
  }));
  const close = el('panel-close');
  if (close) close.addEventListener('click', closePanel);
}

let bagSignature = '';
function syncBagPanel() {
  if (S.panel !== 'bag') return;
  const panel = el('panel');
  const p = S.player;
  let sig = '';
  for (const it of ITEMS) sig += (p.inv[it.id] || 0) + ',';
  sig += (p.inv.flint || 0) + '|' + (p.tools.axe ? 'a' : '') + (p.tools.spear ? 's' : '') + (p.hasTorchLit ? 'L' : '');
  for (const k of KIT_ITEMS) sig += (p.inv[k] || 0) + ',';
  sig += '|' + p.skills.foraging + ',' + p.skills.crafting + ',' + p.skills.survival + '|' + S.milestones.join(',');
  if (sig === bagSignature && !panel.classList.contains('hidden')) return;
  bagSignature = sig;
  let html = '<button class="panel-close" id="panel-close">✕</button>' +
    '<h3>BACKPACK</h3><div class="panel-sub">Everything you carry. Food and medicine can be used from here.</div><div class="bag-grid">';
  let any = false;
  const cell = (id, count, opts) => {
    any = true;
    const usable = USABLE_ITEMS.includes(id) || KIT_ITEMS.includes(id);
    return '<div class="bag-cell' + (opts || '') + '"><span class="slot-icon">' + (ITEM_ICONS[id] || '') + '</span>' +
      '<span class="slot-name">' + (KIT_LABEL[id] || ITEM_LABEL[id] || id) + '</span>' +
      '<span class="slot-count">' + count + '</span>' +
      (usable ? '<button data-use="' + id + '">Use</button>' : '') + '</div>';
  };
  for (const it of ITEMS) if ((p.inv[it.id] || 0) > 0) html += cell(it.id, p.inv[it.id]);
  if ((p.inv.flint || 0) > 0) html += '<div class="bag-cell"><span class="slot-name">Flint</span><span class="slot-count">' + p.inv.flint + '</span></div>';
  for (const k of KIT_ITEMS) if ((p.inv[k] || 0) > 0) html += cell(k, p.inv[k]);
  if (p.tools.axe) html += '<div class="bag-cell tool"><span class="slot-icon">' + ITEM_ICONS.axe + '</span><span class="slot-name">Stone Axe</span></div>';
  if (p.tools.spear) html += '<div class="bag-cell tool"><span class="slot-icon">' + ITEM_ICONS.spear + '</span><span class="slot-name">Spear</span></div>';
  if (p.hasTorchLit) html += '<div class="bag-cell lit"><span class="slot-icon">' + ITEM_ICONS.torch + '</span><span class="slot-name">Torch (lit)</span></div>';
  if (!any && !p.tools.axe && !p.tools.spear) html += '<div class="panel-sub">Your pack is empty. Gather wood, stone and fibre to begin.</div>';
  html += '</div><div class="panel-section">SKILLS</div>';
  for (const k of Object.keys(SKILL_DEFS)) {
    const xp = p.skills[k], lvl = skillLevel(xp);
    const cur = xpForLevel(lvl), next = xpForLevel(lvl + 1);
    const pct = Math.round(100 * (xp - cur) / (next - cur));
    html += '<div class="skill-row"><div class="s-head"><span>' + SKILL_DEFS[k].name + '</span><b>Lv ' + lvl + '</b></div>' +
      '<div class="skill-track"><div class="skill-fill" style="width:' + pct + '%"></div></div>' +
      '<div class="s-note">' + SKILL_DEFS[k].note + '</div></div>';
  }
  html += '<div class="panel-section">MILESTONES</div><div class="panel-sub">' +
    (S.milestones.map(id => MILESTONES[id]).filter(Boolean).join(' · ') || 'None yet.') + '</div>';
  panel.innerHTML = html;
  panel.querySelectorAll('[data-use]').forEach(b => b.addEventListener('click', () => useItem(b.dataset.use)));
  const close = el('panel-close');
  if (close) close.addEventListener('click', closePanel);
}

/* ---------------- screens & flow ---------------- */
function showScreen(name) {
  S.screen = name;
  el('title-screen').classList.toggle('hidden', name !== 'title');
  el('pause-screen').classList.add('hidden');
  el('end-screen').classList.add('hidden');
  el('hud').classList.toggle('hidden', name === 'title');
  if (name === 'title') el('btn-continue').classList.toggle('hidden', !hasSave());
}

function startNewGame() {
  clearSave();
  const seed = (Date.now() % 100000) + 1;
  newRun(seed);
  showScreen('play');
  saveGame();
}

function togglePause() {
  if (S.screen !== 'play' || S.over) return;
  S.pausedGame = !S.pausedGame;
  el('pause-screen').classList.toggle('hidden', !S.pausedGame);
}

/* ---------------- wiring ---------------- */
function wireUI() {
  S.keys = {};
  S.mouse = { x: 0.5, y: 0.5 };
  window.addEventListener('keydown', (e) => {
    S.keys[e.code] = true;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (S.screen !== 'play' || S.over) return;
    if (S.pausedGame) { if (e.code === 'KeyP' || e.code === 'Escape') togglePause(); return; }
    if (e.code === 'KeyE' && !e.repeat) doInteract();
    else if (e.code === 'KeyE' && e.repeat) doInteract();
    if (e.repeat) return;
    switch (e.code) {
      case 'KeyF': tryFish(); break;
      case 'KeyC': togglePanel('craft'); break;
      case 'KeyB': case 'KeyI': togglePanel('bag'); break;
      case 'KeyV': togglePanel('build'); break;
      case 'KeyP': togglePause(); break;
      case 'Escape':
        if (S.panel) closePanel();
        else if (S.placing) S.placing = null;
        else togglePause();
        break;
      case 'Space': playerAttack(); break;
      default: {
        const digit = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0'].indexOf(e.code);
        if (digit >= 0) {
          if (S.placing) {
            const type = PLACEABLE[digit];
            if (type) { if (type === 'beacon') tryPlaceBeacon(); else placeStructure(type); }
          } else useSlot(digit);
        }
      }
    }
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) && S.channel) cancelChannel();
  });
  window.addEventListener('keyup', (e) => { S.keys[e.code] = false; });
  window.addEventListener('blur', () => { S.keys = {}; });

  const wrap = el('wrap');
  wrap.addEventListener('mousemove', (e) => {
    const r = el('game').getBoundingClientRect();
    S.mouse.x = (e.clientX - r.left) / r.width;
    S.mouse.y = (e.clientY - r.top) / r.height;
  });
  wrap.addEventListener('mousedown', (e) => {
    if (S.screen !== 'play' || S.over || S.pausedGame) return;
    if (e.target !== el('game')) return;
    if (S.placing) {
      if (S.placing === 'beacon') tryPlaceBeacon();
      else placeStructure(S.placing);
    } else if (e.button === 0) playerAttack();
  });
  el('game').addEventListener('contextmenu', (e) => e.preventDefault());

  el('inv-strip').addEventListener('click', (e) => {
    const cell = e.target.closest('.inv-slot');
    if (!cell) return;
    const idx = Array.prototype.indexOf.call(el('inv-strip').children, cell);
    if (idx >= 0) useSlot(idx);
  });
  el('btn-bag').addEventListener('click', () => togglePanel('bag'));
  el('btn-pause').addEventListener('click', () => togglePause());
  el('btn-start').addEventListener('click', () => startNewGame());
  el('btn-continue').addEventListener('click', () => {
    if (loadGame()) {
      buildTileLayer();
      showScreen('play');
      logLine('Welcome back. Day ' + S.day + ' — the valley kept your place.', 'good');
    }
  });
  el('btn-howto').addEventListener('click', () => el('howto').classList.toggle('hidden'));
  el('btn-again').addEventListener('click', () => startNewGame());
  el('btn-resume').addEventListener('click', () => togglePause());
  el('btn-restart').addEventListener('click', () => { S.pausedGame = false; startNewGame(); });
  window.addEventListener('resize', sizeRenderer);
}
