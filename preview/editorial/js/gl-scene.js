import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';

(function initTovenzaGL() {
  const PLATE_ASPECT = 2720 / 1530;
  const fallbackEl = document.getElementById('bg-fallback');
  const root = document.documentElement;
  let contextLost = false;

  let canvas = document.getElementById('glass-canvas');
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.id = 'glass-canvas';
    document.body.prepend(canvas);
  }
  Object.assign(canvas.style, {
    position: 'fixed',
    inset: '0',
    width: '100vw',
    height: '100vh',
    zIndex: '1',
    pointerEvents: 'none',
    display: 'block'
  });
  if (fallbackEl) {
    fallbackEl.style.zIndex = '0';
  }

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance'
    });
  } catch (err) {
    console.warn('[TOVENZA GL] WebGL initialization failed, keeping #bg-fallback:', err);
    return;
  }

  const getDpr = () => Math.min(window.devicePixelRatio || 1, 2);
  const getMaxBlurCss = () => (window.innerWidth <= 768 ? 36.0 : 60.0);

  let dpr = getDpr();
  let width = window.innerWidth;
  let height = window.innerHeight;

  renderer.setPixelRatio(dpr);
  renderer.setSize(width, height, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.autoClear = false;

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quadGeo = new THREE.PlaneGeometry(2, 2);
  const quadMesh = new THREE.Mesh(quadGeo);
  scene.add(quadMesh);

  function computePlateSize(w, h) {
    let plateH = h;
    let plateW = plateH * PLATE_ASPECT;
    if (plateW > w * 0.92) {
      plateW = w * 0.92;
      plateH = plateW / PLATE_ASPECT;
    }
    return new THREE.Vector2(plateW, plateH);
  }

  const uniforms = {
    uMaskTex: { value: null },
    uDepthTex: { value: null },
    uHandOffset: { value: new THREE.Vector3(0.0, 0.0, -0.18) },
    uHandRoll: { value: 0.0 },
    uHandPitch: { value: 0.0 },
    uHandTilt: { value: new THREE.Vector2(0.0, 0.0) },
    uHandScale: { value: 1.0 },
    uHandOpacity: { value: 1.0 },
    uPointer: { value: new THREE.Vector2(0.5, 0.5) },
    uPointerActive: { value: 0.0 },
    uPressFocus: { value: 0.0 },
    uTrail: { value: Array.from({ length: 14 }, () => new THREE.Vector4(0.5, 0.5, 0.0, 0.0)) },
    uRippleOrigin: { value: new THREE.Vector2(0.5, 0.5) },
    uRippleProgress: { value: 0.0 },
    uRippleStrength: { value: 0.0 },
    uMaxBlurPx: { value: getMaxBlurCss() },
    uThemeMix: { value: 1.0 },
    uResolution: { value: new THREE.Vector2(width, height) },
    uPlateSize: { value: computePlateSize(width, height) },
    uDpr: { value: dpr }
  };

  const baseVertexShader = /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position, 1.0);
    }
  `;

  // Pass 1A: Full-res coverage, premultiplied depth, local high-frequency depth relief, and Sobel shading
  const pass1Material = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      uMaskTex: uniforms.uMaskTex,
      uDepthTex: uniforms.uDepthTex,
      uHandOffset: uniforms.uHandOffset,
      uHandRoll: uniforms.uHandRoll,
      uHandPitch: uniforms.uHandPitch,
      uHandScale: uniforms.uHandScale,
      uHandOpacity: uniforms.uHandOpacity,
      uResolution: uniforms.uResolution,
      uPlateSize: uniforms.uPlateSize
    },
    vertexShader: baseVertexShader,
    fragmentShader: /* glsl */ `
      precision highp float;

      uniform sampler2D uMaskTex;
      uniform sampler2D uDepthTex;
      uniform vec3 uHandOffset;
      uniform float uHandRoll;
      uniform float uHandPitch;
      uniform float uHandScale;
      uniform float uHandOpacity;
      uniform vec2 uResolution;
      uniform vec2 uPlateSize;

      varying vec2 vUv;

      float sampleDepth(vec2 uv) {
        return texture2D(uDepthTex, clamp(uv, 0.0, 1.0)).r;
      }

      void main() {
        vec2 px = (vUv - 0.5) * uResolution;
        px -= uHandOffset.xy * uPlateSize.y;

        float cR = cos(uHandRoll);
        float sR = sin(uHandRoll);
        float cosP = max(cos(uHandPitch), 0.35);

        px = vec2(cR * px.x + sR * px.y, -sR * px.x + cR * px.y);
        px.y /= cosP;
        px /= max(uHandScale, 0.5);

        vec2 plateUv = px / uPlateSize + 0.5;

        float inBounds =
          step(0.0, plateUv.x) * step(plateUv.x, 1.0) *
          step(0.0, plateUv.y) * step(plateUv.y, 1.0);

        vec2 clampedUv = clamp(plateUv, 0.0, 1.0);
        float maskAlpha = texture2D(uMaskTex, clampedUv).a;
        float depthSample = sampleDepth(clampedUv);

        // Tighter Sobel gradients for crisp studio form normals and clean rim lighting
        vec2 texel = vec2(3.0 / 2720.0, 3.0 / 1530.0);
        float tl = sampleDepth(clampedUv + vec2(-texel.x,  texel.y));
        float tc = sampleDepth(clampedUv + vec2( 0.0,      texel.y));
        float tr = sampleDepth(clampedUv + vec2( texel.x,  texel.y));
        float ml = sampleDepth(clampedUv + vec2(-texel.x,  0.0));
        float mr = sampleDepth(clampedUv + vec2( texel.x,  0.0));
        float bl = sampleDepth(clampedUv + vec2(-texel.x, -texel.y));
        float bc = sampleDepth(clampedUv + vec2( 0.0,     -texel.y));
        float br = sampleDepth(clampedUv + vec2( texel.x, -texel.y));

        float gxPlate = ((tr + 2.0 * mr + br) - (tl + 2.0 * ml + bl)) * 2.8;
        float gyPlate = ((tl + 2.0 * tc + tr) - (bl + 2.0 * bc + br)) * 2.8;

        float gxScreen = cR * gxPlate - sR * (gyPlate / cosP);
        float gyScreen = sR * gxPlate + cR * (gyPlate / cosP);
        vec3 N = normalize(vec3(-gxScreen, -gyScreen, 1.0));

        // Clean studio rim lighting: grazing Fresnel + dual-side key rim + contour band
        float fresnel = pow(1.0 - clamp(N.z, 0.0, 1.0), 1.85);
        vec3 rimDir1 = normalize(vec3(0.55, 0.72, 0.42));
        vec3 rimDir2 = normalize(vec3(-0.62, 0.48, 0.35));
        float rimDirMask = max(clamp(dot(N, rimDir1), 0.0, 1.0), clamp(dot(N, rimDir2), 0.0, 1.0) * 0.75);
        float edgeBand = smoothstep(0.18, 0.58, maskAlpha) * (1.0 - smoothstep(0.62, 0.98, maskAlpha));

        // Dual-scale local high-pass depth relief (knuckle folds, finger pads, palm creases)
        vec2 rFine = vec2(5.0 / 2720.0, 5.0 / 1530.0);
        vec2 rMid = vec2(12.0 / 2720.0, 12.0 / 1530.0);
        float meanFine = 0.25 * (
          sampleDepth(clampedUv + vec2(rFine.x, 0.0)) +
          sampleDepth(clampedUv - vec2(rFine.x, 0.0)) +
          sampleDepth(clampedUv + vec2(0.0, rFine.y)) +
          sampleDepth(clampedUv - vec2(0.0, rFine.y))
        );
        float meanMid = 0.25 * (
          sampleDepth(clampedUv + vec2(rMid.x, 0.0)) +
          sampleDepth(clampedUv - vec2(rMid.x, 0.0)) +
          sampleDepth(clampedUv + vec2(0.0, rMid.y)) +
          sampleDepth(clampedUv - vec2(0.0, rMid.y))
        );
        float localRelief = (depthSample - meanFine) * 0.55 + (depthSample - meanMid) * 0.45;
        float reliefEncoded = clamp(0.5 + localRelief * 7.5, 0.0, 1.0);

        // Remap hand-depth.png using measured range (all min=0, max=247 -> 0.9686; wrist ~0.12, palm ~0.41, pads ~0.88-0.969)
        float normDepth = clamp((depthSample - 0.04) / 0.9286, 0.0, 1.0);
        // Weight relief inward from anti-aliased edge so perimeter never gets a dark outline
        float interiorMask = smoothstep(0.45, 0.95, maskAlpha);
        float safeRelief = mix(0.5, reliefEncoded, interiorMask);
        float anatomicalRim = fresnel * (0.45 + 0.55 * rimDirMask) * smoothstep(0.32, 0.92, maskAlpha);
        float safeRim = clamp(anatomicalRim * 0.88 + edgeBand * 0.62, 0.0, 1.0);

        float c = maskAlpha * uHandOpacity * inBounds;
        float d = clamp((1.0 - normDepth) * 2.2 - uHandOffset.z, 0.0, 2.2);

        gl_FragColor = vec4(c, c * d, c * safeRelief, c * safeRim);
      }
    `
  });

  // Pass 1B: Premultiplied photographic skin RGB from uMaskTex.rgb into HalfFloat FBO
  const pass1ColorMaterial = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      uMaskTex: uniforms.uMaskTex,
      uHandOffset: uniforms.uHandOffset,
      uHandRoll: uniforms.uHandRoll,
      uHandPitch: uniforms.uHandPitch,
      uHandScale: uniforms.uHandScale,
      uHandOpacity: uniforms.uHandOpacity,
      uResolution: uniforms.uResolution,
      uPlateSize: uniforms.uPlateSize
    },
    vertexShader: baseVertexShader,
    fragmentShader: /* glsl */ `
      precision highp float;

      uniform sampler2D uMaskTex;
      uniform vec3 uHandOffset;
      uniform float uHandRoll;
      uniform float uHandPitch;
      uniform float uHandScale;
      uniform float uHandOpacity;
      uniform vec2 uResolution;
      uniform vec2 uPlateSize;

      varying vec2 vUv;

      void main() {
        vec2 px = (vUv - 0.5) * uResolution;
        px -= uHandOffset.xy * uPlateSize.y;

        float cR = cos(uHandRoll);
        float sR = sin(uHandRoll);
        px = vec2(cR * px.x + sR * px.y, -sR * px.x + cR * px.y);
        px.y /= max(cos(uHandPitch), 0.35);
        px /= max(uHandScale, 0.5);

        vec2 plateUv = px / uPlateSize + 0.5;

        float inBounds =
          step(0.0, plateUv.x) * step(plateUv.x, 1.0) *
          step(0.0, plateUv.y) * step(plateUv.y, 1.0);

        vec4 maskSample = texture2D(uMaskTex, clamp(plateUv, 0.0, 1.0));
        float c = maskSample.a * uHandOpacity * inBounds;

        gl_FragColor = vec4(maskSample.rgb * c, c);
      }
    `
  });

  // Pass 2: Dual-Kawase Downsample
  const kawaseDownMaterial = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      uTex: { value: null },
      uHalfPixel: { value: new THREE.Vector2() },
      uOffset: { value: 1.0 }
    },
    vertexShader: baseVertexShader,
    fragmentShader: /* glsl */ `
      precision highp float;

      uniform sampler2D uTex;
      uniform vec2 uHalfPixel;
      uniform float uOffset;

      varying vec2 vUv;

      void main() {
        vec2 off = uHalfPixel * uOffset;
        vec4 sum = texture2D(uTex, vUv) * 4.0;
        sum += texture2D(uTex, vUv - off);
        sum += texture2D(uTex, vUv + off);
        sum += texture2D(uTex, vUv + vec2(off.x, -off.y));
        sum += texture2D(uTex, vUv - vec2(off.x, -off.y));
        gl_FragColor = sum / 8.0;
      }
    `
  });

  // Pass 3: Dual-Kawase Upsample
  const kawaseUpMaterial = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      uTex: { value: null },
      uHalfPixel: { value: new THREE.Vector2() },
      uOffset: { value: 1.0 }
    },
    vertexShader: baseVertexShader,
    fragmentShader: /* glsl */ `
      precision highp float;

      uniform sampler2D uTex;
      uniform vec2 uHalfPixel;
      uniform float uOffset;

      varying vec2 vUv;

      void main() {
        vec2 off = uHalfPixel * uOffset;
        vec4 sum = vec4(0.0);
        sum += texture2D(uTex, vUv + vec2(-off.x * 2.0, 0.0));
        sum += texture2D(uTex, vUv + vec2(-off.x, off.y)) * 2.0;
        sum += texture2D(uTex, vUv + vec2(0.0, off.y * 2.0));
        sum += texture2D(uTex, vUv + vec2(off.x, off.y)) * 2.0;
        sum += texture2D(uTex, vUv + vec2(off.x * 2.0, 0.0));
        sum += texture2D(uTex, vUv + vec2(off.x, -off.y)) * 2.0;
        sum += texture2D(uTex, vUv + vec2(0.0, -off.y * 2.0));
        sum += texture2D(uTex, vUv + vec2(-off.x, -off.y)) * 2.0;
        gl_FragColor = sum / 12.0;
      }
    `
  });

  function createHalfFloatRT(w, h) {
    return new THREE.WebGLRenderTarget(Math.max(1, Math.floor(w)), Math.max(1, Math.floor(h)), {
      type: THREE.HalfFloatType,
      format: THREE.RGBAFormat,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      wrapS: THREE.ClampToEdgeWrapping,
      wrapT: THREE.ClampToEdgeWrapping,
      depthBuffer: false,
      stencilBuffer: false,
      generateMipmaps: false
    });
  }

  const STOP_DIVISORS = [2, 4, 8, 16, 32];
  let pass1RT = createHalfFloatRT(width * dpr, height * dpr);
  let downRTs = STOP_DIVISORS.map((div) => createHalfFloatRT((width * dpr) / div, (height * dpr) / div));
  let stopRTs = STOP_DIVISORS.map((div) => createHalfFloatRT((width * dpr) / div, (height * dpr) / div));

  let colorPass1RT = createHalfFloatRT(width * dpr, height * dpr);
  let colorDownRTs = STOP_DIVISORS.map((div) => createHalfFloatRT((width * dpr) / div, (height * dpr) / div));
  let colorStopRTs = STOP_DIVISORS.map((div) => createHalfFloatRT((width * dpr) / div, (height * dpr) / div));

  // Pass 4: Direct real hand-mask.png RGB behind #FAFAFA frosted glass (sharpened diffusion + rim lighting + ACESFilmic)
  const pass4Material = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    toneMapped: true,
    uniforms: {
      uPass1Tex: { value: pass1RT.texture },
      uColorPass1Tex: { value: colorPass1RT.texture },
      uBlurStop0: { value: stopRTs[0].texture },
      uBlurStop1: { value: stopRTs[1].texture },
      uBlurStop2: { value: stopRTs[2].texture },
      uBlurStop3: { value: stopRTs[3].texture },
      uBlurStop4: { value: stopRTs[4].texture },
      uColorStop0: { value: colorStopRTs[0].texture },
      uColorStop1: { value: colorStopRTs[1].texture },
      uColorStop2: { value: colorStopRTs[2].texture },
      uColorStop3: { value: colorStopRTs[3].texture },
      uColorStop4: { value: colorStopRTs[4].texture },
      uHandOffset: uniforms.uHandOffset,
      uPointer: uniforms.uPointer,
      uPointerActive: uniforms.uPointerActive,
      uPressFocus: uniforms.uPressFocus,
      uTrail: uniforms.uTrail,
      uRippleOrigin: uniforms.uRippleOrigin,
      uRippleProgress: uniforms.uRippleProgress,
      uRippleStrength: uniforms.uRippleStrength,
      uMaxBlurPx: uniforms.uMaxBlurPx,
      uThemeMix: uniforms.uThemeMix,
      uResolution: uniforms.uResolution,
      uDpr: uniforms.uDpr
    },
    vertexShader: baseVertexShader,
    fragmentShader: /* glsl */ `
      precision highp float;

      uniform sampler2D uPass1Tex;
      uniform sampler2D uColorPass1Tex;
      uniform sampler2D uBlurStop0;
      uniform sampler2D uBlurStop1;
      uniform sampler2D uBlurStop2;
      uniform sampler2D uBlurStop3;
      uniform sampler2D uBlurStop4;
      uniform sampler2D uColorStop0;
      uniform sampler2D uColorStop1;
      uniform sampler2D uColorStop2;
      uniform sampler2D uColorStop3;
      uniform sampler2D uColorStop4;
      uniform vec3 uHandOffset;
      uniform vec2 uPointer;
      uniform float uPointerActive;
      uniform float uPressFocus;
      uniform vec4 uTrail[14];
      uniform vec2 uRippleOrigin;
      uniform float uRippleProgress;
      uniform float uRippleStrength;
      uniform float uMaxBlurPx;
      uniform float uThemeMix;
      uniform vec2 uResolution;
      uniform float uDpr;

      varying vec2 vUv;

      vec4 samplePyramidWithBase(
        vec2 uv,
        vec4 rawFull,
        sampler2D t0,
        sampler2D t1,
        sampler2D t2,
        sampler2D t3,
        sampler2D t4,
        float radius,
        float scale
      ) {
        float s0 = 3.0 * scale;
        float s1 = 10.0 * scale;
        float s2 = 25.0 * scale;
        float s3 = 42.0 * scale;
        float s4 = 60.0 * scale;

        vec4 b0 = texture2D(t0, uv);
        vec4 b1 = texture2D(t1, uv);
        vec4 b2 = texture2D(t2, uv);
        vec4 b3 = texture2D(t3, uv);
        vec4 b4 = texture2D(t4, uv);

        if (radius <= s0) {
          return mix(rawFull, b0, clamp(radius / max(s0, 1e-4), 0.0, 1.0));
        } else if (radius <= s1) {
          return mix(b0, b1, clamp((radius - s0) / max(s1 - s0, 1e-4), 0.0, 1.0));
        } else if (radius <= s2) {
          return mix(b1, b2, clamp((radius - s1) / max(s2 - s1, 1e-4), 0.0, 1.0));
        } else if (radius <= s3) {
          return mix(b2, b3, clamp((radius - s2) / max(s3 - s2, 1e-4), 0.0, 1.0));
        } else {
          return mix(b3, b4, clamp((radius - s3) / max(s4 - s3, 1e-4), 0.0, 1.0));
        }
      }

      float ignNoise(vec2 fragCoord) {
        return fract(52.9829189 * fract(dot(fragCoord, vec2(0.06711056, 0.00583715))));
      }

      vec3 acesFilmicToneMap(vec3 color) {
        color /= 0.6;
        vec3 a = color * (color + 0.0245786) - 0.000090537;
        vec3 b = color * (0.983729 * color + 0.4329510) + 0.238081;
        return clamp(a / b, 0.0, 1.0);
      }

      void main() {
        float scale = uMaxBlurPx / 60.0;
        float themeMix = clamp(uThemeMix, 0.0, 1.0);
        float pressFocus = clamp(uPressFocus, 0.0, 1.0);
        float pressSharp = smoothstep(0.0, 0.92, pressFocus);
        vec2 aspect = vec2(uResolution.x / max(uResolution.y, 1.0), 1.0);

        // Click-hold tempered-glass refraction ripple (pure colorless UV light-bending distortion)
        vec2 sampleUv = vUv;
        if (uRippleStrength > 0.001) {
          vec2 rippleVec = (vUv - uRippleOrigin) * aspect;
          float rippleDist = length(rippleVec);
          float ringRadius = uRippleProgress * 1.15;
          float ringDelta = rippleDist - ringRadius;
          float rippleEnv = exp(-pow(ringDelta / 0.052, 2.0)) * sin(ringDelta * 56.0);
          vec2 rippleDir = rippleVec / max(rippleDist, 1e-4);
          sampleUv = clamp(vUv + rippleDir * rippleEnv * uRippleStrength * 0.0055, 0.0, 1.0);
        }

        // Visible ~165px "warm-touch" frost-clearing lens around cursor & 2.4s trail
        float wipeFactor = 0.0;
        if (uPointerActive > 0.001) {
          float liveDistPx = length((vUv - uPointer) * uResolution);
          float liveLens = clamp(uPointerActive, 0.0, 1.0) * pow(smoothstep(165.0, 12.0, liveDistPx), 1.35);
          wipeFactor = max(wipeFactor, liveLens);
        }
        for (int i = 0; i < 14; i++) {
          float trailStrength = uTrail[i].z;
          if (trailStrength > 0.001) {
            float trailDistPx = length((vUv - uTrail[i].xy) * uResolution);
            float localWipe = trailStrength * pow(smoothstep(135.0, 10.0, trailDistPx), 1.35);
            wipeFactor = max(wipeFactor, localWipe);
          }
        }
        wipeFactor = clamp(wipeFactor, 0.0, 1.0);
        float frostSoften = mix(1.0 - 0.82 * wipeFactor, 0.0, pow(pressSharp, 0.72));

        vec4 rawPass1 = texture2D(uPass1Tex, sampleUv);
        vec4 rawColor = texture2D(uColorPass1Tex, sampleUv);

        // Estimate local air-gap depth (0 at pressed contact, ~0.27-1.5 at rest)
        vec4 guide = mix(texture2D(uBlurStop0, sampleUv), texture2D(uBlurStop1, sampleUv), 0.5);
        float guideD = guide.g / max(guide.r, 1e-4);

        // Sharpened frosted-glass diffusion curve: tight contact definition -> steep atmospheric ramp -> 0px on press
        float maxSoftBlur = 22.0 * scale;
        float initNormD = clamp(guideD / 1.65, 0.0, 1.0);
        float initRadius = maxSoftBlur * pow(initNormD, 1.65) * frostSoften;
        vec4 initBlurred = samplePyramidWithBase(
          sampleUv, rawPass1, uBlurStop0, uBlurStop1, uBlurStop2, uBlurStop3, uBlurStop4, initRadius, scale
        );
        float estD = initBlurred.g / max(initBlurred.r, 1e-4);
        float normD = clamp(estD / 1.65, 0.0, 1.0);
        float radius = maxSoftBlur * pow(normD, 1.65) * frostSoften;

        // Sample real hand-mask.png premultiplied linear RGB + alpha across pyramid (0px when pressed)
        vec4 skinSample = samplePyramidWithBase(
          sampleUv, rawColor, uColorStop0, uColorStop1, uColorStop2, uColorStop3, uColorStop4, radius, scale
        );
        vec4 metaSample = mix(initBlurred, rawPass1, pressSharp);
        float sampleCov = max(metaSample.r, 1e-4);
        float relief = (metaSample.b / sampleCov) - 0.5;
        float rimSignal = clamp(metaSample.a / sampleCov, 0.0, 1.0);

        // Clean, high-contrast crisp off-white (#FAFAFA -> 0.955973 linear) backdrop
        vec2 poolCoord = (sampleUv - 0.5) * aspect;
        vec2 backlightShift = (uPointer - 0.5) * vec2(0.32, 0.24);
        float radial = smoothstep(0.0, 0.92, length(poolCoord - backlightShift));
        vec3 darkPool = mix(vec3(0.194, 0.190, 0.172), vec3(0.007, 0.007, 0.0065), radial);
        vec3 lightPool = vec3(0.955973, 0.955973, 0.955973);
        vec3 pool = mix(darkPool, lightPool, themeMix);

        // Subtle peripheral glass tension vignette on click-hold (~4% edge density)
        float edgeVig = smoothstep(0.42, 1.02, length(poolCoord));
        float compressVignette = pressSharp * edgeVig * 0.04;
        pool *= (1.0 - compressVignette);

        // Steep depth-clarity curve: atmospheric frosted veil at rest -> razor-sharp 100% contact on press
        float baseFrostVis = mix(0.62, 0.97, exp(-estD / 0.62));
        float frostVis = mix(baseFrostVis, 1.0, max(0.82 * wipeFactor, pressSharp));
        float coverage = clamp(skinSample.a * frostVis, 0.0, 1.0);

        // Razor-sharp luxury editorial contrast + knuckle/palm micro-relief + clean studio rim lighting
        vec3 skinRgb = skinSample.rgb / max(skinSample.a, 1e-4);
        vec3 contrastedSkin = pow(clamp(skinRgb, 0.0, 1.0), vec3(1.42)) * 0.78;
        float reliefBoost = clamp(1.0 + relief * mix(0.25, 1.45, pressSharp), 0.72, 1.32);
        contrastedSkin *= reliefBoost;
        skinRgb = mix(skinRgb, contrastedSkin, pressSharp);

        // Clean neutral-white rim lighting along 3D finger/palm contours (intensifies cleanly on press)
        float rimStrength = mix(0.16, 0.68, pressSharp);
        skinRgb += vec3(1.04, 1.03, 1.01) * rimSignal * rimStrength;
        skinRgb = acesFilmicToneMap(max(skinRgb, 0.0));

        vec3 color = mix(pool, skinRgb, coverage);

        // Subtle diagonal softbox specular across the glass hand surface
        vec2 sweepShift = (uPointer - 0.5) * 0.34;
        float diagBand = (vUv.x - 0.5 - sweepShift.x) * 0.76 + (vUv.y - 0.5 - sweepShift.y) * 0.65;
        float softbox = exp(-pow(diagBand / 0.16, 2.0));
        float sheenEdge = exp(-pow((diagBand - 0.20) / 0.045, 2.0)) * 0.38;
        color += vec3((softbox + sheenEdge) * mix(0.035, 0.045, themeMix)) * coverage * (1.0 - pressSharp * 0.45);

        // Fine 1.5px frosted glass grain over the glass hand plane (keeps #FAFAFA backdrop ultra-clean)
        vec2 grainShift = uHandOffset.xy * vec2(16.0, -16.0);
        vec2 grainCell = floor(gl_FragCoord.xy / (1.5 * max(uDpr, 1.0)) + grainShift);
        float grainMask = (1.0 - 0.80 * wipeFactor) * (1.0 - pressSharp * 0.65) * clamp(coverage * 1.15 + compressVignette * 2.0, 0.0, 1.0);
        color += (ignNoise(grainCell) - 0.5) * mix(0.022, 0.015, themeMix) * grainMask;

        gl_FragColor = vec4(max(color, 0.0), 1.0);
        #include <colorspace_fragment>
        float dither = (ignNoise(gl_FragCoord.xy) - 0.5) / 255.0;
        gl_FragColor.rgb = clamp(gl_FragColor.rgb + dither, 0.0, 1.0);
      }
    `
  });

  function renderQuad(material, target) {
    quadMesh.material = material;
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
  }

  function runKawase(material, srcRT, dstRT, offset) {
    material.uniforms.uTex.value = srcRT.texture;
    material.uniforms.uHalfPixel.value.set(1.0 / srcRT.width, 1.0 / srcRT.height);
    material.uniforms.uOffset.value = offset;
    renderQuad(material, dstRT);
  }

  function runPyramidChain(srcPass1RT, dRTs, sRTs, scale) {
    runKawase(kawaseDownMaterial, srcPass1RT, dRTs[0], 1.0 * scale);
    for (let i = 1; i < STOP_DIVISORS.length; i++) {
      runKawase(kawaseDownMaterial, dRTs[i - 1], dRTs[i], 1.0 * scale);
    }

    runKawase(kawaseUpMaterial, srcPass1RT, sRTs[0], 0.85 * scale);
    runKawase(kawaseUpMaterial, dRTs[0], sRTs[1], 1.25 * scale);
    runKawase(kawaseUpMaterial, dRTs[1], sRTs[2], 1.55 * scale);
    runKawase(kawaseUpMaterial, dRTs[2], sRTs[3], 1.65 * scale);
    runKawase(kawaseUpMaterial, dRTs[4], sRTs[4], 1.15 * scale);
  }

  let texturesReady = false;
  let rafId = 0;
  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

  function renderFrame() {
    if (!texturesReady || contextLost) return;

    const scale = uniforms.uMaxBlurPx.value / 60.0;

    // Pass 1A & 1B: Full-res depth/coverage/relief + premultiplied photographic skin RGB
    renderQuad(pass1Material, pass1RT);
    renderQuad(pass1ColorMaterial, colorPass1RT);

    // Passes 2 & 3: 5-stop Dual-Kawase pyramids
    runPyramidChain(pass1RT, downRTs, stopRTs, scale);
    runPyramidChain(colorPass1RT, colorDownRTs, colorStopRTs, scale);

    // Pass 4: Full-res contact coupling & frosted glass composite to screen
    renderQuad(pass4Material, null);
    if (!root.classList.contains('has-gl-hand')) root.classList.add('has-gl-hand');
  }

  function stopLoop() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  function tick() {
    rafId = requestAnimationFrame(tick);
    renderFrame();
  }

  function startLoop() {
    if (!texturesReady || contextLost || document.hidden) return;
    if (reducedMotionQuery.matches) {
      stopLoop();
      renderFrame();
      return;
    }
    if (!rafId) {
      tick();
    }
  }

  function resize() {
    dpr = getDpr();
    width = window.innerWidth;
    height = window.innerHeight;

    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height, false);

    uniforms.uDpr.value = dpr;
    uniforms.uMaxBlurPx.value = getMaxBlurCss();
    uniforms.uResolution.value.set(width, height);
    uniforms.uPlateSize.value.copy(computePlateSize(width, height));

    const physW = Math.max(1, Math.floor(width * dpr));
    const physH = Math.max(1, Math.floor(height * dpr));
    pass1RT.setSize(physW, physH);
    colorPass1RT.setSize(physW, physH);

    for (let i = 0; i < STOP_DIVISORS.length; i++) {
      const div = STOP_DIVISORS[i];
      const sw = Math.max(1, Math.floor(physW / div));
      const sh = Math.max(1, Math.floor(physH / div));
      downRTs[i].setSize(sw, sh);
      stopRTs[i].setSize(sw, sh);
      colorDownRTs[i].setSize(sw, sh);
      colorStopRTs[i].setSize(sw, sh);
    }

    if (texturesReady) {
      renderFrame();
    }
  }

  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      stopLoop();
    } else {
      startLoop();
    }
  });
  reducedMotionQuery.addEventListener('change', startLoop);

  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    stopLoop();
    contextLost = true;
    root.classList.remove('has-gl-hand');
  });
  canvas.addEventListener('webglcontextrestored', () => {
    contextLost = false;
    startLoop();
  });

  window.tovenzaGL = { uniforms, resize, renderFrame };
  window.dispatchEvent(new Event('tovenza:gl-ready'));

  const loader = new THREE.TextureLoader();
  function loadPlate(url, colorSpace = THREE.NoColorSpace) {
    return loader.loadAsync(url).then((tex) => {
      tex.colorSpace = colorSpace;
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.generateMipmaps = false;
      return tex;
    });
  }

  Promise.all([
    loadPlate(new URL('../assets/hand-mask.png', import.meta.url).href, THREE.SRGBColorSpace),
    loadPlate(new URL('../assets/hand-depth.png', import.meta.url).href, THREE.NoColorSpace)
  ])
    .then(([maskTex, depthTex]) => {
      uniforms.uMaskTex.value = maskTex;
      uniforms.uDepthTex.value = depthTex;
      texturesReady = true;
      startLoop();
    })
    .catch((err) => {
      console.warn('[TOVENZA GL] Plate textures failed to load, keeping #bg-fallback:', err);
    });
})();
