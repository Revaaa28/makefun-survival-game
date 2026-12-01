/* LASTLIGHT — building.js: structure defs, placement rules, the beacon itself. */
'use strict';

const STRUCT_DEFS = {
  campfire: { name: 'Campfire', key: '1', kit: 'campfireKit' },
  tent: { name: 'Tent', key: '2', kit: 'tentKit' },
  cabin: { name: 'Cabin', key: '3', kit: 'cabinKit' },
  rack: { name: 'Drying Rack', key: '4', kit: 'rackKit' },
  snare: { name: 'Snare', key: '5', kit: 'snareKit' },
  beacon: { name: 'Rescue Beacon', key: '6', kit: null },
};
const PLACEABLE = ['campfire', 'tent', 'cabin', 'rack', 'snare', 'beacon'];

function facingTile() {
  const p = S.player;
  const dx = Math.round(p.fx), dy = Math.round(p.fy);
  return { x: Math.floor(p.x) + dx, y: Math.floor(p.y) + dy };
}

function placeCheck(type, tx, ty) {
  const p = S.player;
  if (tx < 0 || ty < 0 || tx >= WORLD_W || ty >= WORLD_H) return 'No room there.';
  const t = tileAt(tx, ty);
  if (t === T_WATER) return 'Too wet — pick dry ground.';
  if (type === 'beacon' && t === T_WRECK) return 'The beacon needs solid ground beside the wreck, not on it.';
  if (nodeAt(tx, ty)) return 'Something is growing there.';
  if (structureAtTile(tx, ty)) return 'Already built on.';
  if (Math.floor(p.x) === tx && Math.floor(p.y) === ty) return 'You are standing there.';
  return null;
}

function makeStructure(type, tx, ty) {
  const st = { type: type, x: tx, y: ty };
  if (type === 'campfire') { st.fuel = 0; st.lit = false; st.queued = false; st.queuedT = 0; }
  if (type === 'rack') { st.contents = null; st.timer = 0; }
  if (type === 'snare') { st.ready = false; st.timer = 45; }
  if (type === 'beacon') { st.lit = false; }
  return st;
}

function placeStructure(type) {
  const p = S.player;
  const kit = STRUCT_DEFS[type].kit;
  if (kit && (p.inv[kit] || 0) <= 0) { logLine('You need a ' + STRUCT_DEFS[type].name + ' Kit first — craft one (C).', 'warn'); S.placing = null; return false; }
  const ft = facingTile();
  const err = placeCheck(type, ft.x, ft.y);
  if (err) { logLine(err, 'warn'); S.placing = null; return false; }
  if (kit) p.inv[kit]--;
  const st = makeStructure(type, ft.x, ft.y);
  S.structures.push(st);
  p.stats.builds++;
  addXP('crafting', 8);
  if (kit) {
    const gains = {
      campfire: 'cook & warm beside it once lit (1 Wood)',
      tent: 'sleep through the night — Energy to 88',
      cabin: 'sleep soundly — Energy to 100, +14 Health',
      rack: 'dries raw meat into jerky',
      snare: 'a rabbit every ' + st.timer + 's',
    };
    if (gains[type]) noteConsequence(KIT_LABEL[kit] + ' 1', gains[type]);
  }
  logLine('You built a ' + STRUCT_DEFS[type].name + '.', 'good');
  if (type === 'cabin') fireMilestone('cabinRaised');
  if (type === 'beacon') { fireMilestone('beaconReady'); toast('Beacon built — light it at a campfire'); }
  S.placing = null;
  refreshHUD();
  return true;
}

function removeStructure(st) {
  S.structures = S.structures.filter(s => s !== st);
}

/* ---------------- the beacon ---------------- */
function beaconUnlocked() {
  return S.day >= 4 || skillLevel(S.player.skills.crafting) >= 3;
}
function beaconBuilt() {
  for (const st of S.structures) if (st.type === 'beacon') return st;
  return null;
}
function beaconPartsStocked() {
  const inv = S.player.inv;
  let n = 0;
  for (const k in BEACON_COST) if ((inv[k] || 0) >= BEACON_COST[k]) n++;
  return n;
}
function tryPlaceBeacon() {
  const p = S.player;
  if (beaconBuilt()) { logLine('The beacon is already built.', 'warn'); return; }
  if (!beaconUnlocked()) { logLine('The Beacon unlocks on Day 4, or at Crafting level 3.', 'warn'); return; }
  if (!canAfford(BEACON_COST)) { logLine('The Beacon needs ' + costText(BEACON_COST) + '.', 'warn'); return; }
  const ft = facingTile();
  const err = placeCheck('beacon', ft.x, ft.y);
  if (err) { logLine(err, 'warn'); return; }
  for (const k in BEACON_COST) p.inv[k] -= BEACON_COST[k];
  placeStructureBeaconAt(ft.x, ft.y);
}
function placeStructureBeaconAt(tx, ty) {
  const p = S.player;
  S.structures.push(makeStructure('beacon', tx, ty));
  p.stats.builds++;
  addXP('crafting', 8);
  logLine('You built the Rescue Beacon. Light it from a campfire.', 'good');
  fireMilestone('beaconReady');
  noteConsequence(paidText(BEACON_COST), 'Rescue Beacon — light it to be rescued');
  toast('Beacon built — light it at a campfire');
  refreshHUD();
}

function tryLightBeacon() {
  const p = S.player;
  const b = beaconBuilt();
  if (!b) { logLine('There is no beacon to light.', 'warn'); return; }
  if (b.lit) return;
  const fire = litFireWithin(p.x, p.y, 8);
  if (!fire) { logLine('Stand near a lit campfire to carry the flame to the beacon.', 'warn'); return; }
  if (!p.hasTorchLit) {
    if (p.inv.torch > 0) {
      p.inv.torch--;
      logLine('You light a torch at the fire and carry the flame across.', 'good');
    } else {
      logLine('You need a torch to carry the flame from the fire.', 'warn');
      return;
    }
  } else {
    logLine('You touch your lit torch to the beacon oil.', 'good');
  }
  b.lit = true;
  p.hasTorchLit = false;
  toast('BEACON LIT');
  logLine('THE BEACON IS LIT. Smoke climbs into the sky.', 'mile');
  winGame();
}
