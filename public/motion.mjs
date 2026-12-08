const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
const small = matchMedia('(max-width: 680px)');
const snapSize = matchMedia('(min-width: 900px) and (min-height: 700px)');
const easing = 'cubic-bezier(.22,.75,.28,1)';
const handoffKey = 'tovenza:cover-handoff';

function mountStage(root, enabled) {
  if (!root) return null;
  const stage = root.querySelector('[data-venture-art]');
  const caption = stage.querySelector('[data-venture-caption]');
  const frames = [...stage.querySelectorAll('img')];
  const rows = new Map([...root.querySelectorAll('[data-horizon]')].map((row) => [row.dataset.horizon, row]));
  let visible = 0;
  let requested = stage.dataset.variant;
  let ticket = 0;

  function select(row, source, animate) {
    if (stage.dataset.variant === row.dataset.horizon) return;
    const next = frames[1 - visible];
    next.src = source;
    frames[visible].classList.remove('is-visible');
    next.classList.add('is-visible');
    visible = 1 - visible;
    stage.dataset.variant = row.dataset.horizon;
    caption.textContent = row.dataset.label;
    if (animate && enabled() && caption.animate) {
      caption.getAnimations().forEach((animation) => animation.cancel());
      caption.animate([{ opacity: .45, transform: 'translateY(5px)' }, { opacity: 1, transform: 'translateY(0)' }],
        { duration: 330, easing });
    }
    for (const entry of rows.values()) entry.classList.toggle('is-previewed', entry === row);
  }

  function preview(row) {
    const slug = row.dataset.horizon;
    if (small.matches || requested === slug) return;
    requested = slug;
    const current = ++ticket;
    const thumb = row.querySelector('img');
    const source = thumb.currentSrc || thumb.src;
    const image = new Image();
    image.src = source;
    image.decode().then(() => {
      if (current === ticket) select(row, source, true);
    }).catch(() => {
      if (current === ticket) requested = stage.dataset.variant;
    });
  }

  for (const [slug, row] of rows) {
    row.classList.toggle('is-previewed', slug === requested);
    row.addEventListener('pointerenter', (event) => {
      if (event.pointerType !== 'touch') preview(row);
    });
    row.addEventListener('focus', () => preview(row));
  }

  return {
    cover(slug) {
      const row = rows.get(slug);
      if (!row) return null;
      if (!small.matches && stage.dataset.variant === slug) return stage;
      return row.querySelector('.venture-thumb');
    },
    cancel() {
      caption.getAnimations?.().forEach((animation) => animation.cancel());
    }
  };
}

function mountMeridian(root) {
  if (!root) return null;
  const sections = [...root.querySelectorAll('.station')];
  const rail = [...root.querySelectorAll('.meridian-nav a')];
  const numeral = root.querySelector('[data-meridian-numeral]');
  const track = root.querySelector('.stations');
  let current;

  function activate(chapter) {
    if (current === chapter.id) return;
    current = chapter.id;
    root.dataset.chapter = chapter.id;
    numeral.textContent = chapter.dataset.numeral;
    for (const link of rail) {
      if (link.hash === '#' + chapter.id) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
  }
  function paint(height) {
    const line = height * .46;
    const boxes = sections.map((section) => section.getBoundingClientRect());
    let active = 0;
    for (const [index, box] of boxes.entries()) if (box.top <= line) active = index;
    activate(sections[active]);
    const bounds = track.getBoundingClientRect();
    const progress = clamp((line - bounds.top) / Math.max(bounds.height, 1), 0, 1);
    track.style.setProperty('--chapter-progress', progress.toFixed(3));
  }

  for (const link of rail) {
    link.addEventListener('click', () => {
      const chapter = sections.find((section) => link.hash === '#' + section.id);
      if (chapter) activate(chapter);
    });
  }

  return { paint };
}

function mountReveals() {
  if (!('IntersectionObserver' in window)) return;
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('is-revealed');
      observer.unobserve(entry.target);
    }
  }, { threshold: .13, rootMargin: '0px 0px -18px' });
  document.querySelectorAll('[data-reveal]').forEach((element) => observer.observe(element));
}

function ventureSlug(from, to) {
  const fromList = from === '/ventures';
  const detail = fromList ? to : to === '/ventures' ? from : '';
  return detail.match(/^\/ventures\/([a-z-]+)$/)?.[1];
}

function sharedCover(slug, stage) {
  return document.querySelector('[data-horizon-cover="' + slug + '"]') || stage?.cover(slug);
}

function inViewport(box) {
  return box.width > 0 && box.height > 0 && box.right > 0 && box.bottom > 0 &&
    box.left < window.innerWidth && box.top < window.innerHeight;
}

