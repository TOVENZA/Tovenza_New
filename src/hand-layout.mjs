export const handLayer = (mode = 'ambient') => `<div class="hand-layer" data-hand-mode="${mode}" aria-hidden="true">
  <div id="bg-fallback"><img src="/assets/hand-mask.png" alt="" fetchpriority="${mode === 'hero' ? 'high' : 'auto'}" width="2720" height="1530"></div>
  <canvas id="glass-canvas"></canvas>
  ${mode === 'hero' ? '<div class="story-light"><i></i><i></i><i></i></div>' : ''}
</div>`;

export function renderHandBackdrop(template, mode = 'ambient') {
  return template.replace('<!-- shared-hand -->', handLayer(mode));
}
