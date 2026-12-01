/* LASTLIGHT — gather.js: the gather channel (harvest, refuel, fish, mine),
   node respawn, and structure upkeep (fire fuel, drying rack, snare). */
'use strict';

const NODE_YIELDS = {
  tree: ['wood', 'wood', 'fibre'],
  bush: ['berries', 'fibre', 'berries'],
  rock: ['stone', 'stone', 'flint'],
  ironrock: ['iron', 'stone', 'iron'],
  wreck: ['scrap', 'iron', 'scrap'],
  grass: ['fibre', 'fibre', 'fibre'],
};
const NODE_NAMES = { tree: 'Tree', bush: 'Berry bush', rock: 'Rock', ironrock: 'Iron rock', wreck: 'Wreckage', grass: 'Grass tuft' };

function gatherTimeFor(node) {
  const t = 1.6 * (node.hp / node.maxHp);
  return t * Math.pow(0.95, skillLevel(S.player.skills.crafting) - 1);
}
function refuelTime() { return 1.2; }
function fishTime() { return 1.8 * Math.pow(0.95, skillLevel(S.player.skills.crafting) - 1); }
function mineFireTime() { return 2.2; }

function startChannel(kind, seconds, label, onDone) {
  S.channel = { kind: kind, t: 0, dur: seconds, label: label, onDone: onDone, done: false };
}
function cancelChannel() { S.channel = null; }

/* Called from input.js on E with no other target. Priority: node, snare, rack, mine. */
function tryHarvest() {
  const p = S.player;
  if (p.collapsed || S.channel) return;
  const tx = Math.floor(p.x), ty = Math.floor(p.y);
  const node = nodeAt(tx, ty) || (() => {
    const cand = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
    for (const [dx, dy] of cand) { const n = nodeAt(tx + dx, ty + dy); if (n) return n; }
    return null;
  })();
  if (node) {
    const label = 'Gathering ' + ITEM_LABEL[NODE_YIELDS[node.type][0]].toLowerCase() + '…';
    startChannel('gather', gatherTimeFor(node), label, () => finishHarvest(node));
    return;
  }
  const st = nearestStructure(p.x, p.y, 1.8);
  if (st && st.type === 'snare' && st.ready) {
    st.ready = false; st.timer = 45;
    p.inv.rawMeat++;
    logLine('The snare holds a rabbit. +1 Raw Meat', 'good');
    addXP('foraging', 8);
    return;
  }
  if (st && st.type === 'rack' && st.contents) {
    const c = st.contents;
    st.contents = null; st.timer = 0;
    if (c === 'meat') { p.inv.jerky++; logLine('You take down the finished jerky. +1 Jerky', 'good'); }
    else { p.inv.rawFish++; logLine('The fish was not done drying — you take it back raw. +1 Raw Fish'); }
    return;
  }
  const fire = structureAtTile(tx, ty) || nearestStructure(p.x, p.y, 1.8);
  if (fire && fire.type === 'campfire') {
    startChannel('mine', mineFireTime(), 'Breaking up the fire ring…', () => {
      removeStructure(fire);
      p.inv.stone += 2;
      logLine('You break up the fire ring. +2 Stone', 'good');
    });
    return;
  }
  logLine('Nothing to gather here.');
}

function finishHarvest(node) {
  const p = S.player;
  node.hp--;
  const table = NODE_YIELDS[node.type];
  const idxInCycle = node.maxHp - node.hp - 1;
  let item = table[Math.min(idxInCycle, table.length - 1)];
  /* Foraging level 4+: the top tier of a node pays one extra of its first yield. */
  const bonus = skillLevel(p.skills.foraging) >= 4 && node.hp === 0 ? 1 : 0;
  p.inv[item] = (p.inv[item] || 0) + 1 + bonus;
  p.stats.gathered += 1 + bonus;
  addXP('foraging', 5);
  addXP('crafting', 2);
  logLine('+' + (1 + bonus) + ' ' + (item === 'flint' ? 'Flint' : ITEM_LABEL[item]) + (node.hp > 0 ? ' — ' + NODE_NAMES[node.type] + ' has ' + node.hp + ' hits left' : ''), 'good');
  if (node.hp <= 0) {
    node.alive = false;
    node.respawnT = node.type === 'grass' ? 30 : 60;
    if (node.type === 'tree') logLine('The tree crashes down.');
    if (node.type === 'wreck') logLine('That piece of wreckage is picked clean — for now.');
  }
}

function updateNodes(dt) {
  for (const n of S.nodes) {
    if (!n.alive && n.type !== 'wreck') {
      n.respawnT -= dt;
      if (n.respawnT <= 0) { n.alive = true; n.hp = n.maxHp; }
    }
  }
}

function updateStructures(dt) {
  const fireMul = weatherFireMul();
  for (const st of S.structures) {
    if (st.type === 'campfire') {
      if (st.lit && st.fuel > 0) {
        st.fuel -= dt * fireMul;
        if (st.fuel <= 0) {
          st.fuel = 0; st.lit = false;
          logLine('The campfire burns out.', 'warn');
        }
      }
      if (st.queued) {
        st.queuedT -= dt;
        if (st.queuedT <= 0) {
          st.queued = false;
          S.player.inv.cookedMeal++;
          addXP('crafting', 6);
          fireMilestone('firstCooked');
          logLine('The meal is cooked. +1 Cooked Meal', 'good');
        }
      }
    } else if (st.type === 'rack') {
      if (st.contents) {
        st.timer -= dt;
        if (st.timer <= 0) {
          if (st.contents === 'meat') { st.contents = 'jerky'; logLine('The meat on the rack has dried into jerky.', 'good'); }
          else { st.contents = null; logLine('The fish on the rack spoiled and fell apart.', 'warn'); }
        }
      }
    } else if (st.type === 'snare') {
      if (!st.ready) {
        st.timer -= dt;
        if (st.timer <= 0) { st.ready = true; logLine('The snare rustles — something is caught.', 'good'); }
      }
    }
  }
}
