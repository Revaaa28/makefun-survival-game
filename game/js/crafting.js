/* LASTLIGHT — crafting.js: the 12 recipes and the crafting panel.
   The panel's "On hand" line keeps it honest about the player's real counts. */
'use strict';

const RECIPES = [
  { id: 'axe', name: 'Stone Axe', desc: 'Chops and mines at full speed.', cost: { wood: 2, stone: 2, fibre: 1 }, kind: 'tool' },
  { id: 'spear', name: 'Spear', desc: 'A real weapon. Two hits kill a wolf.', cost: { wood: 3, fibre: 2, flint: 1 }, kind: 'tool' },
  { id: 'torch', name: 'Torch', desc: 'Light and warmth while it burns.', cost: { wood: 1, fibre: 1 }, kind: 'consumable' },
  { id: 'campfireKit', name: 'Campfire Kit', desc: 'Place it, light it, cook beside it.', cost: { stone: 5, wood: 3 }, kind: 'kit' },
  { id: 'snareKit', name: 'Snare Kit', desc: 'Catches a rabbit every 45 seconds.', cost: { fibre: 3, wood: 1 }, kind: 'kit' },
  { id: 'rackKit', name: 'Drying Rack Kit', desc: 'Turns raw meat into jerky.', cost: { wood: 4, fibre: 2 }, kind: 'kit' },
  { id: 'tentKit', name: 'Tent Kit', desc: 'Sleep safely through the night.', cost: { fibre: 5, wood: 3 }, kind: 'kit' },
  { id: 'cabinKit', name: 'Cabin Kit', desc: 'A real shelter. Needs Crafting level 2.', cost: { wood: 12, stone: 6, fibre: 4 }, kind: 'kit', reqCrafting: 2 },
  { id: 'bandage', name: 'Bandage', desc: 'Restores 28 health.', cost: { fibre: 3 }, kind: 'consumable' },
  { id: 'cookedMeal', name: 'Cooked Meal', desc: 'Cooked at a lit campfire. +55 hunger, +8 health.', cost: { rawMeat: 1, berries: 1 }, kind: 'cook' },
  { id: 'jerkyMake', name: 'Dry Meat → Jerky', desc: 'Hang raw meat on a drying rack.', cost: { rawMeat: 1 }, kind: 'rack' },
  { id: 'repairKit', name: 'Repair Kit', desc: '+15 health, +30 warmth. Wreck salvage at its best.', cost: { scrap: 2, fibre: 1 }, kind: 'consumable' },
];

const KIT_TO_STRUCT = { campfireKit: 'campfire', snareKit: 'snare', rackKit: 'rack', tentKit: 'tent', cabinKit: 'cabin' };

function recipeById(id) { for (const r of RECIPES) if (r.id === id) return r; return null; }
function canAfford(cost) { for (const k in cost) if ((S.player.inv[k] || 0) < cost[k]) return false; return true; }
function costText(cost) {
  return Object.keys(cost).map(k => {
    const label = k === 'flint' ? 'Flint' : ITEM_LABEL[k];
    const have = S.player.inv[k] || 0;
    return label + ' ' + cost[k] + (have < cost[k] ? ' <span class="lack">(have ' + have + ')</span>' : '');
  }).join(' · ');
}
function paidText(cost) {
  return Object.keys(cost).map(k => (k === 'flint' ? 'Flint' : ITEM_LABEL[k]) + ' ' + cost[k]).join(' · ');
}
function onHandText() {
  const inv = S.player.inv;
  return 'On hand: ' + ['wood', 'stone', 'fibre', 'berries'].map(k => ITEM_LABEL[k] + ' ' + (inv[k] || 0)).join(' · ');
}

