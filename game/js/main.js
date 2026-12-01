/* LASTLIGHT — main.js: boot, shared state, constants, item icons, HUD refresh, main loop. */
'use strict';

/* ---------------- constants ---------------- */
const TILE = 32;                 // terrain texture tile size in px (3D world: 1 tile = 1 unit)
const WORLD_W = 60, WORLD_H = 40;
const DAY_LEN = 330;             // real seconds per full day
const DUSK = 210;                // seconds of daylight; night is the remaining 120
const SAVE_KEY = 'lastlight-save-v1';

const T_GRASS = 0, T_FOREST = 1, T_WATER = 2, T_SAND = 3, T_ROCK = 4, T_WRECK = 5;

/* ---------------- helpers ---------------- */
function makeRng(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
function lerp(a, b, t) { return a + (b - a) * t; }
function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }
function el(id) { return document.getElementById(id); }

/* ---------------- items ---------------- */
const ITEMS = [
  { id: 'wood', label: 'Wood' }, { id: 'stone', label: 'Stone' }, { id: 'fibre', label: 'Fibre' },
  { id: 'berries', label: 'Berries' }, { id: 'iron', label: 'Iron' }, { id: 'scrap', label: 'Scrap' },
  { id: 'rawMeat', label: 'Raw meat' }, { id: 'rawFish', label: 'Raw fish' },
  { id: 'cookedMeal', label: 'Cooked meal' }, { id: 'jerky', label: 'Jerky' },
  { id: 'bandage', label: 'Bandage' }, { id: 'repairKit', label: 'Repair kit' }, { id: 'torch', label: 'Torch' },
];
const ITEM_LABEL = {};
for (const it of ITEMS) ITEM_LABEL[it.id] = it.label;

const NEED_DEFS = [
  { id: 'health', label: 'Health', color: '#e05252' },
  { id: 'hunger', label: 'Hunger', color: '#e09a3e' },
  { id: 'thirst', label: 'Thirst', color: '#4d9de0' },
  { id: 'energy', label: 'Energy', color: '#b7d977' },
  { id: 'warmth', label: 'Warmth', color: '#ff7847' },
];

