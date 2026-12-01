/* LASTLIGHT — world.js: seeded valley generation, tiles, resource nodes, lookups. */
'use strict';

const NODE_HP = { tree: 3, bush: 2, rock: 3, ironrock: 4, wreck: 3, grass: 1 };

function tileAt(x, y) {
  if (!S.tiles || x < 0 || y < 0 || x >= WORLD_W || y >= WORLD_H) return T_ROCK;
  return S.tiles[y * WORLD_W + x];
}
function isWaterTile(x, y) { return tileAt(x, y) === T_WATER; }
function tilePassable(x, y) {
  if (x < 0 || y < 0 || x >= WORLD_W || y >= WORLD_H) return false;
  return tileAt(x, y) !== T_WATER;
}
function nodeAt(x, y) {
  for (const n of S.nodes) if (n.alive && n.x === x && n.y === y) return n;
  return null;
}
function nodeBlocks(n) {
  return !!n && n.alive && (n.type === 'tree' || n.type === 'rock' || n.type === 'ironrock' || n.type === 'wreck');
}

function genWorld(seed) {
  const rng = makeRng(seed * 7919 + 13);
  const W = WORLD_W, H = WORLD_H;
  const tiles = new Array(W * H).fill(T_GRASS);
  const idx = (x, y) => y * W + x;

  /* Lake (south-west) */
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const dx = (x - 9) / 7.5, dy = (y - 31) / 5.2;
    if (dx * dx + dy * dy <= 1) tiles[idx(x, y)] = T_WATER;
  }

  /* River flowing north from the lake */
  let rx = 9;
  for (let y = 27; y >= 2; y--) {
    rx += Math.floor(rng() * 3) - 1;
    rx = Math.max(3, Math.min(16, rx));
    tiles[idx(rx, y)] = T_WATER;
    if (rx + 1 < W) tiles[idx(rx + 1, y)] = T_WATER;
    if (rng() < 0.4 && rx - 1 >= 0) tiles[idx(rx - 1, y)] = T_WATER;
  }

  /* Rocky highland (north-east), jittered circle */
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const d = Math.hypot(x - 50, y - 6);
    if (d < 9 && d + rng() * 2.4 < 9) tiles[idx(x, y)] = T_ROCK;
  }

  /* Forest clusters: 7 seeded discs, three-in-four density inside the radius */
  for (let c = 0; c < 7; c++) {
    const cx = 6 + Math.floor(rng() * 48), cy = 4 + Math.floor(rng() * 30), r = 3.4 + rng() * 2.6;
    const x0 = Math.max(0, Math.floor(cx - r - 1)), x1 = Math.min(W - 1, Math.ceil(cx + r + 1));
    const y0 = Math.max(0, Math.floor(cy - r - 1)), y1 = Math.min(H - 1, Math.ceil(cy + r + 1));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (tiles[idx(x, y)] !== T_GRASS) continue;
      if (Math.hypot(x - cx, y - cy) < r && rng() < 0.75) tiles[idx(x, y)] = T_FOREST;
    }
  }

  /* Sand shore: any land tile within ~3.5 tiles of water becomes sand */
  const sand = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (tiles[idx(x, y)] === T_WATER) continue;
    let near = false;
    for (let dy = -3; dy <= 3 && !near; dy++) for (let dx = -3; dx <= 3; dx++) {
      if (dx * dx + dy * dy > 12.25) continue;
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      if (tiles[idx(nx, ny)] === T_WATER) { near = true; break; }
    }
    if (near) sand.push(idx(x, y));
  }
  for (const i of sand) tiles[i] = T_SAND;

  /* Plane-wreck clearing (south-east) */
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (tiles[idx(x, y)] === T_WATER) continue;
    if (Math.hypot(x - 45, y - 31) <= 3.1) tiles[idx(x, y)] = T_WRECK;
  }
  S.wreckSite = { x: 45, y: 31 };

  /* Spawn meadow kept clear */
  for (let y = 19; y <= 25; y++) for (let x = 27; x <= 33; x++) {
    if (tiles[idx(x, y)] !== T_WATER) tiles[idx(x, y)] = T_GRASS;
  }

  S.tiles = tiles;

  /* Resource nodes: one rng draw per scanned tile, same stream. */
  const nodes = [];
  const addNode = (type, x, y, amount) => {
    nodes.push({ type: type, x: x, y: y, hp: NODE_HP[type], maxHp: NODE_HP[type], amount: amount, alive: true, respawnT: 0 });
  };
  for (let y = 1; y <= 38; y++) for (let x = 1; x <= 58; x++) {
    const t = tiles[idx(x, y)];
    const r = rng();
    if (t === T_FOREST) { if (r < 0.42) addNode('tree', x, y, 3); else if (r < 0.55) addNode('bush', x, y, 2); }
    else if (t === T_GRASS) {
      if (r < 0.045) addNode('tree', x, y, 3); else if (r < 0.11) addNode('bush', x, y, 2);
      else if (r < 0.24) addNode('grass', x, y, 2); else if (r < 0.265) addNode('rock', x, y, 2);
    }
    else if (t === T_ROCK) { if (r < 0.30) addNode('rock', x, y, 3); else if (r < 0.48) addNode('ironrock', x, y, 2); }
  }
  /* Fixed wreck nodes + the starter grove near spawn */
  addNode('wreck', 43, 29, 2); addNode('wreck', 47, 30, 2); addNode('wreck', 45, 33, 2); addNode('wreck', 42, 32, 2);
  addNode('tree', 27, 20, 3); addNode('tree', 33, 24, 3); addNode('bush', 28, 24, 2); addNode('bush', 32, 20, 2);
  addNode('rock', 34, 22, 2); addNode('grass', 29, 21, 2); addNode('grass', 31, 23, 2);
  S.nodes = nodes;
}
