import { mountMotion } from './motion.mjs';

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const handset = matchMedia('(max-width: 680px)');

function storageArea(scope) {
  return scope === 'local' ? localStorage : sessionStorage;
}

function recall(key, fallback, scope = 'session') {
  try {
    const stored = storageArea(scope).getItem('tovenza:' + key);
    return stored === null ? fallback : JSON.parse(stored);
  } catch {
    return fallback;
  }
}

function remember(key, value, scope = 'session') {
  try {
    storageArea(scope).setItem('tovenza:' + key, JSON.stringify(value));
  } catch {
    // The current page remains usable with storage disabled.
  }
}

const menu = document.querySelector('.menu-toggle');
if (menu) {
  const header = menu.closest('.site-head');
  const nav = document.getElementById('navigation');
  header.classList.add('nav-enhanced');
  function openMenu(open, returnFocus = false) {
    menu.setAttribute('aria-expanded', String(open));
    nav.classList.toggle('is-open', open);
    if (returnFocus) menu.focus();
  }
  function setNavigation() {
    openMenu(false);
    menu.hidden = !handset.matches;
  }
  setNavigation();
  handset.addEventListener('change', setNavigation);
  menu.addEventListener('click', () => openMenu(menu.getAttribute('aria-expanded') !== 'true'));
  nav.addEventListener('click', () => openMenu(false));
  document.addEventListener('click', (event) => {
    if (!header.contains(event.target)) openMenu(false);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') openMenu(false, true);
  });
}

const saveButtons = Array.from(document.querySelectorAll('[data-save]'));
const shortlist = document.getElementById('shortlist');
if (saveButtons.length || shortlist) {
  const catalog = JSON.parse(document.getElementById('collection')?.dataset.catalogue || '{}');
  const previous = recall('shortlist', []);
  const saved = new Set(Array.isArray(previous) ? previous.filter((slug) => typeof slug === 'string' && /^[a-z-]+$/.test(slug)).slice(0, 5) : []);
  const status = document.getElementById('shortlist-status');
  const items = document.getElementById('shortlist-items');
  const compare = document.getElementById('compare-link');
  function update() {
    for (const button of saveButtons) {
      const active = saved.has(button.dataset.save);
      button.textContent = active ? 'Saved' : 'Save';
      button.setAttribute('aria-pressed', String(active));
    }
    if (!shortlist) return;
    const visible = [...saved].filter((slug) => Object.hasOwn(catalog, slug));
    status.textContent = visible.length ? `${visible.length} saved ${visible.length === 1 ? 'design' : 'designs'}.` : 'Save a design to add it here.';
    items.replaceChildren(...visible.map((slug) => {
      const li = document.createElement('li');
      const link = document.createElement('a');
      link.href = '/ventures/fashion/collection/' + encodeURIComponent(slug);
      link.textContent = catalog[slug];
      li.append(link);
      return li;
    }));
    const query = new URLSearchParams();
    visible.forEach((slug) => query.append('item', slug));
    compare.href = '/ventures/fashion/compare?' + query;
    compare.hidden = visible.length < 2;
  }
  saveButtons.forEach((button) => {
    button.hidden = false;
    button.addEventListener('click', () => {
      const slug = button.dataset.save;
      if (saved.has(slug)) saved.delete(slug);
      else saved.add(slug);
      remember('shortlist', [...saved]);
      update();
    });
  });
  if (shortlist) shortlist.hidden = false;
  update();
}

const tasks = Array.from(document.querySelectorAll('[data-diligence]'));
if (tasks.length) {
  const progress = document.getElementById('diligence-progress');
  const previous = recall('diligence', []);
  const completed = new Set(Array.isArray(previous) ? previous : []);
  function update() {
    const selected = tasks.filter((item) => item.checked).map((item) => item.value);
    progress.textContent = `${selected.length} of ${tasks.length} marked complete.`;
    remember('diligence', selected);
  }
  tasks.forEach((item) => {
    item.checked = completed.has(item.value);
    item.addEventListener('change', update);
  });
  update();
}

let paused = recall('motion-paused', false, 'local') === true;
const enabled = () => !reducedMotion.matches && !paused;
const refreshMotion = mountMotion(enabled);
const controls = [...document.querySelectorAll('[data-motion-control]')];
let refreshScene = () => {};
let refreshStory = () => {};

function syncMotion() {
  refreshMotion();
  for (const trigger of controls) {
    trigger.hidden = reducedMotion.matches;
    trigger.classList.toggle('is-paused', paused);
    trigger.querySelector('[data-motion-label]').textContent = paused ? 'Resume motion' : 'Pause motion';
  }
  refreshScene();
  refreshStory();
}

for (const trigger of controls) {
  trigger.addEventListener('click', () => {
    paused = !paused;
    remember('motion-paused', paused, 'local');
    syncMotion();
  });
}
reducedMotion.addEventListener('change', syncMotion);
window.addEventListener('pageshow', () => {
  paused = recall('motion-paused', paused, 'local') === true;
  syncMotion();
});

const canvas = document.getElementById('aperture-motion');
const story = document.querySelector('[data-scroll-story]');
if (story) {
  import('./scroll-story.mjs').then(({ mountScrollStory }) => {
    refreshStory = mountScrollStory(story, enabled);
    refreshStory();
  }).catch(() => {
    // The editorial sequence uses normal scroll and links without the canvas.
  });
}
if (canvas) {
  let scene;
  let loading = false;
  let unavailable = false;
  let idle = false;
  let visible = true;

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      refreshScene();
    });
    observer.observe(canvas.closest('[data-story-aperture]'));
  }

  async function initialize() {
    loading = true;
    try {
      const { mountAperture } = await import('/scene.mjs');
      const poster = document.querySelector('.aperture-image img');
      await poster.decode();
      if (!enabled()) return;
      scene = mountAperture(canvas, poster, () => {
        unavailable = true;
        refreshScene();
      });
      unavailable = !scene;
    } catch {
      unavailable = true;
    } finally {
      loading = false;
      refreshScene();
    }
  }

  refreshScene = () => {
    if (!enabled()) {
      scene?.running(false);
      canvas.classList.remove('is-live');
      return;
    }
    if (scene) scene.running(visible);
    else if (visible && idle && !loading && !unavailable) initialize();
  };
  addEventListener('pagehide', (event) => {
    if (!event.persisted) scene?.dispose();
  });
  const activateScene = () => {
    idle = true;
    syncMotion();
  };
  if ('requestIdleCallback' in window) requestIdleCallback(activateScene, { timeout: 800 });
  else requestAnimationFrame(activateScene);
}
syncMotion();
