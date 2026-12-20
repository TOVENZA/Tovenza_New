import { modalFocus } from './dialog.js';

(function initTovenzaMotion() {
  let gl = window.tovenzaGL;
  let uniforms = gl?.uniforms;
  window.addEventListener('tovenza:gl-ready', () => {
    gl = window.tovenzaGL;
    uniforms = gl.uniforms;
    if (reducedMotionQuery.matches) applyStaticPose();
  });

  const sections = [
    document.querySelector('#page-content > .hero'),
    ...document.querySelectorAll('#page-content > .section')
  ].filter(Boolean);
  const hand = document.querySelector('.hand-layer');
  const cursor = document.querySelector('.press-cursor');
  const cue = document.querySelector('.cue');
  const hero = cue?.closest('.hero');
  const cueKey = 'tovenza:press-hint-seen';
  try { if (sessionStorage.getItem(cueKey)) cue?.classList.add('is-gone'); } catch {}
  function dismissCue() {
    if (!cue || cue.classList.contains('is-gone')) return;
    cue.classList.add('is-gone');
    cue.setAttribute('aria-hidden', 'true');
    try { sessionStorage.setItem(cueKey, '1'); } catch {}
  }
  let pressFrom = 0, pressTo = 0, pressStarted = 0;
  let pointerLeanX = 0, pointerLeanY = 0;

  function pressAmount(now) {
    const fraction = Math.min(1, Math.max(0, (now - pressStarted) / 600));
    if (fraction === 1 || pressFrom === pressTo) return pressTo;
    let low = 0, high = 1;
    for (let i = 0; i < 12; i++) {
      const t = (low + high) * .5, u = 1 - t;
      const x = 3 * u * u * t * .22 + 3 * u * t * t * .36 + t * t * t;
      if (x < fraction) low = t; else high = t;
    }
    return pressFrom + (pressTo - pressFrom) * (1 - (1 - (low + high) * .5) ** 3);
  }

  function easePress(next) {
    const now = performance.now();
    pressFrom = pressAmount(now);
    pressTo = next;
    pressStarted = now;
  }
  const progressBar = document.querySelector('.story-progress i');
  let lastScrollMotion = -Infinity;
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
  const cursorX = createSpring(0, 420, .88);
  const cursorY = createSpring(0, 420, .88);
  let cursorVisible = false;
  let sectionBounds = [];
  let maxScroll = 0;

  const counterEl = document.querySelector('#site-chrome .footer-row > span:first-child');
  const wordmarkEl = document.querySelector('.hero .wordmark');
  const taglineEl = document.querySelector('.hero .tagline');
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  const rootEl = document.documentElement;
  const isSubpage = document.body.classList.contains('page-foundations');
  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

  // Hero, Career, Astrology and Learning poses keep the original frosted-glass shader.
  const SECTION_POSES = [
    { x: 0, y: 0, z: -.18, roll: 0, pitch: 0, scale: 1, opacity: 1, themeMix: 1 },
    { x: .13, y: -.015, z: -.36, roll: .045, pitch: -.025, scale: .94, opacity: .88, themeMix: 1 },
    { x: -.12, y: .03, z: -.49, roll: -.055, pitch: .03, scale: 1.04, opacity: .84, themeMix: 1 },
    { x: .08, y: .018, z: -.28, roll: .028, pitch: .015, scale: .91, opacity: .9, themeMix: 1 }
  ];

  // Asymmetric Press-and-Peel tuning (~140ms firm impact vs ~340ms organic peel-away)
  const PRESS_Z_TARGET = 0.34;
  const PRESS_SCALE_TARGET = 1.016;
  const WHEEL_PRESS_Z = 0.12;
  const PRESS_STIFFNESS = 560;
  const PRESS_DAMPING_RATIO = 0.88;
  const PEEL_STIFFNESS = 105;
  const PEEL_DAMPING_RATIO = 1.04;

  // Wrist-pivot 3D parallax (lower wrist pivot y = -0.42 in plate space)
  const MAX_ROLL_PARALLAX = 0.056; // ~3.2 deg (within 2.5 - 3.5 deg)
  const MAX_PITCH_PARALLAX = 0.052; // ~3.0 deg (within 2.5 - 3.5 deg)

  // Heavy architectural glass drag inertia & trailing hand lag (~60ms)
  const DRAG_SCROLL_GAIN = 1.15;
  const GLASS_INERTIA_DECAY = 2.6;
  const HAND_LAG_TAU = 0.06;
  const INTERACTIVE_SELECTOR = 'a, button, input, textarea, select, [role="button"], .noise-pill-wrap, .noise-pill-btn, .explore-tab, .signup-tab, .home-tab, .horizons-tab, .foundation-card, .section--inline, #foundation-modal, #signup-modal, #menu-overlay';

  function createSpring(initialValue, stiffness, dampingRatio = 1.0) {
    return {
      value: initialValue,
      velocity: 0,
      target: initialValue,
      stiffness,
      damping: 2 * dampingRatio * Math.sqrt(stiffness)
    };
  }

  function setSpringDynamics(spring, stiffness, dampingRatio) {
    spring.stiffness = stiffness;
    spring.damping = 2 * dampingRatio * Math.sqrt(stiffness);
  }

  function stepSpring(spring, dt) {
    const accel = spring.stiffness * (spring.target - spring.value) - spring.damping * spring.velocity;
    spring.velocity += accel * dt;
    spring.value += spring.velocity * dt;
  }

  function snapSpring(spring) {
    spring.value = spring.target;
    spring.velocity = 0;
  }

  // 1.2s cubic-out entrance reveal (from deeper frosted blur into normal resting plane)
  const ENTRANCE_DURATION_SEC = 1.2;
  const ENTRANCE_START_Z = -0.92;

  // Tactile "wipe-the-frost" pointer trail (14 points decaying over 2.4s) & tempered-glass ripple
  const TRAIL_COUNT = 14;
  const TRAIL_DECAY_SEC = 2.4;
  const RIPPLE_DURATION_SEC = 1.05;

  const reducedInitial = reducedMotionQuery.matches;
  const springs = {
    x: createSpring(0.0, 125, 1.0),
    y: createSpring(0.0, 145, 1.0),
    z: createSpring(reducedInitial ? -0.18 : ENTRANCE_START_Z, PEEL_STIFFNESS, PEEL_DAMPING_RATIO),
    scale: createSpring(1.0, PEEL_STIFFNESS, PEEL_DAMPING_RATIO),
    pointerActive: createSpring(0.0, 95, 1.0),
    roll: createSpring(0.0, 115, 1.0),
    pitch: createSpring(0.0, 115, 1.0),
    opacity: createSpring(reducedInitial ? 1.0 : 0.72, 75, 1.0),
    themeMix: createSpring(1.0, 65, 1.0),
    cardTiltX: createSpring(0.0, 95, 1.0),
    cardTiltY: createSpring(0.0, 95, 1.0)
  };
  springs.opacity.target = 1.0;

  const pointer = { nx: 0, ny: 0, active: false };
  const pointerClient = { x: 0, y: 0, active: false, isTouch: false };
  const trailPoints = Array.from({ length: TRAIL_COUNT }, () => ({
    x: 0.5,
    y: 0.5,
    age: TRAIL_DECAY_SEC,
    strength: 0
  }));
  let trailWriteIdx = 0;
  let lastTrailX = -1;
  let lastTrailY = -1;
  let lastTrailTime = 0;
  const ripple = { originX: 0.5, originY: 0.5, progress: 0, strength: 0, active: false };
  let isPressing = false;
  let isMouseDragging = false;
  let isModalOpen = false;
  let activePointerId = null;
  let lastDragY = 0;
  let lastDragTime = 0;
  let dragVelocity = 0; // px/sec scroll velocity
  let dragMoved = false;
  let hasDragSettling = false;
  let dragHandOffsetY = 0;
  let trailingLagY = 0;
  let scrollMomentumY = 0;
  let scrollPressEnergy = 0;
  let lastScrollY = window.scrollY;
  let currentLightTheme = null;
  let lastCounterIndex = -1;

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function smoothstep01(t) {
    const c = clamp(t, 0, 1);
    return c * c * (3 - 2 * c);
  }

  function getMaxScroll() {
    return maxScroll;
  }

  function getNearestSectionTop(sy) {
    if (sections.length === 0) return sy;
    let bestTop = 0;
    let bestDist = Infinity;
    for (let i = 0; i < sections.length; i++) {
      const top = clamp(sectionBounds[i].top, 0, maxScroll);
      const dist = Math.abs(top - sy);
      if (dist < bestDist) {
        bestDist = dist;
        bestTop = top;
      }
    }
    return bestTop;
  }

  function getScrollProgress() {
    if (sections.length === 0) return { index: 0, floatPos: 0 };

    const vh = Math.max(window.innerHeight, 1);
    const viewCenter = window.scrollY + vh * 0.5;
    const centers = sectionBounds;

    if (viewCenter <= centers[0].center) {
      return { index: 0, floatPos: 0 };
    }
    const lastIdx = centers.length - 1;
    if (viewCenter >= centers[lastIdx].center) {
      return { index: lastIdx, floatPos: lastIdx };
    }

    for (let i = 0; i < lastIdx; i++) {
      const c0 = centers[i].center;
      const c1 = centers[i + 1].center;
      if (viewCenter >= c0 && viewCenter <= c1) {
        const span = Math.max(c1 - c0, 1);
        const t = (viewCenter - c0) / span;
        const floatPos = i + t;
        return { index: clamp(Math.round(floatPos), 0, lastIdx), floatPos };
      }
    }
    return { index: 0, floatPos: 0 };
  }

  function sampleSectionPose(floatPos) {
    const maxIdx = SECTION_POSES.length - 1;
    const clamped = clamp(floatPos, 0, maxIdx);
    const i0 = Math.floor(clamped);
    const i1 = Math.min(i0 + 1, maxIdx);
    const t = smoothstep01(clamped - i0);
    const p0 = SECTION_POSES[i0];
    const p1 = SECTION_POSES[i1];

    return {
      x: lerp(p0.x, p1.x, t),
      y: lerp(p0.y, p1.y, t),
      z: lerp(p0.z, p1.z, t),
      roll: lerp(p0.roll, p1.roll, t),
      pitch: lerp(p0.pitch, p1.pitch, t),
      scale: lerp(p0.scale, p1.scale, t),
      opacity: lerp(p0.opacity, p1.opacity, t),
      themeMix: lerp(p0.themeMix, p1.themeMix, t)
    };
  }

  function updateSectionCounter(index) {
    if (!counterEl || index === lastCounterIndex) return;
    lastCounterIndex = index;
    const total = Math.max(sections.length, 1);
    const numStr = String(index + 1).padStart(2, '0');
    const totalStr = String(total).padStart(2, '0');
    counterEl.textContent = `${numStr} / ${totalStr}`;
    counterEl.setAttribute('aria-label', `Section ${index + 1} of ${total}`);
  }

  function applyTheme(themeMix) {
    const clampedMix = clamp(themeMix, 0, 1);
    rootEl.style.setProperty('--theme-mix', clampedMix.toFixed(4));

    const isLight = clampedMix >= 0.5;
    if (isLight !== currentLightTheme) {
      currentLightTheme = isLight;
      rootEl.classList.toggle('theme-dark', !isLight);
      if (themeMeta) {
        themeMeta.setAttribute('content', isLight ? '#FAFAFA' : '#141413');
      }
    }
  }

  function updateTargets(elapsedSec, dt) {
    const vh = Math.max(window.innerHeight, 1);

    // Heavy architectural-glass momentum decay & gentle section settling on drag release
    if (!isMouseDragging && (Math.abs(dragVelocity) > 1.5 || hasDragSettling)) {
      let stepVel = dragVelocity;

      if (hasDragSettling && Math.abs(dragVelocity) < 260) {
        const nearestTop = getNearestSectionTop(window.scrollY);
        const diff = nearestTop - window.scrollY;
        if (Math.abs(diff) < vh * 0.36) {
          const settleVel = clamp(diff * 3.2, -280, 280);
          stepVel = lerp(dragVelocity, settleVel, 0.25);
          if (Math.abs(diff) < 1.2 && Math.abs(dragVelocity) < 8) {
            window.scrollTo({ top: nearestTop, behavior: 'instant' });
            dragVelocity = 0;
            hasDragSettling = false;
            stepVel = 0;
          }
        } else {
          hasDragSettling = false;
        }
      }

      if (Math.abs(stepVel) > 0.5) {
        const nextScroll = clamp(window.scrollY + stepVel * dt, 0, getMaxScroll());
        window.scrollTo({ top: nextScroll, behavior: 'instant' });
        lastScrollY = window.scrollY;

        scrollPressEnergy = Math.max(scrollPressEnergy, clamp(Math.abs(stepVel) / 1600, 0, 0.65));
        dragVelocity *= Math.exp(-dt * GLASS_INERTIA_DECAY);

        if (nextScroll <= 0 || nextScroll >= getMaxScroll()) {
          dragVelocity = 0;
          hasDragSettling = false;
        }
      }
    } else if (!isMouseDragging) {
      dragVelocity = 0;
    }

    // Trailing hand lag (~60ms behind scroll deceleration) before easing back to center rest
    if (!isPressing) {
      dragHandOffsetY *= Math.exp(-dt * 4.4);
    }
    scrollMomentumY *= Math.exp(-dt * 6.5);
    scrollPressEnergy *= Math.exp(-dt * 5.2);

    const decelSignal = !isMouseDragging ? clamp((dragVelocity / vh) * 0.045, -0.09, 0.09) : 0;
    const targetLagY = clamp(dragHandOffsetY + scrollMomentumY + decelSignal, -0.20, 0.20);
    const lagAlpha = 1.0 - Math.exp(-dt / HAND_LAG_TAU);
    trailingLagY += (targetLagY - trailingLagY) * (isPressing ? Math.min(1.0, lagAlpha * 1.8) : lagAlpha);

    const { index, floatPos } = getScrollProgress();
    updateSectionCounter(index);

    const pose = sampleSectionPose(floatPos);
    const reduced = reducedMotionQuery.matches;

    // 1.2s cubic-out entrance reveal (snaps immediately under prefers-reduced-motion)
    const entranceT = reduced ? 1.0 : clamp(elapsedSec / ENTRANCE_DURATION_SEC, 0, 1);
    const entranceEase = 1.0 - Math.pow(1.0 - entranceT, 3);
    const entranceZOffset = (1.0 - entranceEase) * (ENTRANCE_START_Z - SECTION_POSES[0].z);
    const entranceOpacity = lerp(0.72, 1.0, entranceEase);

    // Decay tactile wipe-the-frost cursor trail over 2.5s
    for (let i = 0; i < TRAIL_COUNT; i++) {
      const pt = trailPoints[i];
      if (reduced) {
        pt.age = TRAIL_DECAY_SEC;
        pt.strength = 0;
      } else if (pt.age < TRAIL_DECAY_SEC) {
        pt.age = Math.min(TRAIL_DECAY_SEC, pt.age + dt);
        pt.strength = smoothstep01(1.0 - pt.age / TRAIL_DECAY_SEC);
      } else {
        pt.strength = 0;
      }
    }

    // Update click-hold tempered-glass refraction ripple envelope
    if (!reduced && ripple.active) {
      ripple.progress += dt / RIPPLE_DURATION_SEC;
      if (ripple.progress >= 1.0) {
        ripple.progress = 1.0;
        ripple.strength = 0.0;
        ripple.active = false;
      } else {
        const rise = clamp(ripple.progress / 0.07, 0, 1);
        const decay = Math.exp(-ripple.progress * 3.1) * (1.0 - ripple.progress);
        ripple.strength = rise * decay * (isPressing ? 1.0 : 0.85);
      }
    } else {
      ripple.strength = 0.0;
      ripple.active = false;
    }

    // Wrist-pivot 3D parallax (lower wrist pivot y = -0.42 so fingertips displace more than wrist)
    let moveX = 0;
    let moveY = 0;
    let moveRoll = 0;
    let movePitch = 0;
    let breathX = 0;
    let breathY = 0;
    let breathZ = 0;
    let breathRoll = 0;
    let breathPitch = 0;
    let livingBreathScale = 0;

    if (!reduced) {
      if (pointer.active) {
        moveRoll = -pointer.nx * MAX_ROLL_PARALLAX;
        movePitch = pointer.ny * MAX_PITCH_PARALLAX;

      }

      const pointerLength = Math.max(1, Math.hypot(pointer.nx, pointer.ny));
      const leanAlpha = 1 - Math.pow(.94, dt * 60);
      const plateHeight = Math.max(1, uniforms?.uPlateSize?.value.y ?? vh);
      pointerLeanX += ((pointer.active ? pointer.nx * 10 / pointerLength : 0) - pointerLeanX) * leanAlpha;
      pointerLeanY += ((pointer.active ? pointer.ny * 10 / pointerLength : 0) - pointerLeanY) * leanAlpha;
      moveX = pointerLeanX / plateHeight;
      moveY = pointerLeanY / plateHeight;
      const breathPhase = (elapsedSec * Math.PI * 2) / 6;
      const livingBreathY = Math.sin(breathPhase) * 0.006;
      livingBreathScale = .015 * (1 - Math.cos(breathPhase)) * .5;

      breathX = Math.sin(elapsedSec * 0.55) * 0.0035;
      breathY = Math.cos(elapsedSec * 0.42) * 0.004 + livingBreathY;
      breathZ = Math.sin(elapsedSec * 0.70) * 0.009;
      breathRoll = Math.sin(elapsedSec * 0.35) * 0.006;
      breathPitch = Math.cos(elapsedSec * 0.48) * 0.005;
    }

    // Asymmetric press-and-peel dynamics (~140ms impact vs ~340ms release)
    if (isPressing) {
      setSpringDynamics(springs.z, PRESS_STIFFNESS, PRESS_DAMPING_RATIO);
      setSpringDynamics(springs.scale, PRESS_STIFFNESS, PRESS_DAMPING_RATIO);
      setSpringDynamics(springs.y, 520, 0.96);
    } else {
      const wheelActive = scrollPressEnergy > 0.08;
      setSpringDynamics(springs.z, wheelActive ? 220 : PEEL_STIFFNESS, PEEL_DAMPING_RATIO);
      setSpringDynamics(springs.scale, PEEL_STIFFNESS, PEEL_DAMPING_RATIO);
      setSpringDynamics(springs.y, 135, 1.0);
    }

    const press = reduced ? 0 : pressAmount(performance.now());
    const activeZ = lerp(lerp(pose.z + breathZ + entranceZOffset, WHEEL_PRESS_Z, clamp(scrollPressEnergy, 0, 1)), PRESS_Z_TARGET, press);

    const coupledY = reduced ? 0 : trailingLagY;

    let leanX = 0;
    let leanY = 0;
    let leanRoll = 0;
    let leanPitch = 0;
    if (!reduced && !isModalOpen) {
      for (let i = 0; i < noisePillGroups.length; i++) {
        const g = noisePillGroups[i];
        if (!g.hovered && !g.focused) continue;
        if (g.role === 'signup') {
          leanX += 0.035;
          leanY += 0.035;
          leanRoll -= 0.052;
          leanPitch += 0.028;
        } else if (g.role === 'explore') {
          leanY -= 0.038;
          leanPitch -= 0.032;
        }
      }
    }

    const pointerVisible = !reduced && pointerClient.active && !pointerClient.isTouch;
    setSpringDynamics(springs.pointerActive, pointerVisible ? 160 : 42, 1.0);
    springs.pointerActive.target = pointerVisible ? 1.0 : 0.0;

    if (isModalOpen) {
      // Smoothly hide the hand (~220ms) while #signup-modal is open
      setSpringDynamics(springs.opacity, 450, 1.0);
      springs.opacity.target = 0.0;
    } else {
      setSpringDynamics(springs.opacity, elapsedSec < ENTRANCE_DURATION_SEC ? 75 : 280, 1.0);
      springs.opacity.target = (isPressing ? Math.max(pose.opacity, 0.96) : pose.opacity) * entranceOpacity;
    }

    springs.x.target = pose.x + moveX + breathX + leanX;
    springs.y.target = pose.y + moveY + breathY + coupledY + leanY;
    springs.z.target = activeZ;
    springs.scale.target = !reduced ? lerp(pose.scale + livingBreathScale, PRESS_SCALE_TARGET, press) : 1.0;
    springs.roll.target = clamp(pose.roll + moveRoll + breathRoll + leanRoll, -0.209, 0.209);
    springs.pitch.target = clamp(pose.pitch + movePitch + breathPitch + leanPitch, -0.14, 0.14);
    springs.themeMix.target = pose.themeMix;

    if (isModalOpen && !reduced && pointer.active && !pointerClient.isTouch) {
      springs.cardTiltX.target = clamp(pointer.ny * 2.5, -2.5, 2.5);
      springs.cardTiltY.target = clamp(pointer.nx * 2.5, -2.5, 2.5);
    } else {
      springs.cardTiltX.target = 0.0;
      springs.cardTiltY.target = 0.0;
    }
  }

  function writeHeroPush() {
    const reduced = reducedMotionQuery.matches;
    const vh = Math.max(window.innerHeight, 1);
    const heroScrollT = clamp(window.scrollY / Math.max(vh * 0.78, 1), 0, 1);
    const dragLiftY = reduced ? 0 : Math.max(0, trailingLagY) * vh * 0.28;
    const scrollLiftY = reduced ? 0 : heroScrollT * vh * 0.16;
    const pushPx = -(scrollLiftY + dragLiftY);
    const frostT = reduced ? 0 : smoothstep01(heroScrollT);
    const frostOpacity = 1.0 - frostT * 0.78;

    rootEl.style.setProperty('--hero-push-y', `${pushPx.toFixed(2)}px`);
    rootEl.style.setProperty('--hero-frost-opacity', frostOpacity.toFixed(3));
    const isPushing = !reduced && heroScrollT > 0.004;
    if (wordmarkEl) {
      wordmarkEl.classList.toggle('is-pushing', isPushing);
    }
    if (taglineEl) {
      taglineEl.classList.toggle('is-pushing', isPushing);
    }
  }

  function writeUniforms() {
    applyTheme(springs.themeMix.value);
    writeHeroPush();
    if (signupTiltEl) {
      const tx = Math.abs(springs.cardTiltX.value) < 0.005 ? 0 : springs.cardTiltX.value;
      const ty = Math.abs(springs.cardTiltY.value) < 0.005 ? 0 : springs.cardTiltY.value;
      signupTiltEl.style.setProperty('--card-tilt-x', `${tx.toFixed(3)}deg`);
      signupTiltEl.style.setProperty('--card-tilt-y', `${ty.toFixed(3)}deg`);
    }

    if (!uniforms) return;
    if (uniforms.uHandOffset) {
      uniforms.uHandOffset.value.set(springs.x.value, springs.y.value, springs.z.value);
    }
    if (uniforms.uHandScale) {
      uniforms.uHandScale.value = springs.scale.value;
    }
    if (uniforms.uPointerActive) {
      uniforms.uPointerActive.value = clamp(springs.pointerActive.value, 0, 1);
    }
    if (uniforms.uPressFocus) {
      uniforms.uPressFocus.value = reducedMotionQuery.matches || isModalOpen ? 0 : pressAmount(performance.now());
    }
    if (uniforms.uHandRoll) {
      uniforms.uHandRoll.value = springs.roll.value;
    }
    if (uniforms.uHandPitch) {
      uniforms.uHandPitch.value = springs.pitch.value;
    }
    if (uniforms.uHandTilt) {
      uniforms.uHandTilt.value.set(springs.roll.value, springs.pitch.value);
    }
    if (uniforms.uHandOpacity) {
      uniforms.uHandOpacity.value = clamp(springs.opacity.value, 0, 1);
    }
    if (uniforms.uThemeMix) {
      uniforms.uThemeMix.value = clamp(springs.themeMix.value, 0, 1);
    }
    if (uniforms.uTrail && Array.isArray(uniforms.uTrail.value)) {
      const arr = uniforms.uTrail.value;
      const count = Math.min(arr.length, TRAIL_COUNT);
      for (let i = 0; i < count; i++) {
        arr[i].set(trailPoints[i].x, trailPoints[i].y, trailPoints[i].strength, 0);
      }
    }
    if (uniforms.uRippleOrigin) {
      uniforms.uRippleOrigin.value.set(ripple.originX, ripple.originY);
    }
    if (uniforms.uRippleProgress) {
      uniforms.uRippleProgress.value = ripple.progress;
    }
    if (uniforms.uRippleStrength) {
      uniforms.uRippleStrength.value = ripple.strength;
    }
  }

  const PILL_GLINT_RANGE_PX = 96;
  const PILL_MAGNETIC_RANGE_PX = 28;
  const PILL_MAX_MAGNETIC_PX = 2.5;

  const noisePillGroups = Array.from(document.querySelectorAll('.noise-pill-wrap')).map((wrap, idx) => ({
    wrap,
    btn: wrap.querySelector('.noise-pill-btn'),
    role: wrap.classList.contains('signup-wrap')
      ? 'signup'
      : wrap.classList.contains('explore-wrap')
        ? 'explore'
        : wrap.classList.contains('home-wrap')
          ? 'home'
          : wrap.classList.contains('horizons-wrap')
            ? 'horizons'
            : wrap.classList.contains('signup-modal-cta-wrap')
              ? 'modal'
              : 'other',
    orbs: Array.from(wrap.querySelectorAll('.noise-orb')),
    phaseOffset: idx * 2.1,
    rgbPhase: idx * 2.1,
    rgbAngle: idx * 120,
    rgbActive: false,
    rgbTimer: 0,
    magX: createSpring(0.0, 240, 0.92),
    magY: createSpring(0.0, 240, 0.92),
    hovered: false,
    focused: false,
    detentTimer: 0
  }));

  function measureLayout() {
    sectionBounds = sections.map((el) => ({ top: el.offsetTop, center: el.offsetTop + Math.min(el.offsetHeight, window.innerHeight) * 0.5 }));
    maxScroll = Math.max(0, rootEl.scrollHeight - window.innerHeight);
    for (const group of noisePillGroups) {
      const rect = group.wrap.getBoundingClientRect();
      group.bounds = {
        left: rect.left - group.magX.value, right: rect.right - group.magX.value,
        top: rect.top - group.magY.value, bottom: rect.bottom - group.magY.value,
        scrollY: window.scrollY
      };
    }
  }

  function updatePillProximity() {
    const reduced = reducedMotionQuery.matches;
    for (let i = 0; i < noisePillGroups.length; i++) {
      const group = noisePillGroups[i];
      const wrap = group.wrap;
      if (!pointerClient.active || pointerClient.isTouch) {
        wrap.style.setProperty('--glint-alpha', '0');
        group.magX.target = 0;
        group.magY.target = 0;
        if (reduced) {
          snapSpring(group.magX);
          snapSpring(group.magY);
        }
        continue;
      }

      const { left: restLeft, right: restRight, top, bottom, scrollY } = group.bounds;
      const scrollOffset = group.role === 'explore' ? window.scrollY - scrollY : 0;
      const restTop = top - scrollOffset;
      const restBottom = bottom - scrollOffset;

      const localX = pointerClient.x - restLeft - group.magX.value;
      const localY = pointerClient.y - restTop - group.magY.value;
      const dxEdge = Math.max(restLeft - pointerClient.x, 0, pointerClient.x - restRight);
      const dyEdge = Math.max(restTop - pointerClient.y, 0, pointerClient.y - restBottom);
      const edgeDist = Math.hypot(dxEdge, dyEdge);

      wrap.style.setProperty('--glint-x', `${localX.toFixed(1)}px`);
      wrap.style.setProperty('--glint-y', `${localY.toFixed(1)}px`);
      const glintAlpha = edgeDist <= PILL_GLINT_RANGE_PX ? clamp(1 - edgeDist / PILL_GLINT_RANGE_PX, 0, 1) : 0;
      wrap.style.setProperty('--glint-alpha', glintAlpha.toFixed(3));

      if (!reduced && group.role !== 'modal' && edgeDist <= PILL_MAGNETIC_RANGE_PX) {
        const cx = (restLeft + restRight) * 0.5;
        const cy = (restTop + restBottom) * 0.5;
        const vx = pointerClient.x - cx;
        const vy = pointerClient.y - cy;
        const vLen = Math.hypot(vx, vy);
        if (vLen > 0.5) {
          const proximity = 1 - smoothstep01(edgeDist / PILL_MAGNETIC_RANGE_PX);
          const pull = PILL_MAX_MAGNETIC_PX * clamp(vLen / 24, 0, 1) * proximity;
          group.magX.target = (vx / vLen) * pull;
          group.magY.target = (vy / vLen) * pull;
        } else {
          group.magX.target = 0;
          group.magY.target = 0;
        }
      } else {
        group.magX.target = 0;
        group.magY.target = 0;
        if (reduced) {
          snapSpring(group.magX);
          snapSpring(group.magY);
        }
      }
    }
    updateModalCardGlint();
  }

  function writePillMagnetic() {
    for (let i = 0; i < noisePillGroups.length; i++) {
      const group = noisePillGroups[i];
      const mx = Math.abs(group.magX.value) < 0.005 ? 0 : group.magX.value;
      const my = Math.abs(group.magY.value) < 0.005 ? 0 : group.magY.value;
      group.wrap.style.setProperty('--mag-x', `${mx.toFixed(2)}px`);
      group.wrap.style.setProperty('--mag-y', `${my.toFixed(2)}px`);
    }
  }

  function triggerPillRgbPulse(group) {
    if (!group || (group.role !== 'explore' && group.role !== 'signup' && group.role !== 'home' && group.role !== 'horizons')) return;
    const { wrap } = group;
    if (group.rgbTimer) {
      clearTimeout(group.rgbTimer);
      group.rgbTimer = 0;
    }
    group.rgbActive = true;
    wrap.classList.remove('is-rgb-active');
    void wrap.offsetWidth;
    wrap.classList.add('is-rgb-active');
    group.rgbTimer = window.setTimeout(() => {
      group.rgbActive = false;
      group.rgbTimer = 0;
      wrap.classList.remove('is-rgb-active');
    }, 1400);
  }

  noisePillGroups.forEach((group) => {
    const { wrap, btn } = group;
    wrap.addEventListener('mouseenter', () => {
      group.hovered = true;
    });
    wrap.addEventListener('mouseleave', () => {
      group.hovered = false;
    });
    if (btn) {
      btn.addEventListener('focusin', () => {
        try {
          group.focused = btn.matches(':focus-visible');
        } catch (_) {
          group.focused = true;
        }
      });
      btn.addEventListener('focusout', () => {
        group.focused = false;
      });
      const triggerDetent = () => {
        if (group.detentTimer) {
          clearTimeout(group.detentTimer);
          group.detentTimer = 0;
        }
        btn.classList.remove('is-detent');
        void btn.offsetWidth;
        btn.classList.add('is-detent');
        group.detentTimer = window.setTimeout(() => {
          btn.classList.remove('is-detent');
          group.detentTimer = 0;
        }, 240);
      };
      btn.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        triggerDetent();
      });
      btn.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          triggerDetent();
        }
      });
      if (group.role === 'explore' || group.role === 'signup' || group.role === 'home' || group.role === 'horizons') {
        btn.addEventListener('click', () => {
          triggerPillRgbPulse(group);
        });
      }
    }
  });

  function updateNoisePillOrbs(elapsedSec, reduced, dt = 0.016) {
    if (noisePillGroups.length === 0) return;
    for (let g = 0; g < noisePillGroups.length; g++) {
      const group = noisePillGroups[g];
      const o0 = group.orbs[0];
      const o1 = group.orbs[1];
      const o2 = group.orbs[2];
      if (reduced) {
        group.wrap.style.setProperty('--rgb-angle', '0deg');
        if (o0) o0.style.transform = 'translate3d(-26px, -4px, 0)';
        if (o1) o1.style.transform = 'translate3d(24px, 4px, 0)';
        if (o2) o2.style.transform = 'translate3d(0px, -6px, 0)';
        continue;
      }
      const boosted = group.hovered || group.focused || group.rgbActive;
      group.rgbPhase += dt * (boosted ? 1.45 : 0.65);
      group.rgbAngle = (group.rgbAngle + dt * (boosted ? 135 : 42)) % 360;
      group.wrap.style.setProperty('--rgb-angle', `${group.rgbAngle.toFixed(1)}deg`);
      const t = group.rgbPhase;
      if (o0) {
        const x0 = Math.sin(t * 0.85) * 34 + Math.cos(t * 0.37) * 10;
        const y0 = Math.cos(t * 0.62 + 0.8) * 14;
        o0.style.transform = `translate3d(${x0.toFixed(1)}px, ${y0.toFixed(1)}px, 0)`;
      }
      if (o1) {
        const x1 = Math.cos(t * 0.72 + 2.1) * 36 + Math.sin(t * 0.31) * 9;
        const y1 = Math.sin(t * 0.54 + 1.9) * 14;
        o1.style.transform = `translate3d(${x1.toFixed(1)}px, ${y1.toFixed(1)}px, 0)`;
      }
      if (o2) {
        const x2 = Math.sin(t * 0.63 + 4.2) * 32 + Math.cos(t * 0.43) * 11;
        const y2 = Math.cos(t * 0.78 + 3.4) * 13;
        o2.style.transform = `translate3d(${x2.toFixed(1)}px, ${y2.toFixed(1)}px, 0)`;
      }
    }
  }

  function applyStaticPose() {
    updateTargets(0, 0.016);
    updateNoisePillOrbs(0, true);
    updatePillProximity();
    Object.values(springs).forEach(snapSpring);
    writeUniforms();
    writePillMagnetic();
    if (gl && typeof gl.renderFrame === 'function') {
      gl.renderFrame();
    }
  }

  function pushTrailPoint(uvX, uvY) {
    if (reducedMotionQuery.matches) return;
    const now = performance.now();
    const dist = lastTrailX < 0 ? 1 : Math.hypot(uvX - lastTrailX, uvY - lastTrailY);
    if (dist < 0.008 && now - lastTrailTime < 30) return;

    const pt = trailPoints[trailWriteIdx];
    pt.x = uvX;
    pt.y = uvY;
    pt.age = 0;
    pt.strength = 1.0;
    trailWriteIdx = (trailWriteIdx + 1) % TRAIL_COUNT;
    lastTrailX = uvX;
    lastTrailY = uvY;
    lastTrailTime = now;
  }

  function startGrab(clientX, clientY, pointerId, pointerType) {
    isPressing = true;
    easePress(1);
    if (window.scrollY < (sectionBounds[1]?.top ?? window.innerHeight)) {
      dismissCue();
      hero?.classList.add('is-hand-pressed');
    }
    cursor?.classList.toggle('is-held', cursorVisible);
    dragMoved = false;
    hasDragSettling = false;
    activePointerId = pointerId;
    dragVelocity = 0;
    lastDragY = clientY;
    lastDragTime = performance.now();
    isMouseDragging = pointerType !== 'touch';
    if (!reducedMotionQuery.matches) {
      const w = Math.max(window.innerWidth, 1);
      const h = Math.max(window.innerHeight, 1);
      ripple.originX = clamp(clientX / w, 0, 1);
      ripple.originY = clamp(1 - clientY / h, 0, 1);
      ripple.progress = 0;
      ripple.strength = 0;
      ripple.active = true;
    } else {
      ripple.active = false;
      ripple.strength = 0;
    }
    if (!isSubpage) {
      rootEl.classList.add('is-grabbing');
    }
    if (reducedMotionQuery.matches) applyStaticPose();
  }

  function endGrab(pointerId) {
    if (!isPressing) return;
    if (pointerId !== null && activePointerId !== null && pointerId !== activePointerId) return;
    if (isMouseDragging && dragMoved) {
      hasDragSettling = true;
    }
    isPressing = false;
    easePress(0);
    hero?.classList.remove('is-hand-pressed');
    cursor?.classList.remove('is-held');
    isMouseDragging = false;
    activePointerId = null;
    rootEl.classList.remove('is-grabbing');
    if (reducedMotionQuery.matches) applyStaticPose();
  }

  // Pointer parallax (MOVE) + Physical Drag-to-Scroll
  function hideCursor() {
    cursorVisible = false;
    rootEl.classList.remove('has-press-cursor');
  }

  window.addEventListener(
    'pointermove',
    (e) => {
      if (e.isPrimary === false) return;
      const overHand = cursor && finePointer.matches && !reducedMotionQuery.matches &&
        e.pointerType !== 'touch' && !isModalOpen && e.target.closest?.('.hero') && !e.target.closest?.(INTERACTIVE_SELECTOR);
      if (overHand) {
        cursorX.target = e.clientX;
        cursorY.target = e.clientY;
        if (!cursorVisible) {
          snapSpring(cursorX);
          snapSpring(cursorY);
          cursorVisible = true;
          rootEl.classList.add('has-press-cursor');
        }
      } else hideCursor();
      const w = Math.max(window.innerWidth, 1);
      const h = Math.max(window.innerHeight, 1);
      pointer.nx = clamp((e.clientX / w) * 2 - 1, -1, 1);
      pointer.ny = clamp(-((e.clientY / h) * 2 - 1), -1, 1);
      pointer.active = true;
      pointerClient.x = e.clientX;
      pointerClient.y = e.clientY;
      pointerClient.active = true;
      pointerClient.isTouch = e.pointerType === 'touch';
      updatePillProximity();

      const uvX = clamp(e.clientX / w, 0, 1);
      const uvY = clamp(1 - e.clientY / h, 0, 1);
      if (uniforms && uniforms.uPointer) {
        uniforms.uPointer.value.set(uvX, uvY);
      }
      if (e.pointerType !== 'touch') {
        pushTrailPoint(uvX, uvY);
      }

      if (!isModalOpen && isPressing && (activePointerId === null || e.pointerId === activePointerId)) {
        const now = performance.now();
        const dy = e.clientY - lastDragY;
        const dt = Math.max((now - lastDragTime) / 1000, 0.004);
        lastDragY = e.clientY;
        lastDragTime = now;

        if (Math.abs(dy) > 1.5) dragMoved = true;

        dragHandOffsetY = clamp(dragHandOffsetY + (-dy / h) * 0.78, -0.18, 0.18);

        if (isMouseDragging && !isSubpage) {
          const scrollDelta = -dy * DRAG_SCROLL_GAIN;
          const nextScroll = clamp(window.scrollY + scrollDelta, 0, getMaxScroll());
          window.scrollTo({ top: nextScroll, behavior: 'instant' });
          lastScrollY = window.scrollY;

          const instVel = scrollDelta / dt;
          dragVelocity = lerp(dragVelocity, clamp(instVel, -3600, 3600), 0.45);
        }
      }
    },
    { passive: true }
  );

  if (window.PointerEvent) {
    window.addEventListener('pointerdown', (e) => {
      if (isModalOpen || isSubpage) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (e.target && e.target.closest && e.target.closest(INTERACTIVE_SELECTOR)) return;
      startGrab(e.clientX, e.clientY, e.pointerId, e.pointerType);
    });
    window.addEventListener('pointerup', (e) => endGrab(e.pointerId));
    window.addEventListener('pointercancel', (e) => endGrab(e.pointerId));
  } else {
    window.addEventListener(
      'touchstart',
      (e) => {
        if (isModalOpen || isSubpage) return;
        if (e.target && e.target.closest && e.target.closest(INTERACTIVE_SELECTOR)) return;
        const t = e.touches[0];
        if (t) startGrab(t.clientX, t.clientY, null, 'touch');
      },
      { passive: true }
    );
    window.addEventListener('touchend', () => endGrab(null), { passive: true });
    window.addEventListener('touchcancel', () => endGrab(null), { passive: true });
  }
  document.addEventListener('mouseleave', () => {
    hideCursor();
    pointer.active = false;
    pointerClient.active = false;
    noisePillGroups.forEach((g) => {
      g.hovered = false;
    });
    updatePillProximity();
  });
  window.addEventListener('blur', () => {
    hideCursor();
    pointer.active = false;
    pointerClient.active = false;
    noisePillGroups.forEach((g) => {
      g.hovered = false;
      g.focused = false;
    });
    updatePillProximity();
    dragVelocity = 0;
    hasDragSettling = false;
    endGrab(null);
  });

  // Wheel / trackpad coupling
  window.addEventListener(
    'wheel',
    (e) => {
      if (isModalOpen) return;
      dragVelocity = 0;
      hasDragSettling = false;
      const vh = Math.max(window.innerHeight, 1);
      const impulse = clamp(e.deltaY / vh, -0.25, 0.25);
      scrollMomentumY = clamp(scrollMomentumY + impulse * 0.28, -0.10, 0.10);
      scrollPressEnergy = clamp(scrollPressEnergy + Math.min(Math.abs(e.deltaY) / 110, 0.85), 0, 1.0);
    },
    { passive: true }
  );

  // Native scroll fallback (touch scroll & scrollbar drag)
  window.addEventListener(
    'scroll',
    () => {
      const sy = window.scrollY;
      const delta = sy - lastScrollY;
      if (Math.abs(delta) > .1) lastScrollMotion = performance.now();
      lastScrollY = sy;
      hideCursor();
      updateHandVisibility();

      if (!isMouseDragging && !hasDragSettling && Math.abs(delta) > 0.5) {
        const vh = Math.max(window.innerHeight, 1);
        scrollMomentumY = clamp(scrollMomentumY + clamp(delta / vh, -0.15, 0.15) * 0.22, -0.10, 0.10);
        scrollPressEnergy = clamp(scrollPressEnergy + Math.min(Math.abs(delta) / 90, 0.65), 0, 1.0);
      }

      updatePillProximity();
      if (reducedMotionQuery.matches) applyStaticPose();
    },
    { passive: true }
  );

  window.addEventListener(
    'resize',
    () => {
      measureLayout();
      updateHandVisibility();
      updatePillProximity();
      if (reducedMotionQuery.matches) applyStaticPose();
    },
    { passive: true }
  );

  // Damped spring RAF loop
  let rafId = 0;
  let lastTime = 0;
  let startTime = 0;
  let lastGlassFrame = -Infinity;

  function updateHandVisibility() {
    if (hand?.dataset.handMode !== 'hero') return;
    const boundary = sectionBounds[1]?.top ?? window.innerHeight;
    const sy = window.scrollY;
    if (sy >= boundary - 1) dismissCue();
    hand.classList.toggle('is-ambient', sy >= boundary - window.innerHeight * .28);
    if (progressBar) progressBar.style.transform = `scaleX(${clamp(sy / Math.max(maxScroll, 1), 0, 1)})`;
    const active = sections[getScrollProgress().index]?.id || 'hero';
    if (hand.dataset.horizon !== active) hand.dataset.horizon = active;
  }

  function stopLoop() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  function frame(now) {
    if (document.hidden || reducedMotionQuery.matches) {
      rafId = 0;
      return;
    }

    if (!startTime) startTime = now;
    if (!lastTime) lastTime = now;
    const rawDt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;

    const elapsedSec = (now - startTime) / 1000;
    updateTargets(elapsedSec, rawDt);
    updateNoisePillOrbs(elapsedSec, false, rawDt);

    const steps = Math.max(1, Math.ceil(rawDt * 120));
    const subDt = rawDt / steps;
    for (let s = 0; s < steps; s++) {
      stepSpring(springs.x, subDt);
      stepSpring(springs.y, subDt);
      stepSpring(springs.z, subDt);
      stepSpring(springs.scale, subDt);
      stepSpring(springs.pointerActive, subDt);
      stepSpring(springs.roll, subDt);
      stepSpring(springs.pitch, subDt);
      stepSpring(springs.opacity, subDt);
      stepSpring(springs.themeMix, subDt);
      stepSpring(springs.cardTiltX, subDt);
      stepSpring(springs.cardTiltY, subDt);
      for (let i = 0; i < noisePillGroups.length; i++) {
        stepSpring(noisePillGroups[i].magX, subDt);
        stepSpring(noisePillGroups[i].magY, subDt);
      }
      if (cursorVisible) {
        stepSpring(cursorX, subDt);
        stepSpring(cursorY, subDt);
      }
    }

    writeUniforms();
    writePillMagnetic();
    if (cursorVisible) cursor.style.transform = `translate3d(${cursorX.value}px, ${cursorY.value}px, 0)`;
    if (hand?.dataset.handMode === 'hero' && (!hand.classList.contains('is-ambient') || now - lastScrollMotion < 1000) && now - lastGlassFrame >= 32) {
      gl?.renderFrame();
      lastGlassFrame = now;
    }
    rafId = requestAnimationFrame(frame);
  }

  function startLoop() {
    if (document.hidden) return;
    if (reducedMotionQuery.matches) {
      stopLoop();
      applyStaticPose();
      return;
    }
    if (!rafId) {
      lastTime = 0;
      rafId = requestAnimationFrame(frame);
    }
  }

  measureLayout();
  updateHandVisibility();
  if (window.ResizeObserver && sections.length) {
    const observer = new ResizeObserver(() => {
      measureLayout();
      updateHandVisibility();
    });
    sections.forEach((section) => observer.observe(section));
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      stopLoop();
      dragVelocity = 0;
      hasDragSettling = false;
      endGrab(null);
    } else {
      startLoop();
    }
  });
  reducedMotionQuery.addEventListener('change', startLoop);

  const exploreBtn = document.querySelector('.explore-tab');
  if (exploreBtn) {
    exploreBtn.addEventListener('click', (e) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const targetSel = exploreBtn.getAttribute('href');
      if (!targetSel || !targetSel.startsWith('#')) return;
      const nextSection = document.querySelector(targetSel);
      if (!nextSection) return;
      e.preventDefault();
      dragVelocity = 0;
      hasDragSettling = false;
      scrollPressEnergy = 0.90;
      scrollMomentumY = 0.06;
      if (location.hash !== targetSel) history.pushState(null, '', targetSel);
      nextSection.focus({ preventScroll: true });
      nextSection.scrollIntoView({ behavior: reducedMotionQuery.matches ? 'auto' : 'smooth' });
    });
  }

  // Apple crystal-glass Signup modal
  const signupModal = document.getElementById('signup-modal');
  const signupTiltEl = signupModal ? signupModal.querySelector('.signup-modal-tilt') : null;
  const signupCard = signupModal ? signupModal.querySelector('.signup-modal-card') : null;
  const signupTabBtn = document.querySelector('.signup-tab');
  const signupCloseBtn = signupModal?.querySelector('.signup-close');
  const signupFocus = signupModal && modalFocus(signupModal, closeSignupModal);
  let modalCloseTimer = 0;

  function updateModalCardGlint() {
    if (!signupCard) return;
    if (!isModalOpen || !pointerClient.active || pointerClient.isTouch) {
      signupCard.style.setProperty('--card-glint-alpha', '0');
      return;
    }
    const rect = signupCard.getBoundingClientRect();
    const localX = pointerClient.x - rect.left;
    const localY = pointerClient.y - rect.top;
    const dxEdge = Math.max(rect.left - pointerClient.x, 0, pointerClient.x - rect.right);
    const dyEdge = Math.max(rect.top - pointerClient.y, 0, pointerClient.y - rect.bottom);
    const edgeDist = Math.hypot(dxEdge, dyEdge);
    const alpha = edgeDist <= 180 ? clamp(1 - edgeDist / 180, 0, 1) : 0;

    signupCard.style.setProperty('--card-glint-x', `${localX.toFixed(1)}px`);
    signupCard.style.setProperty('--card-glint-y', `${localY.toFixed(1)}px`);
    signupCard.style.setProperty('--card-glint-alpha', alpha.toFixed(3));
  }

  function openSignupModal() {
    if (isModalOpen) return;
    clearTimeout(modalCloseTimer);
    dragVelocity = 0;
    hasDragSettling = false;
    endGrab(null);

    isModalOpen = true;
    rootEl.classList.add('is-modal-open');
    document.body.classList.add('is-modal-open');
    signupFocus.open(signupTabBtn, signupCloseBtn);
    void signupModal.offsetWidth;
    signupModal.classList.add('is-open');
    updateModalCardGlint();
    if (reducedMotionQuery.matches) applyStaticPose();
  }

  function closeSignupModal() {
    if (!isModalOpen) return;
    isModalOpen = false;
    rootEl.classList.remove('is-modal-open');
    document.body.classList.remove('is-modal-open');
    signupFocus.close();
    signupModal.classList.remove('is-open');
    updateModalCardGlint();
    if (reducedMotionQuery.matches) applyStaticPose();

    modalCloseTimer = window.setTimeout(() => {
      signupModal.hidden = true;
    }, reducedMotionQuery.matches ? 0 : 280);
  }

  if (signupModal) {
    signupTabBtn.addEventListener('click', openSignupModal);
    signupCloseBtn.addEventListener('click', closeSignupModal);
    signupModal.addEventListener('click', (event) => {
      if (event.target === signupModal) closeSignupModal();
    });
  }

  updateSectionCounter(getScrollProgress().index);
  startLoop();
})();