function mountCoverTransition(enabled, stage) {
  let animation;
  let revision = 0;

  function cancel() {
    revision += 1;
    animation?.cancel();
  }

  document.addEventListener('click', (event) => {
    if (!enabled() || event.defaultPrevented || event.button !== 0 || event.metaKey ||
        event.ctrlKey || event.altKey || event.shiftKey) return;
    const link = event.target instanceof Element && event.target.closest('a[href]');
    if (!link || (link.target && link.target !== '_self') || link.origin !== location.origin) return;
    const slug = ventureSlug(location.pathname, link.pathname);
    if (!slug) return;
    const cover = sharedCover(slug, stage);
    const source = cover?.getBoundingClientRect();
    if (!source || !inViewport(source)) return;
    const box = { x: source.x, y: source.y, width: source.width, height: source.height };
    try {
      sessionStorage.setItem(handoffKey, JSON.stringify({
        to: link.pathname, slug, box, until: Date.now() + 4000
      }));
    } catch {
      // Normal navigation remains available when browser storage is disabled.
    }
  });

  window.addEventListener('pageshow', () => {
    let route;
    try {
      route = JSON.parse(sessionStorage.getItem(handoffKey));
      sessionStorage.removeItem(handoffKey);
    } catch {
      return;
    }
    if (!route || route.to !== location.pathname || route.until < Date.now() ||
        typeof route.slug !== 'string' || !/^[a-z-]+$/.test(route.slug) || !enabled()) return;
    const start = route.box;
    if (!start || ![start.x, start.y, start.width, start.height].every(Number.isFinite) ||
        start.width <= 0 || start.height <= 0) return;
    const destination = sharedCover(route.slug, stage);
    if (!destination) return;
    const selected = destination.querySelector('img.is-visible') || destination.querySelector('img');
    if (!selected) return;
    const flight = new Image();
    if (!flight.animate) return;
    flight.src = selected.currentSrc || selected.src;
    const current = ++revision;
    flight.decode().then(() => {
      requestAnimationFrame(() => {
        if (!enabled() || current !== revision || Date.now() > route.until) return;
        const end = destination.getBoundingClientRect();
        if (!inViewport(end)) return;
        flight.className = 'cover-flight';
        flight.alt = '';
        flight.setAttribute('aria-hidden', 'true');
        Object.assign(flight.style, {
          left: end.x + 'px', top: end.y + 'px', width: end.width + 'px', height: end.height + 'px'
        });
        destination.classList.add('cover-in-flight');
        document.body.append(flight);
        const transform = 'translate(' + (start.x - end.x) + 'px, ' + (start.y - end.y) + 'px) ' +
          'scale(' + start.width / end.width + ', ' + start.height / end.height + ')';
        animation = flight.animate([
          { transform, opacity: .88, clipPath: 'inset(2%)' },
          { transform: 'none', opacity: 1, clipPath: 'inset(0)' }
        ], { duration: 550, easing, fill: 'both' });
        const cleanup = () => {
          destination.classList.remove('cover-in-flight');
          flight.remove();
        };
        animation.finished.then(cleanup, cleanup);
      });
    }).catch(() => {});
  });
  return cancel;
}

export function mountMotion(enabled) {
  const root = document.documentElement;
  const panels = [...document.querySelectorAll('[data-parallax]')];
  const stage = mountStage(document.querySelector('[data-ventures]'), enabled);
  const meridian = mountMeridian(document.querySelector('[data-meridian]'));
  const cancelCover = mountCoverTransition(enabled, stage);
  const hasScrollEffects = Boolean(panels.length || meridian);
  let frame = 0;

  function paint() {
    frame = 0;
    if (document.hidden) return;
    const height = window.innerHeight;
    const animate = enabled() && !small.matches;
    if (meridian) meridian.paint(height);
    for (const panel of panels) {
      if (!animate) {
        panel.style.removeProperty('--parallax-y');
        continue;
      }
      const box = panel.getBoundingClientRect();
      if (box.bottom < 0 || box.top > height) continue;
      const distance = (height / 2 - box.top - box.height / 2) / height;
      panel.style.setProperty('--parallax-y', clamp(distance * 42, -20, 20).toFixed(2) + 'px');
    }
  }

  function schedule() {
    if (hasScrollEffects && !frame && !document.hidden) frame = requestAnimationFrame(paint);
  }

  function refresh() {
    const active = enabled();
    root.classList.toggle('motion-paused', !active);
    root.classList.toggle('meridian-snap', Boolean(meridian && active && snapSize.matches));
    if (!active) {
      stage?.cancel();
      cancelCover();
    }
    schedule();
  }

  root.classList.add('motion-ready');
  mountReveals();
  if (hasScrollEffects) {
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', refresh, { passive: true });
    document.addEventListener('visibilitychange', schedule);
    window.addEventListener('pageshow', refresh);
  }
  refresh();
  return refresh;
}
