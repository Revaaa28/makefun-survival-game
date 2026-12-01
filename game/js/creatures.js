/* LASTLIGHT — creatures.js: deer, rabbits, wolves — spawning and AI. */
'use strict';

const CREATURE_DEFS = {
  deer: { hp: 3, speed: 2.1, dmg: 0, name: 'Deer' },
  rabbit: { hp: 1, speed: 2.6, dmg: 0, name: 'Rabbit' },
  wolf: { hp: 6, speed: 2.9, dmg: 9, name: 'Wolf' },
};

function findSpawnTile(rng, pred) {
  for (let tries = 0; tries < 80; tries++) {
    const x = 2 + Math.floor(rng() * 56), y = 2 + Math.floor(rng() * 36);
    if (pred(x, y)) return { x: x + 0.5, y: y + 0.5 };
  }
  return null;
}

function spawnCreatures(seed) {
  const rng = makeRng(seed * 31 + 7);
  S.creatures = [];
  const land = (x, y) => tilePassable(x, y) && !nodeBlocks(nodeAt(x, y));
  for (let i = 0; i < 5; i++) {
    const s = findSpawnTile(rng, land);
    if (s) S.creatures.push(mkCreature('deer', s.x, s.y, rng));
  }
  for (let i = 0; i < 6; i++) {
    const s = findSpawnTile(rng, land);
    if (s) S.creatures.push(mkCreature('rabbit', s.x, s.y, rng));
  }
  for (let i = 0; i < 2; i++) {
    const s = findSpawnTile(rng, (x, y) => land(x, y) && tileAt(x, y) === T_FOREST);
    if (s) { const w = mkCreature('wolf', s.x, s.y, rng); w.anchor = true; S.creatures.push(w); }
  }
}

function mkCreature(type, x, y, rng) {
  const d = CREATURE_DEFS[type];
  return {
    type: type, x: x, y: y, hp: d.hp, maxHp: d.hp,
    dir: rng ? rng() * Math.PI * 2 : 0, wanderT: 0, state: 'wander',
    attackCd: 0, lungeT: 0, hitT: 0, bob: rng ? rng() * 6 : 0,
    nightSpawn: false, anchor: false,
  };
}

function spawnNightWolves() {
  const p = S.player;
  const n = Math.min(2 + Math.floor(S.day / 2), 5);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + S.rng() * 0.8;
    let x = p.x + Math.cos(a) * 13, y = p.y + Math.sin(a) * 13;
    x = clamp(x, 1.5, WORLD_W - 1.5); y = clamp(y, 1.5, WORLD_H - 1.5);
    if (!tilePassable(Math.floor(x), Math.floor(y))) continue;
    const w = mkCreature('wolf', x, y, S.rng);
    w.nightSpawn = true;
    S.creatures.push(w);
  }
}

function creatureBlocked(x, y, self) {
  if (!tilePassable(Math.floor(x), Math.floor(y))) return true;
  if (nodeBlocks(nodeAt(Math.floor(x), Math.floor(y)))) return true;
  return false;
}
function moveCreature(c, dx, dy, dt) {
  const sp = CREATURE_DEFS[c.type].speed;
  const nx = c.x + dx * sp * dt, ny = c.y + dy * sp * dt;
  if (!creatureBlocked(nx, c.y, c)) c.x = nx;
  if (!creatureBlocked(c.x, ny, c)) c.y = ny;
  c.x = clamp(c.x, 0.6, WORLD_W - 0.6);
  c.y = clamp(c.y, 0.6, WORLD_H - 0.6);
}