/* ---------------- item icons: drawn inline SVG pictograms (Appendix A) ---------------- */
function svgWrap(inner) { return '<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">' + inner + '</svg>'; }
const ITEM_ICONS = {
  wood: svgWrap('<rect x="6" y="19" width="30" height="11" rx="5" fill="#8a5a2b"/><ellipse cx="37" cy="24.5" rx="5.5" ry="5.5" fill="#d9a860"/><ellipse cx="37" cy="24.5" rx="3.4" ry="3.4" fill="none" stroke="#8a5a2b" stroke-width="1.2"/><ellipse cx="37" cy="24.5" rx="1.4" ry="1.4" fill="#8a5a2b"/>'),
  stone: svgWrap('<polygon points="10,34 14,16 26,10 38,18 36,34" fill="#9aa0a6"/><polygon points="14,16 26,10 24,34 10,34" fill="#868d94"/><polygon points="26,10 38,18 36,34 24,34" fill="#b4bac0"/><polygon points="14,16 26,10 24,22" fill="#7c8288"/>'),
  fibre: svgWrap('<path d="M24 42 C24 30 24 20 24 8" stroke="#679c4f" stroke-width="2.4" fill="none"/><path d="M24 26 C16 24 11 17 10 8 C18 10 23 16 24 26" fill="#7fb069"/><path d="M24 26 C32 24 37 17 38 8 C30 10 25 16 24 26" fill="#95c47f"/><path d="M24 36 C18 34 14 29 13 22 C19 23 23 28 24 36" fill="#679c4f"/>'),
  berries: svgWrap('<circle cx="18" cy="28" r="7.5" fill="#7d4a9e"/><circle cx="29" cy="31" r="8.5" fill="#9357b8"/><circle cx="27" cy="20" r="6.5" fill="#8350ab"/><circle cx="15.5" cy="25" r="2" fill="#d9b8f0"/><circle cx="26.5" cy="27.5" r="2.2" fill="#d9b8f0"/><path d="M28 13 C31 8 36 6 40 7 C39 12 35 15 30 15" fill="#7fb069"/>'),
  iron: svgWrap('<polygon points="12,30 36,30 40,38 8,38" fill="#aebfd0"/><polygon points="12,30 36,30 33,22 15,22" fill="#c9d8e6"/><path d="M33 12 l1.4 3.4 3.4 1.4 -3.4 1.4 -1.4 3.4 -1.4 -3.4 -3.4 -1.4 3.4 -1.4 z" fill="#ffcf6e"/>'),
  scrap: svgWrap('<polygon points="10,32 20,14 26,20 18,36" fill="#8d99ae"/><polygon points="24,36 30,18 39,24 34,38" fill="#a7b2c4"/><polygon points="16,38 26,26 30,38" fill="#6e7a8c"/><circle cx="27" cy="27" r="1.8" fill="#2e3542"/>'),
  rawMeat: svgWrap('<path d="M14 12 C24 8 36 14 35 24 C34 33 24 37 17 32 L12 38 C10 40 7 38 8 35 C8 33 10 32 11 31 C7 24 8 15 14 12" fill="#c0452f"/><ellipse cx="22" cy="21" rx="6" ry="4" fill="#d4604c" transform="rotate(-24 22 21)"/><circle cx="9.5" cy="37.5" r="3" fill="#efe6d4"/><circle cx="14" cy="34" r="2.6" fill="#efe6d4"/>'),
  rawFish: svgWrap('<path d="M6 24 C14 13 28 10 36 17 L44 10 L42 24 L44 38 L36 31 C28 38 14 35 6 24" fill="#6fa8c9"/><path d="M6 24 C14 15 26 12 34 18 L34 30 C26 36 14 33 6 24" fill="#84bce0"/><circle cx="15" cy="21" r="2" fill="#17384d"/><path d="M24 15 C21 20 21 28 24 33" stroke="#4d7fa0" stroke-width="1.6" fill="none"/>'),
  cookedMeal: svgWrap('<path d="M20 10 C19 7 21 5 20 2 M26 10 C25 7 27 5 26 2 M32 10 C31 7 33 5 32 2" stroke="#e8d9ae" stroke-width="1.8" fill="none" stroke-linecap="round"/><path d="M8 22 L44 22 C44 32 37 40 26 40 C15 40 8 32 8 22" fill="#d99a35"/><ellipse cx="26" cy="22" rx="18" ry="4" fill="#7c4a26"/><ellipse cx="21" cy="21.4" rx="5" ry="1.8" fill="#9c6a35"/><ellipse cx="31" cy="22.4" rx="4" ry="1.5" fill="#9c6a35"/>'),
  jerky: svgWrap('<path d="M14 8 L22 8 L20 40 L12 40 Z" fill="#8e4a2f"/><path d="M28 6 L36 7 L35 38 L27 37 Z" fill="#7c3e26"/><path d="M13.4 16 L21 16 M13 24 L20.4 24 M12.6 32 L20 32 M28.4 15 L35.6 16 M28.2 23 L35.4 24 M28 31 L35.2 32" stroke="#5e2f1c" stroke-width="1.6"/>'),
  bandage: svgWrap('<circle cx="24" cy="24" r="13" fill="#f2ede2"/><circle cx="24" cy="24" r="7.5" fill="#ddd5c2"/><path d="M33 30 L42 36 L38 41 L30 34 Z" fill="#e6dfcd"/><path d="M21 18 h6 v5 h5 v6 h-5 v5 h-6 v-5 h-5 v-6 h5 z" fill="#d23b2e"/>'),
  repairKit: svgWrap('<rect x="7" y="18" width="34" height="20" rx="3" fill="#9c4a2f"/><rect x="7" y="18" width="34" height="6" fill="#b85c38"/><path d="M17 18 v-3 a7 5 0 0 1 14 0 v3" stroke="#6e3418" stroke-width="3" fill="none"/><path d="M33 26 a4.5 4.5 0 1 1 -4.4 -5.4 l3 3 2.4 -.6 .8 -2.4 a4.5 4.5 0 0 1 2.2 3.4" fill="#d9d9de"/>'),
  torch: svgWrap('<rect x="22" y="24" width="4.5" height="17" rx="2" transform="rotate(8 24 32)" fill="#8a5a2b"/><path d="M24 3 C29 9 31 13 29.5 18 C28.4 21.4 26 23 24 23 C22 23 19.6 21.4 18.5 18 C17 13 19 9 24 3" fill="#f28c28"/><path d="M24 10 C26.4 13.4 27 16 26 18.6 C25.4 20 24.6 20.8 24 20.8 C23.4 20.8 22.6 20 22 18.6 C21 16 21.6 13.4 24 10" fill="#ffd23e"/>'),
  axe: svgWrap('<rect x="21" y="10" width="5" height="30" rx="2" transform="rotate(24 24 25)" fill="#8a5a2b"/><path d="M14 8 C22 4 32 6 36 12 C30 13 24 13 18 12 Z" fill="#9aa0a6"/><path d="M14 8 C22 4 32 6 36 12 C28 10 20 10 14 8" fill="#b4bac0"/>'),
  spear: svgWrap('<rect x="22.6" y="14" width="3.6" height="30" rx="1.8" transform="rotate(28 24 29)" fill="#8a5a2b"/><path d="M31 3 L36 13 L29.4 15.4 L28 6 Z" fill="#cfd6dd"/><path d="M31 3 L36 13 L31 12 Z" fill="#eef2f5"/>'),
  bag: svgWrap('<path d="M13 16 C13 11 17 8 24 8 C31 8 35 11 35 16 L37 38 C37 41 35 42 32 42 L16 42 C13 42 11 41 11 38 Z" fill="#8a5a2b"/><path d="M13 16 C17 13 31 13 35 16 L35.6 24 C28 21 20 21 12.4 24 Z" fill="#a06a34"/><rect x="18" y="27" width="12" height="9" rx="2" fill="#6e4520"/><rect x="21.6" y="29.6" width="4.8" height="3.6" rx="1" fill="#d9a860"/><path d="M15 17 C13 24 13 31 15 38 M33 17 C35 24 35 31 33 38" stroke="#6e4520" stroke-width="2.2" fill="none"/>'),
  beacon: svgWrap('<path d="M24 4 C27.5 8 28.6 11 27.6 14 C27 16 25.6 17 24 17 C22.4 17 21 16 20.4 14 C19.4 11 20.5 8 24 4" fill="#f28c28"/><path d="M24 8.6 C25.6 10.8 26 12.4 25.4 13.8 C25 14.8 24.4 15.2 24 15.2 C23.6 15.2 23 14.8 22.6 13.8 C22 12.4 22.4 10.8 24 8.6" fill="#ffd23e"/><path d="M24 19 L15 40 M24 19 L33 40 M24 19 L24 40 M16 31 L32 31" stroke="#a8895a" stroke-width="2.6" fill="none"/><rect x="12" y="40" width="24" height="3.4" fill="#a8895a"/>'),
};

