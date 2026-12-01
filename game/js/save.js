/* LASTLIGHT — save.js: localStorage persistence (versioned key). */
'use strict';

function saveGame() {
  if (S.over || S.stagedScene) return;
  try {
    const data = {
      version: 1,
      seed: S.seed,
      day: S.day, t: S.t, time: S.time, weather: S.weather,
      tiles: S.tiles,
      nodes: S.nodes.map(n => ({ type: n.type, x: n.x, y: n.y, hp: n.hp, maxHp: n.maxHp, amount: n.amount, alive: n.alive, respawnT: n.respawnT })),
      structures: S.structures,
      creatures: S.creatures.map(c => ({ type: c.type, x: c.x, y: c.y, hp: c.hp, nightSpawn: c.nightSpawn, anchor: c.anchor })),
      player: S.player,
      milestones: S.milestones,
      log: S.logLines.slice(-12),
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch (e) { /* storage unavailable — play on without saving */ }
}

function hasSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    const d = JSON.parse(raw);
    return d && d.version === 1 && d.tiles && d.player;
  } catch (e) { return false; }
}

function loadGame() {
  try {
    const d = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (!d || d.version !== 1) return false;
    resetState(d.seed);
    S.day = d.day; S.t = d.t; S.time = d.time; S.weather = d.weather;
    S.tiles = d.tiles;
    S.nodes = d.nodes;
    S.structures = d.structures || [];
    S.creatures = (d.creatures || []).map(c => Object.assign(mkCreature(c.type, c.x, c.y, null), c));
    S.player = Object.assign(freshPlayer(), d.player);
    S.player.inv = Object.assign(freshPlayer().inv, d.player.inv);
    S.player.tools = Object.assign({ axe: false, spear: false }, d.player.tools);
    S.player.skills = Object.assign({ foraging: 0, crafting: 0, survival: 0 }, d.player.skills);
    S.player.stats = Object.assign(freshPlayer().stats, d.player.stats);
    S.milestones = d.milestones || [];
    S.logLines = d.log || [];
    renderLog();
    S.screen = 'play';
    S.over = false;
    return true;
  } catch (e) { return false; }
}

function clearSave() {
  try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ }
}
