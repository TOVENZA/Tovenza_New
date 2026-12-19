const root = document.documentElement;
const cue = document.querySelector('.cue');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const events = ['pointermove', 'pointerdown', 'scroll', 'keydown'];

function dismissCue() {
  cue.classList.add('is-gone');
  events.forEach((type) => removeEventListener(type, dismissCue));
}

events.forEach((type) => addEventListener(type, dismissCue, { passive: true }));
reducedMotion.addEventListener('change', () => {
  if (reducedMotion.matches) dismissCue();
});
if (reducedMotion.matches) dismissCue();

import('./gl-scene.js').catch(() => {
  root.classList.remove('has-gl-hand');
});
