# LASTLIGHT — Survive the Valley

[![make.fun bounty](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/Revaaa28/makefun-survival-game/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/Revaaa28/makefun-survival-game/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

A 3D survival game in the browser. You are the only survivor of a plane crash in a
seeded 60×40 valley — lake, river, forest, rocky highland and the wreck itself.
Survive **7 days** against hunger, thirst, cold, exhaustion and the wolves that
hunt at night: gather, craft, build, and raise the **Rescue Beacon** before the
rescue window closes.

Built for the make.fun bounty
[Make the best survival game](https://make.fun/bounty/best-survival-game-20261130-2200).

## Play

Open `game/index.html` in a desktop browser (or serve the `game/` folder
statically). No build step, no network requests — Three.js is vendored.

- **WASD / arrows** — move · **E** — interact · **F** — fish · **Space** — attack
- **C** — crafting · **B** — backpack & build · **1–0** — use / place · **P** — pause

## The game

- Five needs — health, hunger, thirst, warmth, energy — all simulated, all lethal.
- A full day/night cycle (05:30 of game time) with dusk wolf packs, dawn relief,
  and per-day weather: Clear, Rain, Fog, Cold Snap.
- 12 crafting recipes, 5 buildable structures plus the Beacon, 3 skills
  (Foraging / Crafting / Survival), milestones, and a scored rescue ledger.
- The Beacon costs Wood 40 · Stone 25 · Iron 10 · Scrap 5, unlocks on Day 4
  (or Crafting level 3), and must be lit from a campfire with a torch.
- Score = days×100 + crafts×10 + hunts×15 + builds×20. Progress autosaves.

## Layout

- `game/` — the static game (HTML, CSS, modular JS, vendored Three.js)
- `main.ts` — the make.fun entry point that assembles the dossier
- `screenshots/` — the four staged scenes (cover, craft, night, win)

## License

MIT — see `LICENSE`.
