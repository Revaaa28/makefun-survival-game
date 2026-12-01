/* LASTLIGHT — staging.js: deterministic screenshot scenes (?scene=…&seed=7).
   Every figure set here is real state — the HUD reads it back, nothing is faked. */
'use strict';

function setNeed(id, v) { S.player.needs[id] = v; }
function give(id, n) { S.player.inv[id] = (S.player.inv[id] || 0) + n; }
function face(angle) { S.player.fx = Math.cos(angle); S.player.fy = Math.sin(angle); }
function buildAt(type, x, y, opts) {
  const st = makeStructure(type, x, y);
  if (opts) for (const k in opts) st[k] = opts[k];
  S.structures.push(st);
  return st;
}
function creatureAt(type, x, y, opts) {
  const c = mkCreature(type, x, y, null);
  if (opts) for (const k in opts) c[k] = opts[k];
  S.creatures.push(c);
  return c;
}
function stageLog(lines) {
  S.logLines = lines.map(([text, cls]) => ({ text: text, cls: cls || '' }));
  renderLog();
}
/* Scene composition: the spawn meadow is the camp — clear scan-grown nodes
   from its heart, keeping the fixed starter grove that frames it. */
const GROVE = ['27,20', '33,24', '28,24', '32,20', '34,22', '29,21', '31,23'];
function clearCampNodes() {
  S.nodes = S.nodes.filter(n => {
    const inRect = n.x >= 27 && n.x <= 33 && n.y >= 19 && n.y <= 25;
    return !inRect || GROVE.includes(n.x + ',' + n.y);
  });
}

