const root = document.documentElement;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

if ('IntersectionObserver' in window && !reducedMotion.matches) {
  const observer = new IntersectionObserver(entries => {
    let stagger = 0;
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      if (!reducedMotion.matches && !target.matches(':focus-within')) {
        target.style.setProperty('--story-delay', Math.min(stagger++, 3) * 80 + 'ms');
        target.classList.add('story-revealed');
      }
      observer.unobserve(target);
    }
  }, { rootMargin: '0px 0px -5% 0px', threshold: .05 });
  document.querySelectorAll([
    '.horizon-summary > *', '.inline-horizon-workspace > .lede', '.special-section > :is(h3, p, .key-values, table)',
    '.sample-cards > li', '.inline-horizon-workspace .editorial-panel', '.story-closure-copy > *'
  ].join(', ')).forEach(item => observer.observe(item));
}

import('./gl-scene.js').catch(() => {
  root.classList.remove('has-gl-hand');
});