/* ---------------- shared state ---------------- */
const S = {};

function freshPlayer() {
  return {
    x: 30, y: 22, fx: 0, fy: 1, speed: 3.3,
    needs: { health: 100, hunger: 88, thirst: 84, energy: 95, warmth: 90 },
    inv: { wood: 0, stone: 0, fibre: 0, berries: 2, iron: 0, scrap: 0, rawMeat: 0, rawFish: 0, cookedMeal: 0, jerky: 0, bandage: 0, repairKit: 0, torch: 0 },
    tools: { axe: false, spear: false }, hasTorchLit: false,
    skills: { foraging: 0, crafting: 0, survival: 0 },
    stats: { crafts: 0, hunts: 0, builds: 0, distance: 0, meals: 0, nights: 0, gathered: 0 },
    collapsed: false, attackCd: 0, hurtFlash: 0, lastAttackAt: -9, drinkReadyAt: 0, deathCause: '',
  };
}

function resetState(seed) {
  S.screen = 'title'; S.seed = seed; S.rng = makeRng(seed * 104729 + 7);
  S.day = 1; S.t = 20; S.weather = 'Clear'; S.time = 0;
  S.tiles = null; S.nodes = []; S.structures = []; S.creatures = [];
  S.wreckSite = { x: 45, y: 31 };
  S.logLines = []; S.milestones = []; S.placing = null; S.channel = null;
  S.saveTimer = 0; S.over = false; S.stagedScene = null; S.hoverTile = null;
  S.deathReason = ''; S.panel = null; S.promptText = ''; S.eDown = false;
  S.lastConsequence = null;
  S.player = freshPlayer();
}

