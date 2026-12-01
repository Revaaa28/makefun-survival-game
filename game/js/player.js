/* LASTLIGHT — player.js: movement, the interaction prompt, channels, fishing. */
'use strict';

function updatePlayer(dt) {
  const p = S.player;
  if (p.swingT === undefined) p.swingT = 0;
  if (p.bob === undefined) p.bob = 0;
  if (p.swingT > 0) p.swingT -= dt;

  /* channel progress (movement cancels — handled in input) */
  if (S.channel) {
    S.channel.t += dt;
    if (S.channel.t >= S.channel.dur && !S.channel.done) {
      S.channel.done = true;
      const cb = S.channel.onDone;
      S.channel = null;
      cb();
    }
  }

  if (p.collapsed) { refreshPrompt(); return; }

  const keys = S.keys || {};
  let mx = 0, my = 0;
  if (!S.channel) {
    if (keys['KeyW'] || keys['ArrowUp']) my -= 1;
    if (keys['KeyS'] || keys['ArrowDown']) my += 1;
    if (keys['KeyA'] || keys['ArrowLeft']) mx -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) mx += 1;
  }
  if (mx !== 0 || my !== 0) {
    const len = Math.hypot(mx, my);
    mx /= len; my /= len;
    p.fx = mx; p.fy = my;
    const speed = p.needs.energy < 15 ? 3.1 : 4.4;
    const nx = p.x + mx * speed * dt, ny = p.y + my * speed * dt;
    const blocked = (x, y) => {
      if (!tilePassable(Math.floor(x), Math.floor(y))) return true;
      if (nodeBlocks(nodeAt(Math.floor(x), Math.floor(y)))) return true;
      const st = structureAtTile(Math.floor(x), Math.floor(y));
      return !!st && st.type !== 'campfire';
    };
    const oldX = p.x, oldY = p.y;
    if (!blocked(nx, p.y)) p.x = nx;
    if (!blocked(p.x, ny)) p.y = ny;
    p.x = clamp(p.x, 0.6, WORLD_W - 0.6);
    p.y = clamp(p.y, 0.6, WORLD_H - 0.6);
    p.bob += dt * 9;
    p.stats.distance += Math.hypot(p.x - oldX, p.y - oldY);
  }
  refreshPrompt();
}

function waterAdjacent() {
  const p = S.player;
  const tx = Math.floor(p.x), ty = Math.floor(p.y);
  for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
    if (isWaterTile(tx + dx, ty + dy)) return true;
  }
  return false;
}

function promptInfo() {
  const p = S.player;
  if (p.collapsed) return { text: 'Collapsed — resting…', action: null };
  const st = nearestStructure(p.x, p.y, 1.8);
  if (st) {
    if (st.type === 'campfire') {
      if (!st.lit) return { text: '<b>[E]</b> Light campfire — costs 1 Wood', action: 'fire' };
      if (st.queued) return { text: 'Cooking…', action: null };
      if (beaconBuilt() && !beaconBuilt().lit) return { text: '<b>[E]</b> Light the Beacon', action: 'beacon' };
      if (st.fuel < 30 && p.inv.wood > 0) return { text: '<b>[E]</b> Refuel campfire (+60s, 1 Wood)', action: 'fire' };
      return { text: 'A good fire.', action: null };
    }
    if (st.type === 'tent' || st.type === 'cabin') return { text: '<b>[E]</b> Sleep', action: 'sleep' };
    if (st.type === 'snare' && st.ready) return { text: '<b>[E]</b> Collect snare', action: 'harvest' };
    if (st.type === 'rack' && st.contents === 'jerky') return { text: '<b>[E]</b> Take jerky', action: 'harvest' };
    if (st.type === 'beacon' && st.lit) return { text: 'The beacon burns!', action: null };
  }
  const tx = Math.floor(p.x), ty = Math.floor(p.y);
  if (nodeAt(tx, ty) || [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => nodeAt(tx + dx, ty + dy))) {
    return { text: '<b>[E]</b> Gather', action: 'harvest' };
  }
  if (waterAdjacent()) {
    if (S.time >= p.drinkReadyAt) return { text: '<b>[E]</b> Drink · <b>[F]</b> Fish', action: 'drink' };
    return { text: '<b>[F]</b> Fish', action: 'fish' };
  }
  return { text: '', action: null };
}

function refreshPrompt() {
  const info = promptInfo();
  S.promptText = info.text;
  S.promptAction = info.action;
}

function doInteract() {
  const p = S.player;
  if (S.over || p.collapsed) return;
  const info = promptInfo();
  const action = info.action;
  const st = nearestStructure(p.x, p.y, 1.8);
  if (action === 'fire' && st && st.type === 'campfire') {
    if (!st.lit) {
      if (p.inv.wood < 1) { logLine('You need 1 Wood to light the fire.', 'warn'); return; }
      p.inv.wood--;
      st.fuel = 120; st.lit = true;
      logLine('The campfire catches. Warmth and safety, for a while.', 'good');
      fireMilestone('firstFire');
      noteConsequence('Wood 1', 'firelight for ' + st.fuel + 's — cooking, warmth, wolves held back');
      toast('Campfire lit');
      return;
    }
    if (beaconBuilt() && !beaconBuilt().lit) { tryLightBeacon(); return; }
    if (st.fuel < 30 && p.inv.wood > 0) {
      startChannel('refuel', refuelTime(), 'Feeding the fire…', () => {
        if (p.inv.wood > 0) { const before = st.fuel; p.inv.wood--; st.fuel += 60; logLine('You feed the fire. (+60s)', 'good'); noteConsequence('Wood 1', 'firelight +' + (st.fuel - before) + 's'); }
      });
      return;
    }
    return;
  }
  if (action === 'beacon') { tryLightBeacon(); return; }
  if (action === 'sleep' && st) { sleepIn(st); return; }
  if (action === 'drink') { drinkWater(); return; }
  if (action === 'fish') { tryFish(); return; }
  tryHarvest();
}

function tryFish() {
  const p = S.player;
  if (S.channel || p.collapsed) return;
  if (!waterAdjacent()) return;
  startChannel('fish', fishTime(), 'Fishing…', () => {
    if (S.rng() < 0.7) {
      p.inv.rawFish++;
      p.stats.gathered++;
      addXP('foraging', 6);
      logLine('You haul in a fish. +1 Raw Fish', 'good');
    } else {
      logLine('The fish slips away.');
      addXP('foraging', 2);
    }
  });
}
