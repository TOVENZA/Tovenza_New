(() => {
  'use strict';

  function initEffects() {
    if (window.__tovenzaEffectsActive) return;
    window.__tovenzaEffectsActive = true;

    const rootEl = document.documentElement;
    const bodyEl = document.body;
    const canvasEl = document.getElementById('glass-canvas');
    if (!bodyEl) return;

    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
    const lerp = (a, b, t) => a + (b - a) * t;

    // -----------------------------------------------------------------------
    // (4) Faint 2% Grain Overlay & (5) Ripple Layer (both behind UI text)
    // -----------------------------------------------------------------------
    const pageContent = document.getElementById('page-content');

    function ensureLayer(id) {
      let el = document.getElementById(id);
      if (!el) {
        el = document.createElement('div');
        el.id = id;
        el.setAttribute('aria-hidden', 'true');
        if (pageContent && pageContent.parentNode === bodyEl) {
          bodyEl.insertBefore(el, pageContent);
        } else {
          bodyEl.appendChild(el);
        }
      }
      return el;
    }

    ensureLayer('fx-grain-overlay');
    const rippleLayer = ensureLayer('fx-ripple-layer');

    // -----------------------------------------------------------------------
    // (1) Subtle Magnetic Hover Pull on Explore & Signup Buttons
    // -----------------------------------------------------------------------
    const magneticPills = Array.from(
      document.querySelectorAll('.noise-pill-wrap.explore-wrap, .noise-pill-wrap.signup-wrap')
    ).map((wrap) => ({
      wrap,
      x: 0,
      y: 0,
      hovered: false
    }));

    magneticPills.forEach((pill) => {
      pill.wrap.addEventListener('mouseenter', () => {
        pill.hovered = true;
      });
      pill.wrap.addEventListener('mouseleave', () => {
        pill.hovered = false;
      });
    });

    // -----------------------------------------------------------------------
    // (3) Pointer-Following 3D Tilt (max 2deg) on Canvas Only
    // -----------------------------------------------------------------------
    const pointer = {
      x: window.innerWidth * 0.5,
      y: window.innerHeight * 0.5,
      nx: 0,
      ny: 0,
      active: false,
      isTouch: false
    };

    const canvasTilt = { rx: 0, ry: 0 };

    window.addEventListener(
      'pointermove',
      (e) => {
        if (e.isPrimary === false) return;
        const w = Math.max(window.innerWidth, 1);
        const h = Math.max(window.innerHeight, 1);
        pointer.x = e.clientX;
        pointer.y = e.clientY;
        pointer.nx = clamp((e.clientX / w) * 2 - 1, -1, 1);
        pointer.ny = clamp((e.clientY / h) * 2 - 1, -1, 1);
        pointer.isTouch = e.pointerType === 'touch';
        pointer.active = !pointer.isTouch;
      },
      { passive: true }
    );

    document.addEventListener('mouseleave', () => {
      pointer.active = false;
      magneticPills.forEach((p) => {
        p.hovered = false;
      });
    });

    window.addEventListener('blur', () => {
      pointer.active = false;
      magneticPills.forEach((p) => {
        p.hovered = false;
      });
    });

    // -----------------------------------------------------------------------
    // (5) Soft Expanding Click Ripples on Pointerdown
    // -----------------------------------------------------------------------
    window.addEventListener(
      'pointerdown',
      (e) => {
        if (reducedMotionQuery.matches) return;
        if (e.pointerType === 'mouse' && e.button !== 0) return;

        const ripple = document.createElement('span');
        ripple.className = 'fx-click-ripple';
        ripple.setAttribute('aria-hidden', 'true');
        ripple.style.setProperty('--rx', `${e.clientX.toFixed(1)}px`);
        ripple.style.setProperty('--ry', `${e.clientY.toFixed(1)}px`);
        rippleLayer.appendChild(ripple);

        const removeRipple = () => {
          if (ripple.parentNode) ripple.parentNode.removeChild(ripple);
        };
        ripple.addEventListener('animationend', removeRipple, { once: true });
        window.setTimeout(removeRipple, 850);
      },
      { passive: true }
    );

    // -----------------------------------------------------------------------
    // Animation Loop
    // -----------------------------------------------------------------------
    let rafId = 0;
    let lastTime = 0;

    function tick(now) {
      if (document.hidden) {
        rafId = 0;
        return;
      }

      if (!lastTime) lastTime = now;
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const reduced = reducedMotionQuery.matches;
      const modalOpen = rootEl.classList.contains('is-modal-open');
      const smooth = 1 - Math.exp(-dt * 10);

      // (3) Canvas-only 3D tilt (max 2deg)
      if (canvasEl) {
        const targetRx = !reduced && pointer.active && !modalOpen ? clamp(-pointer.ny * 2.0, -2, 2) : 0;
        const targetRy = !reduced && pointer.active && !modalOpen ? clamp(pointer.nx * 2.0, -2, 2) : 0;
        canvasTilt.rx = lerp(canvasTilt.rx, targetRx, smooth);
        canvasTilt.ry = lerp(canvasTilt.ry, targetRy, smooth);

        const rxOut = Math.abs(canvasTilt.rx) < 0.005 ? 0 : canvasTilt.rx;
        const ryOut = Math.abs(canvasTilt.ry) < 0.005 ? 0 : canvasTilt.ry;
        canvasEl.style.setProperty('--fx-canvas-rx', `${rxOut.toFixed(3)}deg`);
        canvasEl.style.setProperty('--fx-canvas-ry', `${ryOut.toFixed(3)}deg`);
      }

      // (1) Subtle magnetic hover pull on Explore & Signup buttons
      const PULL_RADIUS = 84;
      const MAX_PULL = 4.5;

      for (let i = 0; i < magneticPills.length; i++) {
        const pill = magneticPills[i];
        let targetX = 0;
        let targetY = 0;

        if (!reduced && !modalOpen && pointer.active) {
          const rect = pill.wrap.getBoundingClientRect();
          const restLeft = rect.left - pill.x;
          const restRight = rect.right - pill.x;
          const restTop = rect.top - pill.y;
          const restBottom = rect.bottom - pill.y;

          const dxEdge = Math.max(restLeft - pointer.x, 0, pointer.x - restRight);
          const dyEdge = Math.max(restTop - pointer.y, 0, pointer.y - restBottom);
          const edgeDist = Math.hypot(dxEdge, dyEdge);

          if (edgeDist <= PULL_RADIUS) {
            const cx = (restLeft + restRight) * 0.5;
            const cy = (restTop + restBottom) * 0.5;
            const vx = pointer.x - cx;
            const vy = pointer.y - cy;
            const len = Math.hypot(vx, vy);
            if (len > 0.5) {
              const weight = (1 - edgeDist / PULL_RADIUS) * (pill.hovered ? 1.0 : 0.65);
              const pull = MAX_PULL * weight * clamp(len / 24, 0, 1);
              targetX = (vx / len) * pull;
              targetY = (vy / len) * pull;
            }
          }
        }

        pill.x = lerp(pill.x, targetX, smooth);
        pill.y = lerp(pill.y, targetY, smooth);
        const mxOut = Math.abs(pill.x) < 0.01 ? 0 : pill.x;
        const myOut = Math.abs(pill.y) < 0.01 ? 0 : pill.y;
        pill.wrap.style.setProperty('--fx-mag-x', `${mxOut.toFixed(2)}px`);
        pill.wrap.style.setProperty('--fx-mag-y', `${myOut.toFixed(2)}px`);
      }

      rafId = requestAnimationFrame(tick);
    }

    function startLoop() {
      if (document.hidden || reducedMotionQuery.matches || rafId) return;
      lastTime = 0;
      rafId = requestAnimationFrame(tick);
    }

    function stopLoop() {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    }

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stopLoop();
      else startLoop();
    });

    reducedMotionQuery.addEventListener('change', () => {
      if (reducedMotionQuery.matches) stopLoop();
      else startLoop();
    });
    startLoop();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initEffects, { once: true });
  } else {
    initEffects();
  }
})();