function newRun(seed) {
  resetState(seed);
  genWorld(seed);
  spawnCreatures(seed);
  S.screen = 'play';
  logLine('You wake beside the wreckage of your plane. Survive 7 days. Build the beacon.', 'warn');
  logLine('Gather wood and stone. Make a fire before dark.');
  buildTileLayer();
  refreshHUD();
}

/* ---------------- HUD ---------------- */
const NEED_BARS = {};   // id -> {fill, val}
function buildNeeds() {
  const box = el('needs');
  box.innerHTML = '';
  for (const d of NEED_DEFS) {
    const row = document.createElement('div');
    row.className = 'need';
    row.innerHTML = '<div class="need-label"><span>' + d.label + '</span><span class="nv">100</span></div>' +
      '<div class="need-track"><div class="need-fill" style="background:' + d.color + ';width:100%"></div></div>';
    box.appendChild(row);
    NEED_BARS[d.id] = { fill: row.querySelector('.need-fill'), val: row.querySelector('.nv') };
  }
  el('btn-bag').innerHTML = '<span class="slot-icon">' + ITEM_ICONS.bag + '</span><span class="slot-name">Bag</span>';
}

let slotSignature = '';
function refreshSlotBar() {
  const p = S.player; if (!p) return;
  let sig = '';
  for (const it of ITEMS) sig += p.inv[it.id] + ',';
  sig += (p.tools.axe ? 'a' : '') + (p.tools.spear ? 's' : '') + (p.hasTorchLit ? 'L' : '');
  if (sig === slotSignature) return;
  slotSignature = sig;
  let html = '';
  for (const it of ITEMS) {
    const n = p.inv[it.id];
    if (n <= 0) continue;
    const lit = (it.id === 'torch' && p.hasTorchLit) ? ' lit' : '';
    html += '<div class="inv-slot' + lit + '"><span class="slot-icon">' + ITEM_ICONS[it.id] + '</span>' +
      '<span class="slot-name">' + it.label + '</span><span class="slot-count">' + n + '</span></div>';
  }
  if (p.hasTorchLit && p.inv.torch <= 0) {
    html += '<div class="inv-slot lit"><span class="slot-icon">' + ITEM_ICONS.torch + '</span><span class="slot-name">Torch</span></div>';
  }
  if (p.tools.axe) html += '<div class="inv-slot tool"><span class="slot-icon">' + ITEM_ICONS.axe + '</span><span class="slot-name">Stone Axe</span></div>';
  if (p.tools.spear) html += '<div class="inv-slot tool"><span class="slot-icon">' + ITEM_ICONS.spear + '</span><span class="slot-name">Spear</span></div>';
  el('inv-strip').innerHTML = html;
}

const BEACON_COST = { wood: 40, stone: 25, iron: 10, scrap: 5 };
let trackerHTML = '';
function updateGoalTracker() {
  const p = S.player; if (!p) return;
  const beacon = S.structures.find(s => s.type === 'beacon');
  const craftLvl = skillLevel(p.skills.crafting);
  let pill, pillCls, line, body = '';
  if (beacon && beacon.lit) {
    pill = 'LIT'; pillCls = 'lit';
    line = 'Beacon lit — rescue inbound';
  } else if (beacon) {
    pill = 'BUILT'; pillCls = 'built';
    line = 'Built — light it at a campfire';
    const torchOk = p.hasTorchLit || p.inv.torch >= 1;
    const fireOk = !!litFireWithin(p.x, p.y, 8);
    body = '<div class="gt-line"><span class="' + (torchOk ? 'ok' : 'lack') + '">' + (torchOk ? '✓' : '✗') + ' Carry a lit torch (or a torch to light at the fire)</span></div>' +
      '<div class="gt-line"><span class="' + (fireOk ? 'ok' : 'lack') + '">' + (fireOk ? '✓' : '✗') + ' Stand by a lit campfire (within 8 tiles)</span></div>';
  } else {
    const unlocked = S.day >= 4 || craftLvl >= 3;
    let stocked = 0, affordable = true;
    const parts = [];
    for (const id of ['wood', 'stone', 'iron', 'scrap']) {
      const have = p.inv[id], need = BEACON_COST[id];
      if (have >= need) stocked++; else affordable = false;
      parts.push(ITEM_LABEL[id] + ' ' + have + '/' + need + (have >= need ? ' ✓' : ''));
    }
    const mats = '<div class="gt-line">' + parts.join(' · ') + '</div>';
    const daysLeft = 7 - S.day;
    const sub = '<div class="gt-sub">Parts ' + stocked + '/4 stocked · ' + (daysLeft <= 0 ? 'Last day' : daysLeft + ' days left') + '</div>';
    if (!unlocked) {
      pill = 'LOCKED'; pillCls = 'locked';
      line = 'Unlocks Day 4 or Crafting Lv 3 — currently Day ' + S.day + ', Lv ' + craftLvl;
    } else if (affordable) {
      pill = 'READY'; pillCls = 'ready';
      line = 'All parts stocked — build the beacon';
    } else {
      pill = 'BUILD'; pillCls = '';
      line = 'Stock the four parts to build the beacon';
    }
    body = mats + sub;
  }
  const html = '<div class="gt-head"><span class="gt-icon">' + ITEM_ICONS.beacon + '</span>' +
    '<span class="gt-title">RESCUE BEACON</span><span class="gt-pill ' + pillCls + '">' + pill + '</span></div>' +
    '<div class="gt-line">' + line + '</div>' + body;
  if (html !== trackerHTML) { trackerHTML = html; el('goalTracker').innerHTML = html; }
}

