/* LASTLIGHT — progression.js: the 3 skills, milestones, the score, win / lose. */
'use strict';

const SKILL_DEFS = {
  foraging: { name: 'Foraging', note: 'Bonus yield on every harvest; XP from gathering and hunts.' },
  crafting: { name: 'Crafting', note: 'Faster harvesting; Cabin at level 2, the Beacon early at level 3.' },
  survival: { name: 'Survival', note: 'Needs drain slower and max health rises each level.' },
};

function skillLevel(xp) { return Math.floor(Math.sqrt(xp / 40)) + 1; }
function xpForLevel(l) { return (l - 1) * (l - 1) * 40; }
function maxHealth() { return 100 + 5 * (skillLevel(S.player.skills.survival) - 1); }

function addXP(skill, amount) {
  const p = S.player;
  const before = skillLevel(p.skills[skill]);
  p.skills[skill] += amount;
  const after = skillLevel(p.skills[skill]);
  if (after > before) {
    toast(SKILL_DEFS[skill].name + ' level ' + after);
    logLine(SKILL_DEFS[skill].name + ' level ' + after + '.', 'good');
  }
}

const MILESTONES = {
  firstFire: 'First Fire',
  firstMeal: 'First Meal',
  firstCooked: 'First Cooked Meal',
  nightSurvived: 'First Night Survived',
  cabinRaised: 'Cabin Raised',
  beaconReady: 'Beacon Ready',
  firstNightfall: null,   // checked silently at dusk
};
function fireMilestone(id) {
  if (S.milestones.includes(id)) return;
  S.milestones.push(id);
  const label = MILESTONES[id];
  if (label) {
    toast('Milestone: ' + label);
    logLine('Milestone: ' + label, 'mile');
  }
}
function checkSilentMilestone(id) { fireMilestone(id); }

function computeScore() {
  const st = S.player.stats;
  return S.day * 100 + st.crafts * 10 + st.hunts * 15 + st.builds * 20;
}

function ledgerRows() {
  const p = S.player, st = p.stats;
  return [
    ['Days survived', S.day],
    ['Crafts made', st.crafts],
    ['Animals hunted', st.hunts],
    ['Structures built', st.builds],
    ['Resources gathered', st.gathered],
    ['Meals eaten', st.meals],
    ['Distance walked', Math.round(st.distance) + ' tiles'],
    ['Final health', Math.max(0, Math.round(p.needs.health))],
    ['Score', computeScore()],
  ];
}

function showEndScreen(win, sub) {
  el('end-title').textContent = win ? 'RESCUED — Day ' + S.day : 'THE VALLEY KEEPS YOU';
  el('end-sub').textContent = sub;
  el('end-ledger').innerHTML = ledgerRows().map(r =>
    '<div class="row' + (r[0] === 'Score' ? ' score' : '') + '"><span>' + r[0] + '</span><b>' + r[1] + '</b></div>').join('');
  el('end-screen').classList.remove('hidden');
  el('hud').classList.add('hidden');
}

function winGame() {
  if (S.over) return;
  S.over = true;
  S.screen = 'win';
  clearSave();
  showEndScreen(true, 'The beacon burns. By dawn a rescue plane banks over the valley — and this time, it is coming for you.');
}

function loseGame(reason) {
  if (S.over) return;
  S.over = true;
  S.screen = 'lose';
  S.deathReason = reason;
  clearSave();
  showEndScreen(false, reason + ' You survived ' + S.day + (S.day === 1 ? ' day.' : ' days.'));
}