function applyStaging() {
  const q = new URLSearchParams(location.search);
  const scene = q.get('scene');
  if (!scene) return false;
  const seed = parseInt(q.get('seed') || '7', 10);
  resetState(seed);
  genWorld(seed);
  S.creatures = [];
  S.stagedScene = scene;
  const p = S.player;
  /* Staged inventories are absolute: start from an empty pack, then stock it. */
  p.inv = { wood: 0, stone: 0, fibre: 0, berries: 0, iron: 0, scrap: 0, rawMeat: 0, rawFish: 0, cookedMeal: 0, jerky: 0, bandage: 0, repairKit: 0, torch: 0 };

  if (scene === 'cover') {
    clearCampNodes();
    S.day = 3; S.t = 92; S.weather = 'Clear';
    p.x = 30.5; p.y = 23.5; face(-2.2);
    setNeed('health', 88); setNeed('hunger', 74); setNeed('thirst', 81); setNeed('warmth', 92); setNeed('energy', 77);
    p.skills.crafting = 170;
    give('wood', 14); give('stone', 9); give('iron', 3); give('scrap', 2); give('fibre', 6); give('berries', 4);
    give('cookedMeal', 1); give('bandage', 1); give('torch', 2); give('rawMeat', 1);
    p.tools.axe = true; p.tools.spear = true;
    p.stats.crafts = 11; p.stats.builds = 4; p.stats.gathered = 58; p.stats.hunts = 2; p.stats.meals = 5; p.stats.nights = 2;
    buildAt('cabin', 28, 21);
    buildAt('campfire', 30, 22, { lit: true, fuel: 74 });
    buildAt('rack', 32, 21, { contents: 'meat', timer: 11 });
    buildAt('snare', 27, 24, { ready: true, timer: 0 });
    creatureAt('deer', 24.5, 27.5);
    creatureAt('rabbit', 34.5, 25.5);
    S.milestones = ['firstFire', 'firstMeal', 'firstCooked', 'nightSurvived', 'cabinRaised'];
    S.stagedCam = { x: 30.5, y: 23.0, zoom: 1.15 };
    stageLog([
      ['The meat on the rack has dried into jerky.', 'good'],
      ['Dawn of Day 3. You survived the night.', 'good'],
      ['The sky is clear.'],
    ]);
  } else if (scene === 'craft') {
    clearCampNodes();
    S.day = 2; S.t = 66; S.weather = 'Clear';
    /* Facing south puts the placed snare on the camera side of the player,
       where the frame can actually see it (a north tile hides behind him). */
    p.x = 30.5; p.y = 22.5; face(1.1);
    /* Hunger sits well below the cover scene's: the morning's work shows. */
    setNeed('health', 96); setNeed('hunger', 47); setNeed('thirst', 88); setNeed('warmth', 95); setNeed('energy', 86);
    /* Stocked BEFORE the craft: the snare below is made and placed through
       the game's own craft + build paths, so the log lines, the panel's
       counts and the hotbar all read the real post-spend state — Fibre 5→2
       and Wood 15→14 for the kit, the kit itself spent on the placed snare. */
    give('wood', 15); give('stone', 11); give('fibre', 5); give('berries', 3);
    p.stats.crafts = 3; p.stats.gathered = 31;
    stageLog([
      ['+1 Wood — Tree has 2 hits left', 'good'],
    ]);
    craftRecipe('snareKit');
    placeStructure('snare');
    S.panel = 'craft';
    S.stagedCam = { x: 30.5, y: 22.5, zoom: 1.05 };
  } else if (scene === 'night') {
    clearCampNodes();
    S.day = 4; S.t = 258; S.weather = 'Clear';
    p.x = 30.5; p.y = 22.5; face(2.6);
    setNeed('health', 82); setNeed('hunger', 61); setNeed('thirst', 70); setNeed('warmth', 58); setNeed('energy', 44);
    p.skills.crafting = 170;
    give('wood', 22); give('stone', 12); give('iron', 4); give('scrap', 1); give('cookedMeal', 1); give('jerky', 1);
    p.tools.spear = true; p.hasTorchLit = true;
    p.stats.crafts = 14; p.stats.builds = 5; p.stats.gathered = 74; p.stats.hunts = 3; p.stats.meals = 7; p.stats.nights = 3;
    buildAt('tent', 29, 21);
    buildAt('campfire', 30, 24, { lit: true, fuel: 96 });
    const w = creatureAt('wolf', 32.5, 25.5, { hp: 6, maxHp: 6 });
    w.anchor = true;
    S.milestones = ['firstFire', 'firstMeal', 'firstCooked', 'nightSurvived'];
    S.stagedCam = { x: 30.5, y: 23.2, zoom: 1.1 };
    stageLog([
      ['Night 4 falls — wolves are hunting. Stay near the fire.', 'warn'],
      ['You light a torch. The dark pulls back a little.', 'good'],
    ]);
  } else if (scene === 'win') {
    S.day = 6; S.t = 26; S.weather = 'Clear';
    p.x = 41.5; p.y = 29.5; face(0.75);
    setNeed('health', 91); setNeed('hunger', 68); setNeed('thirst', 77); setNeed('warmth', 88); setNeed('energy', 83);
    p.skills.crafting = 210;
    give('wood', 6); give('stone', 4); give('fibre', 3); give('cookedMeal', 1); give('bandage', 1);
    p.tools.axe = true; p.tools.spear = true;
    p.stats.crafts = 23; p.stats.hunts = 6; p.stats.builds = 9; p.stats.gathered = 121; p.stats.meals = 11; p.stats.nights = 5;
    buildAt('beacon', 44, 30, { lit: true });
    buildAt('campfire', 40, 31, { lit: true, fuel: 88 });
    S.milestones = ['firstFire', 'firstMeal', 'firstCooked', 'nightSurvived', 'cabinRaised', 'beaconReady'];
    S.stagedCam = { x: 42.5, y: 29.8, zoom: 1.2 };
    stageLog([
      ['THE BEACON IS LIT. Smoke climbs into the sky.', 'mile'],
      ['You touch your lit torch to the beacon oil.', 'good'],
    ]);
    /* The win scene ends on the real end screen: same ledger, same score. */
    S.over = true;
    showEndScreen(true, 'The beacon burns. By dawn a rescue plane banks over the valley — and this time, it is coming for you.');
    el('hud').classList.remove('hidden');
  } else {
    S.stagedScene = null;
    return false;
  }

  buildTileLayer();
  S.screen = 'play';
  el('title-screen').classList.add('hidden');
  el('hud').classList.remove('hidden');
  if (S.panel === 'craft') syncPanels();
  refreshHUD();
  return true;
}