function refreshHUD() {
  if (!S.player) return;
  const p = S.player;
  el('hud-day').textContent = 'Day ' + S.day + ' / 7';
  el('hud-clock').textContent = clockText(S.t);
  el('hud-weather').textContent = S.weather;
  el('hud-phase').textContent = isNight() ? 'Night' : 'Daylight';
  for (const d of NEED_DEFS) {
    const bar = NEED_BARS[d.id]; if (!bar) continue;
    const max = d.id === 'health' ? maxHealth() : 100;
    const v = clamp(p.needs[d.id], 0, max);
    bar.fill.style.width = (v / max * 100).toFixed(1) + '%';
    bar.fill.classList.toggle('low', v < 25);
    bar.val.textContent = Math.round(v);
  }
  updateGoalTracker();
  renderLedger();
  refreshSlotBar();
  const prompt = el('prompt');
  if (S.promptText && S.screen === 'play') { prompt.innerHTML = S.promptText; prompt.classList.remove('hidden'); }
  else prompt.classList.add('hidden');
  const pw = el('progressWrap');
  if (S.channel && S.screen === 'play') {
    pw.classList.remove('hidden');
    el('progressFill').style.width = clamp(S.channel.t / S.channel.dur * 100, 0, 100).toFixed(1) + '%';
    el('progressLabel').textContent = S.channel.label;
  } else pw.classList.add('hidden');
  const hint = el('placeHint');
  if (S.placing && S.screen === 'play') {
    hint.textContent = 'Placing ' + STRUCT_DEFS[S.placing].name + ' — click a free tile • Esc to cancel';
    hint.classList.remove('hidden');
  } else hint.classList.add('hidden');
  if (S.panel === 'bag') syncBagPanel();
}

/* ---------------- main loop ---------------- */
let lastTs = 0;
function frame(ts) {
  requestAnimationFrame(frame);
  const now = ts / 1000;
  const dt = Math.min(0.05, lastTs ? now - lastTs : 0.016);
  lastTs = now;
  S.time += dt;
  if (S.screen === 'play' && !S.stagedScene && !S.pausedGame) {
    updateCycle(dt);
    if (S.screen === 'play') {
      updatePlayer(dt);
      updateCreatures(dt);
      updateStructures(dt);
      updateNodes(dt);
      updateNeeds(dt);
      S.saveTimer += dt;
      if (S.saveTimer >= 10) { S.saveTimer = 0; saveGame(); }
    }
  }
  if (S.player) S.player.hurtFlash = Math.max(0, S.player.hurtFlash - dt * 2.2);
  refreshHUD();
  draw(dt);
}

/* ---------------- boot ---------------- */
if (typeof window !== 'undefined') {
  window.addEventListener('load', () => {
    buildNeeds();
    initRender();
    resetState(7);
    genWorld(7);
    spawnCreatures(7);
    buildTileLayer();
    wireUI();
    if (hasSave()) el('btn-continue').classList.remove('hidden');
    const staged = applyStaging();
    if (!staged) S.screen = 'title';
    el('hud').classList.toggle('hidden', S.screen === 'title');
    requestAnimationFrame(frame);
  });
}
