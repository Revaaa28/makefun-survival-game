/* LASTLIGHT — weather.js: the per-day roll and its warmth / fire / view multipliers. */
'use strict';

const WEATHER_HINTS = {
  'Clear': 'The sky is clear.',
  'Rain': 'Rain sets in — fires burn low, but you can drink anywhere.',
  'Fog': 'Fog closes in — the valley shrinks to a few steps.',
  'Cold Snap': 'A cold snap bites down — warmth drains fast. Stay by the fire.',
};

function rollWeather(rng) {
  const pool = ['Clear', 'Clear', 'Clear', 'Rain', 'Rain', 'Fog', 'Cold Snap'];
  if (S.day >= 5) pool.push('Cold Snap');
  return pool[Math.floor(rng() * pool.length)];
}
function weatherWarmthMul() {
  if (S.weather === 'Rain') return 1.5;
  if (S.weather === 'Cold Snap') return 2.3;
  return 1;
}
function weatherFireMul() {
  return S.weather === 'Rain' ? 0.65 : 1;
}
function weatherViewMul() {
  return S.weather === 'Fog' ? 0.62 : 1;
}
