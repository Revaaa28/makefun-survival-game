/* LASTLIGHT — needs.js: the five meters, decay, consequences, collapse-rest,
   eating/drinking/healing, sleeping, torch lighting, fire & shelter lookup. */
'use strict';

function litFireWithin(x, y, r) {
  for (const st of S.structures) {
    if (st.type === 'campfire' && st.lit && dist(x, y, st.x + 0.5, st.y + 0.5) <= r) return st;
  }
  return null;
}
function structureAtTile(x, y) {
  for (const st of S.structures) if (st.x === x && st.y === y) return st;
  return null;
}
function nearestStructure(x, y, maxD) {
  let best = null, bd = maxD;
  for (const st of S.structures) {
    const d = dist(x, y, st.x + 0.5, st.y + 0.5);
    if (d <= bd) { bd = d; best = st; }
  }
  return best;
}

function damageHealth(amount, cause) {
  const p = S.player;
  if (S.over) return;
  p.needs.health -= amount;
  if (cause) p.deathCause = cause;
  if (p.needs.health <= 0) {
    p.needs.health = 0;
    if (p.collapsed && cause === 'exposure') loseGame('You died of exposure after collapsing.');
    else if (cause === 'starvation') loseGame('You starved in the valley.');
    else if (cause === 'dehydration') loseGame('You died of thirst within sight of the river.');
    else if (cause === 'cold') loseGame('The cold took you in the night.');
    else if (cause === 'wolf') loseGame('The wolves brought you down.');
    else loseGame('The valley took you.');
  }
}

function updateNeeds(dt) {
  const p = S.player, n = p.needs;
  const survLvl = skillLevel(p.skills.survival);
  const mul = Math.pow(0.96, survLvl - 1);
  const night = isNight();

  n.hunger -= 0.33 * mul * dt;
  n.thirst -= 0.44 * mul * dt * (S.weather === 'Rain' ? 0.55 : 1);
  n.energy -= 0.26 * mul * dt;

  /* warmth: drain by time of day and weather, or gain near fire / shelter */
  let warmthRate;
  const fire = litFireWithin(p.x, p.y, 3.2);
  const standing = structureAtTile(Math.floor(p.x), Math.floor(p.y));
  if (fire) warmthRate = 3.2;
  else {
    warmthRate = -(night ? 0.62 : 0.13) * weatherWarmthMul();
    if (standing && standing.type === 'tent') warmthRate = Math.max(warmthRate, 0.8);
    if (standing && standing.type === 'cabin') warmthRate = Math.max(warmthRate, 1.6);
    if (p.hasTorchLit) warmthRate += 0.55;
  }
  n.warmth += warmthRate * dt;

  n.hunger = clamp(n.hunger, 0, 100);
  n.thirst = clamp(n.thirst, 0, 100);
  n.energy = clamp(n.energy, 0, 100);
  n.warmth = clamp(n.warmth, 0, 100);

  /* collapse-rest */
  if (!p.collapsed && n.energy <= 0) {
    p.collapsed = true;
    logLine('You collapse from exhaustion and sleep where you fall.', 'warn');
  }
  if (p.collapsed) {
    n.energy += 4.5 * dt;
    const sheltered = fire || (standing && (standing.type === 'tent' || standing.type === 'cabin'));
    if (night && !sheltered) damageHealth(0.5 * dt, 'exposure');
    if (n.energy >= 32) {
      p.collapsed = false;
      logLine('You wake, stiff and cold, but standing.', 'good');
    }
  }

  /* consequences */
  if (n.hunger <= 0) damageHealth(1.1 * dt, 'starvation');
  if (n.thirst <= 0) damageHealth(1.4 * dt, 'dehydration');
  if (n.warmth <= 0) damageHealth(1.8 * dt, 'cold');
  else if (n.warmth < 18 && night) damageHealth(0.7 * dt, 'cold');

  /* regeneration */
  const maxH = maxHealth();
  if (n.hunger > 45 && n.thirst > 45 && n.warmth > 35 && n.health < maxH) {
    n.health = Math.min(maxH, n.health + 0.55 * dt);
  }
  n.health = clamp(n.health, 0, maxH);
}