function updateCreatures(dt) {
  const p = S.player;
  const dead = [];
  for (const c of S.creatures) {
    c.bob += dt * 6;
    if (c.hitT > 0) c.hitT -= dt;
    if (c.attackCd > 0) c.attackCd -= dt;
    const dP = dist(c.x, c.y, p.x, p.y);
    const fire = litFireWithin(c.x, c.y, 3.2);

    if (c.type === 'wolf') {
      const fearful = !!fire;
      let want = null;
      if (fearful) {
        /* held at the firelight's edge: pace tangentially */
        const away = Math.atan2(c.y - fire.y - 0.5, c.x - fire.x - 0.5);
        const tang = away + Math.PI / 2;
        want = { dx: Math.cos(tang) * 0.7 + Math.cos(away) * 0.3, dy: Math.sin(tang) * 0.7 + Math.sin(away) * 0.3 };
        c.state = 'pace';
      } else if (!p.collapsed && dP < 9) {
        want = { dx: (p.x - c.x) / (dP || 1), dy: (p.y - c.y) / (dP || 1) };
        c.state = 'hunt';
        if (dP < 1.1 && c.attackCd <= 0) {
          c.attackCd = 1.1;
          c.lungeT = 0.22;
          hurtFlash();
          damageHealth(CREATURE_DEFS.wolf.dmg, 'wolf');
          logLine('A wolf tears at you! (−9 health)', 'warn');
          if (S.player.needs.health <= 0) { /* loseGame already fired */ }
        }
      } else {
        c.state = 'wander';
      }
      if (c.lungeT > 0) c.lungeT -= dt;
      if (want) { c.dir = Math.atan2(want.dy, want.dx); moveCreature(c, want.dx, want.dy, dt); }
      else wanderCreature(c, dt);
    } else {
      /* prey: flee the player inside 3.2 tiles */
      if (dP < 3.2) {
        const dx = (c.x - p.x) / (dP || 1), dy = (c.y - p.y) / (dP || 1);
        c.dir = Math.atan2(dy, dx);
        c.state = 'flee';
        moveCreature(c, dx, dy, dt);
      } else {
        c.state = 'wander';
        wanderCreature(c, dt);
      }
    }
    if (c.hp <= 0) dead.push(c);
  }
  for (const c of dead) killCreature(c);
}

function wanderCreature(c, dt) {
  c.wanderT -= dt;
  if (c.wanderT <= 0) {
    c.wanderT = 1.2 + S.rng() * 2.2;
    c.dir = S.rng() * Math.PI * 2;
  }
  moveCreature(c, Math.cos(c.dir) * 0.45, Math.sin(c.dir) * 0.45, dt);
}

function killCreature(c) {
  const p = S.player;
  S.creatures = S.creatures.filter(x => x !== c);
  p.stats.hunts++;
  addXP('foraging', 12);
  if (c.type === 'deer') { p.inv.rawMeat += 2; logLine('Deer down. +2 Raw Meat', 'good'); }
  else if (c.type === 'rabbit') { p.inv.rawMeat += 1; logLine('Rabbit caught. +1 Raw Meat', 'good'); }
  else if (c.type === 'wolf') { p.inv.rawMeat += 1; logLine('The wolf is dead. +1 Raw Meat', 'good'); }
}

function playerAttack() {
  const p = S.player;
  if (p.collapsed || S.channel) return;
  const dmg = p.tools.spear ? 3 : 1;
  const reach = 1.7;
  let best = null, bd = reach;
  for (const c of S.creatures) {
    const d = dist(p.x, p.y, c.x, c.y);
    if (d <= bd) { bd = d; best = c; }
  }
  p.swingT = 0.18;
  if (!best) return;
  best.hp -= dmg;
  best.hitT = 0.25;
  /* knockback */
  const kb = 0.7, a = Math.atan2(best.y - p.y, best.x - p.x);
  const nx = best.x + Math.cos(a) * kb, ny = best.y + Math.sin(a) * kb;
  if (!creatureBlocked(nx, best.y, best)) best.x = nx;
  if (!creatureBlocked(best.x, ny, best)) best.y = ny;
  addXP('foraging', 3);
  if (best.hp <= 0) killCreature(best);
  else logLine('You hit the ' + CREATURE_DEFS[best.type].name.toLowerCase() + '. (' + best.hp + ' HP left)');
}