function craftBlockReason(r) {
  const p = S.player;
  if (r.reqCrafting && skillLevel(p.skills.crafting) < r.reqCrafting) return 'Needs Crafting level ' + r.reqCrafting;
  if (r.kind === 'tool' && p.tools[r.id]) return 'Already made';
  if (r.kind === 'cook' && !litFireWithin(p.x, p.y, 3)) return 'Needs a lit campfire within reach';
  if (r.kind === 'rack') {
    let rack = null;
    for (const st of S.structures) if (st.type === 'rack' && dist(p.x, p.y, st.x + 0.5, st.y + 0.5) <= 3) rack = st;
    if (!rack) return 'Needs a drying rack within reach';
    if (rack.contents) return 'Rack is busy';
  }
  if (!canAfford(r.cost)) return 'Not enough materials';
  return null;
}

function craftRecipe(id) {
  const p = S.player;
  const r = recipeById(id);
  if (!r) return;
  const blocked = craftBlockReason(r);
  if (blocked) { logLine(blocked + '.', 'warn'); return; }
  if (r.kind === 'cook') {
    const fire = litFireWithin(p.x, p.y, 3);
    if (fire.queued) { logLine('The fire is already cooking something.', 'warn'); return; }
  }
  const cost = r.cost;
  for (const k in cost) p.inv[k] -= cost[k];
  p.stats.crafts++;
  addXP('crafting', 10);
  let ledgerGain = null;
  if (r.kind === 'tool') {
    p.tools[r.id] = true;
    logLine('You crafted a ' + r.name + '.', 'good');
    toast('Crafted: ' + r.name);
    ledgerGain = r.name + ' — ' + r.desc.replace(/\.$/, '');
  } else if (r.kind === 'kit') {
    p.inv[r.id] = (p.inv[r.id] || 0) + 1;
    logLine('You packed a ' + r.name + '. Press B or V to build it.', 'good');
    ledgerGain = r.name + ' — ' + r.desc.replace(/\.$/, '');
  } else if (r.kind === 'cook') {
    const fire = litFireWithin(p.x, p.y, 3);
    fire.queued = true; fire.queuedT = 6;
    logLine('You set the meal over the fire. (6s)', 'good');
    ledgerGain = 'Cooked Meal — ready in ' + fire.queuedT + 's';
  } else if (r.kind === 'rack') {
    let hung = null;
    for (const st of S.structures) if (st.type === 'rack' && dist(p.x, p.y, st.x + 0.5, st.y + 0.5) <= 3 && !st.contents) { st.contents = 'meat'; st.timer = 20; hung = st; break; }
    logLine('You hang the meat on the rack. (20s)', 'good');
    if (hung) ledgerGain = 'Jerky — ready in ' + hung.timer + 's';
  } else {
    p.inv[r.id] = (p.inv[r.id] || 0) + 1;
    logLine('You crafted a ' + r.name + '.', 'good');
    ledgerGain = r.name + ' — ' + r.desc.replace(/\.$/, '');
  }
  if (ledgerGain) noteConsequence(paidText(r.cost), ledgerGain);
  if (S.panel === 'craft') renderCraftPanel();
  if (S.panel === 'bag') syncBagPanel();
}

/* ---------------- panel ---------------- */
function renderCraftPanel() {
  const panel = el('panel');
  if (!panel) return;
  let html = '<button class="panel-close" id="panel-close">✕</button>' +
    '<h3>CRAFTING</h3>' +
    '<div class="panel-sub">' + onHandText() + '<br>Crafting Lv ' + skillLevel(S.player.skills.crafting) + ' — every craft teaches you something.</div>';
  for (const r of RECIPES) {
    const blocked = craftBlockReason(r);
    html += '<div class="recipe"><div class="r-head"><span class="r-name">' + r.name + '</span>' +
      '<button data-craft="' + r.id + '"' + (blocked ? ' disabled' : '') + '>' + (blocked ? '—' : 'Craft') + '</button></div>' +
      '<div class="r-cost">' + costText(r.cost) + '</div>' +
      '<div class="r-desc">' + r.desc + '</div>' +
      (blocked ? '<div class="r-lock">' + blocked + '</div>' : '') + '</div>';
  }
  panel.innerHTML = html;
  panel.querySelectorAll('[data-craft]').forEach(b => b.addEventListener('click', () => craftRecipe(b.dataset.craft)));
  const close = el('panel-close');
  if (close) close.addEventListener('click', closePanel);
}