/* ---------------- consumables ---------------- */
function eatItem(id) {
  const p = S.player, n = p.needs;
  if (p.inv[id] <= 0) return false;
  const before = { hunger: n.hunger, thirst: n.thirst, health: n.health };
  const firstMeal = p.stats.meals === 0;
  if (id === 'berries') { n.hunger += 16; n.thirst += 4; }
  else if (id === 'rawMeat') {
    n.hunger += 10;
    if (S.rng() < 0.30) { n.health -= 6; logLine('That raw meat sat badly. You feel sick.', 'warn'); }
  }
  else if (id === 'rawFish') {
    n.hunger += 12;
    if (S.rng() < 0.20) { n.health -= 6; logLine('That raw fish sat badly. You feel sick.', 'warn'); }
  }
  else if (id === 'cookedMeal') { n.hunger += 55; n.health = Math.min(maxHealth(), n.health + 8); }
  else if (id === 'jerky') { n.hunger += 32; n.thirst -= 3; }
  else return false;
  p.inv[id]--;
  p.stats.meals++;
  addXP('survival', 3);
  if (firstMeal) fireMilestone('firstMeal');
  n.hunger = clamp(n.hunger, 0, 100); n.thirst = clamp(n.thirst, 0, 100);
  if (n.health <= 0) damageHealth(0.01, 'sickness');
  const gains = [];
  for (const [key, label] of [['hunger', 'Hunger'], ['thirst', 'Thirst'], ['health', 'Health']]) {
    const d = Math.round(n[key] - before[key]);
    if (d) gains.push(label + ' ' + (d > 0 ? '+' : '') + d);
  }
  if (gains.length) noteConsequence(ITEM_LABEL[id] + ' 1', gains.join(' · '));
  return true;
}
function drinkWater() {
  const p = S.player;
  p.needs.thirst = clamp(p.needs.thirst + 48, 0, 100);
  p.drinkReadyAt = S.time + 1.6;
}
function useBandage() {
  const p = S.player;
  if (p.inv.bandage <= 0) return false;
  const before = p.needs.health;
  p.inv.bandage--;
  p.needs.health = Math.min(maxHealth(), p.needs.health + 28);
  addXP('survival', 6);
  logLine('You bind your wounds. (+28 health)', 'good');
  const d = Math.round(p.needs.health - before);
  if (d) noteConsequence('Bandage 1', 'Health +' + d);
  return true;
}
function useRepairKit() {
  const p = S.player;
  if (p.inv.repairKit <= 0) return false;
  const beforeH = p.needs.health, beforeW = p.needs.warmth;
  p.inv.repairKit--;
  p.needs.health = Math.min(maxHealth(), p.needs.health + 15);
  p.needs.warmth = clamp(p.needs.warmth + 30, 0, 100);
  logLine('You patch yourself up and warm your hands. (+15 health, +30 warmth)', 'good');
  const gains = [];
  const dh = Math.round(p.needs.health - beforeH); if (dh) gains.push('Health +' + dh);
  const dw = Math.round(p.needs.warmth - beforeW); if (dw) gains.push('Warmth +' + dw);
  if (gains.length) noteConsequence('Repair Kit 1', gains.join(' · '));
  return true;
}
function lightTorchItem() {
  const p = S.player;
  if (p.hasTorchLit || p.inv.torch <= 0) return false;
  p.inv.torch--;
  p.hasTorchLit = true;
  logLine('You light a torch. The dark pulls back a little.', 'good');
  noteConsequence('Torch 1', 'Light and warmth while it burns');
  return true;
}

/* ---------------- sleep ---------------- */
function sleepIn(st) {
  const p = S.player, n = p.needs;
  const survMul = Math.pow(0.96, skillLevel(p.skills.survival) - 1);
  if (isNight()) {
    /* Sleep through to dawn: the cycle rolls the day boundary on the next tick. */
    const skipped = DAY_LEN - S.t;
    n.hunger -= 0.33 * survMul * 0.55 * skipped;
    n.thirst -= 0.44 * survMul * 0.55 * skipped;
    S.t = DAY_LEN - 0.01;
    n.energy = st.type === 'cabin' ? 100 : 88;
    if (st.type === 'cabin') n.health = Math.min(maxHealth(), n.health + 14);
    logLine(st.type === 'cabin' ? 'You sleep soundly in the cabin.' : 'You sleep in the tent, one ear open.', 'good');
  } else {
    /* Daytime nap: one in-game hour. */
    const skipped = 60;
    n.hunger -= 0.33 * survMul * 0.55 * skipped;
    n.thirst -= 0.44 * survMul * 0.55 * skipped;
    S.t += skipped;
    n.energy = Math.min(100, n.energy + 40);
    logLine('You nap while the light holds.', 'good');
  }
  n.warmth = 100;
  n.hunger = clamp(n.hunger, 0, 100); n.thirst = clamp(n.thirst, 0, 100);
  S.channel = null;
}
