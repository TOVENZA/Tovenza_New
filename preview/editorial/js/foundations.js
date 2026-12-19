import { modalFocus } from './dialog.js';

(function initTovenzaFoundations() {
  const FOUNDATIONS = [
    {
      index: '01 / IV',
      title: 'ROOTS',
      subtitle: 'Origin · Identity · Clarity',
      copy: 'Before choosing a direction, an individual or institution must audit its true starting point—capabilities, values, constraints, and real-world context. At TOVENZA, we replace assumption with diagnostic clarity, ensuring every strategy is anchored in substance rather than surface appearances.',
      principle: 'Strength begins with knowing your exact ground.'
    },
    {
      index: '02 / IV',
      title: 'BEARINGS',
      subtitle: 'Direction · Judgment · Precision',
      copy: 'Clarity of origin must translate into disciplined choice. In complex personal and commercial environments, the right path is rarely the loudest or fastest. We evaluate trade-offs, anticipate second-order consequences, and establish strategic priorities built to hold under pressure.',
      principle: 'Progress is measured by direction, not speed.'
    },
    {
      index: '03 / IV',
      title: 'BECOMING',
      subtitle: 'Capability · Evolution · Execution',
      copy: 'Awareness and direction require disciplined execution. Growth is engineered through stronger systems, sharper human capability, and the agility to evolve as markets and life stages shift—building durable competence rather than temporary momentum.',
      principle: 'True growth expands what you are capable of sustaining.'
    },
    {
      index: '04 / IV',
      title: 'LEGACY',
      subtitle: 'Continuity · Stewardship · Endurance',
      copy: 'The final measure of any enterprise or career is what remains valuable long after the initial transaction. We design governance, relationships, and assets with institutional stewardship—ensuring today’s decisions create compounding trust for years ahead.',
      principle: 'Achievement defines a moment; stewardship defines an institution.'
    }
  ];

  const archBackdrop = document.getElementById('arch-backdrop');
  const modal = document.getElementById('foundation-modal');
  const cards = Array.from(document.querySelectorAll('.foundation-card[data-foundation-index]'));
  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

  // 1. Monumental Frosted Arch spatial parallax + 3D card optical glass tilt
  const archState = { x: 0, y: 0, tx: 0, ty: 0 };
  const cardStates = cards.map((el) => ({
    el,
    rx: 0,
    ry: 0,
    trx: 0,
    try: 0,
    glare: 0,
    tGlare: 0,
    gx: 50,
    gy: 50,
    angle: 132
  }));

  window.addEventListener(
    'pointermove',
    (e) => {
      if (reducedMotionQuery.matches || e.pointerType === 'touch') return;
      const w = Math.max(window.innerWidth, 1);
      const h = Math.max(window.innerHeight, 1);
      const nx = clamp((e.clientX / w) * 2 - 1, -1, 1);
      const ny = clamp((e.clientY / h) * 2 - 1, -1, 1);

      // Slow, monumental background parallax (moves gently behind foreground cards)
      archState.tx = -nx * 16;
      archState.ty = -ny * 12;
    },
    { passive: true }
  );

  document.addEventListener('mouseleave', () => {
    archState.tx = 0;
    archState.ty = 0;
  });

  cardStates.forEach((st) => {
    const { el } = st;
    el.addEventListener(
      'pointermove',
      (e) => {
        if (reducedMotionQuery.matches || e.pointerType === 'touch') return;
        const rect = el.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;

        const px = clamp((e.clientX - rect.left) / rect.width, 0, 1);
        const py = clamp((e.clientY - rect.top) / rect.height, 0, 1);
        const cx = px * 2 - 1;
        const cy = py * 2 - 1;

        st.trx = -cy * 3.5; // max ±3.5deg
        st.try = cx * 3.5;
        st.tGlare = 1;
        st.gx = px * 100;
        st.gy = py * 100;
        st.angle = 115 + cx * 30 - cy * 18;
      },
      { passive: true }
    );

    el.addEventListener('pointerleave', () => {
      st.trx = 0;
      st.try = 0;
      st.tGlare = 0;
    });
  });

  let motionRaf = 0;
  let lastFrameTime = 0;

  function stepParallaxAndTilt(now) {
    motionRaf = requestAnimationFrame(stepParallaxAndTilt);

    if (!lastFrameTime) lastFrameTime = now;
    const dt = Math.min((now - lastFrameTime) / 1000, 0.05);
    lastFrameTime = now;

    const archEase = 1 - Math.exp(-dt * 5.2);
    archState.x += (archState.tx - archState.x) * archEase;
    archState.y += (archState.ty - archState.y) * archEase;
    if (archBackdrop) {
      archBackdrop.style.setProperty('--arch-x', `${archState.x.toFixed(2)}px`);
      archBackdrop.style.setProperty('--arch-y', `${archState.y.toFixed(2)}px`);
    }

    const cardEase = 1 - Math.exp(-dt * 11.5);
    for (let i = 0; i < cardStates.length; i++) {
      const st = cardStates[i];
      st.rx += (st.trx - st.rx) * cardEase;
      st.ry += (st.try - st.ry) * cardEase;
      st.glare += (st.tGlare - st.glare) * cardEase;

      const rxOut = Math.abs(st.rx) < 0.01 ? 0 : st.rx;
      const ryOut = Math.abs(st.ry) < 0.01 ? 0 : st.ry;
      const glareOut = Math.abs(st.glare) < 0.005 ? 0 : st.glare;

      st.el.style.setProperty('--tilt-x', `${rxOut.toFixed(3)}deg`);
      st.el.style.setProperty('--tilt-y', `${ryOut.toFixed(3)}deg`);
      st.el.style.setProperty('--glare-x', `${st.gx.toFixed(1)}%`);
      st.el.style.setProperty('--glare-y', `${st.gy.toFixed(1)}%`);
      st.el.style.setProperty('--glare-angle', `${st.angle.toFixed(1)}deg`);
      st.el.style.setProperty('--glare-alpha', glareOut.toFixed(3));
    }
  }

  function updateMotionLoop() {
    if (document.hidden || reducedMotionQuery.matches) {
      cancelAnimationFrame(motionRaf);
      motionRaf = 0;
      lastFrameTime = 0;
    } else if (!motionRaf) {
      motionRaf = requestAnimationFrame(stepParallaxAndTilt);
    }
  }

  document.addEventListener('visibilitychange', updateMotionLoop);
  reducedMotionQuery.addEventListener('change', updateMotionLoop);
  updateMotionLoop();

  // 2. Click-to-Expand Crystal Frosted Glass Detail Modal
  if (!modal) return;

  const closeBtn = modal.querySelector('.foundation-modal-close');
  const nextBtn = document.getElementById('foundation-next-btn');
  const contentEl = document.getElementById('foundation-modal-content');
  const indexEl = document.getElementById('foundation-modal-index');
  const subtitleEl = document.getElementById('foundation-modal-subtitle');
  const titleEl = document.getElementById('foundation-modal-title');
  const copyEl = document.getElementById('foundation-modal-copy');
  const principleEl = document.getElementById('foundation-modal-principle');
  const dotEls = Array.from(modal.querySelectorAll('.foundation-modal-dot[data-dot-index]'));

  let activeIndex = 0;
  let isOpen = false;
  let closeTimer = 0;
  let switchTimer = 0;
  const focus = modalFocus(modal, closeModal);

  function renderFoundation(idx) {
    const item = FOUNDATIONS[idx];
    if (!item) return;

    if (indexEl) indexEl.textContent = item.index;
    if (subtitleEl) subtitleEl.textContent = item.subtitle;
    if (titleEl) titleEl.textContent = item.title;
    if (copyEl) copyEl.textContent = item.copy;
    if (principleEl) principleEl.textContent = item.principle;

    dotEls.forEach((dot, dIdx) => {
      dot.classList.toggle('is-active', dIdx === idx);
      dot.setAttribute('aria-pressed', String(dIdx === idx));
    });
  }

  function openModal(idx, triggerEl) {
    if (closeTimer) {
      clearTimeout(closeTimer);
      closeTimer = 0;
    }
    if (switchTimer) {
      clearTimeout(switchTimer);
      switchTimer = 0;
    }

    activeIndex = ((idx % FOUNDATIONS.length) + FOUNDATIONS.length) % FOUNDATIONS.length;

    if (contentEl) contentEl.classList.remove('is-switching');
    renderFoundation(activeIndex);

    isOpen = true;
    document.body.classList.add('is-foundation-open');
    focus.open(triggerEl, closeBtn);
    void modal.offsetWidth;
    modal.classList.add('is-open');

  }

  function closeModal() {
    if (!isOpen) return;
    isOpen = false;
    document.body.classList.remove('is-foundation-open');
    modal.classList.remove('is-open');
    focus.close();

    const delay = reducedMotionQuery.matches ? 0 : 250;
    if (closeTimer) clearTimeout(closeTimer);
    closeTimer = window.setTimeout(() => {
      modal.hidden = true;
      closeTimer = 0;
    }, delay);

  }

  function switchFoundation(nextIdx) {
    const targetIdx = ((nextIdx % FOUNDATIONS.length) + FOUNDATIONS.length) % FOUNDATIONS.length;
    if (targetIdx === activeIndex) return;
    activeIndex = targetIdx;

    if (reducedMotionQuery.matches || !contentEl) {
      renderFoundation(activeIndex);
      return;
    }

    if (switchTimer) {
      clearTimeout(switchTimer);
      switchTimer = 0;
    }
    contentEl.classList.add('is-switching');
    switchTimer = window.setTimeout(() => {
      renderFoundation(activeIndex);
      contentEl.classList.remove('is-switching');
      switchTimer = 0;
    }, 150);
  }

  cards.forEach((card) => {
    card.addEventListener('click', () => {
      const idx = Number(card.dataset.foundationIndex);
      if (!Number.isNaN(idx)) {
        openModal(idx, card);
      }
    });
  });

  if (nextBtn) {
    nextBtn.addEventListener('click', () => {
      switchFoundation(activeIndex + 1);
    });
  }

  dotEls.forEach((dot) => {
    dot.addEventListener('click', () => {
      const idx = Number(dot.dataset.dotIndex);
      if (!Number.isNaN(idx)) {
        switchFoundation(idx);
      }
    });
  });

  if (closeBtn) {
    closeBtn.addEventListener('click', closeModal);
  }

  modal.addEventListener('click', (e) => {
    if (e.target === modal) {
      closeModal();
    }
  });

  modal.addEventListener('keydown', (e) => {
    if (!isOpen) return;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      switchFoundation(activeIndex + 1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      switchFoundation(activeIndex - 1);
    }
  });
})();
