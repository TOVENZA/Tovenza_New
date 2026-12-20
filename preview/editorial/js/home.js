const root = document.documentElement;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

if ('IntersectionObserver' in window && !reducedMotion.matches) {
  const observer = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      if (!reducedMotion.matches) target.classList.add('story-revealed');
      observer.unobserve(target);
    }
  }, { rootMargin: '0px 0px -8% 0px', threshold: .08 });
  for (const section of document.querySelectorAll('#page-content > .section, .story-closure')) {
    const items = section.querySelectorAll('.horizon-summary > *, .inline-horizon-workspace > .lede, .special-section > h3, .sample-cards > li, .editorial-panel, .story-closure-copy > *');
    items.forEach((item, index) => {
      item.style.setProperty('--story-delay', (index % 4) * 55 + 'ms');
      observer.observe(item);
    });
  }
}

import('./gl-scene.js').catch(() => {
  root.classList.remove('has-gl-hand');
});
