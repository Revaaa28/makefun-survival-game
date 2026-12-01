/* LASTLIGHT — cycle.js: the clock, darkness, and the dusk / dawn events. */
'use strict';

function isNight() { return S.t >= DUSK; }

function clockText(t) {
  let mins;
  if (t < DUSK) mins = 360 + (t / DUSK) * 780;
  else mins = 1140 + ((t - DUSK) / (DAY_LEN - DUSK)) * 660;
  mins = Math.floor(mins) % 1440;
  const hh = Math.floor(mins / 60), mm = mins % 60;
  return (hh < 10 ? '0' : '') + hh + ':' + (mm < 10 ? '0' : '') + mm;
}

function darknessLevel() {
  const t = S.t;
  if (t < 12) return 0.88 * (1 - t / 12);                    // dawn shoulder
  if (t <= DUSK - 18) return 0;
  if (t < DUSK) return 0.88 * (t - (DUSK - 18)) / 18;        // dusk ramp
  return 0.88;                                               // night
}

function updateCycle(dt) {
  const prev = S.t;
  S.t += dt;
  if (prev < DUSK && S.t >= DUSK) {
    /* dusk */
    logLine('Night ' + S.day + ' falls — wolves are hunting. Stay near the fire.', 'warn');
    spawnNightWolves();
    checkSilentMilestone('firstNightfall');
  }
  if (S.t >= DAY_LEN) {
    S.t -= DAY_LEN;
    S.day++;
    if (S.day > 7) {
      loseGame('The rescue window closed. Seven days passed and no beacon burned.');
      return;
    }
    /* dawn */
    const p = S.player;
    p.stats.nights++;
    addXP('survival', 20);
    let wolvesLeft = 0;
    S.creatures = S.creatures.filter(c => { if (c.nightSpawn && !c.anchor) { wolvesLeft++; return false; } return true; });
    if (wolvesLeft > 0) logLine('The wolves melt back into the trees at dawn.');
    S.weather = rollWeather(S.rng);
    logLine(WEATHER_HINTS[S.weather]);
    logLine('Dawn of Day ' + S.day + '. You survived the night.', 'good');
    fireMilestone('nightSurvived');
    if (S.day === 4) { toast('Day 4 — the Beacon can now be built'); logLine('Day 4 — the Beacon can now be built.'); }
    if (S.day === 7) { toast('Final day — light the beacon tonight at the latest'); logLine('Final day — light the beacon tonight at the latest.', 'warn'); }
  }
}
