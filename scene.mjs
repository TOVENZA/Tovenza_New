const vertex = `
  attribute vec2 aPosition;
  void main() { gl_Position = vec4(aPosition, 0.0, 1.0); }
`;

const fragment = `
  precision mediump float;
  uniform sampler2D uPoster;
  uniform vec2 uResolution;
  uniform vec2 uImage;
  uniform vec2 uCursor;
  uniform float uTime;

  float noise(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 53.9))) * 4375.5453);
  }

  void main() {
    vec2 point = gl_FragCoord.xy / uResolution;
    vec2 cover = uResolution / uImage;
    cover /= max(cover.x, cover.y);
    vec2 uv = (point - .5) * cover + .5;
    uv = (uv - .5) * .994 + .5 + uCursor * .004;
    float water = (1. - smoothstep(.035, .34, uv.y)) * smoothstep(.02, .12, uv.x);
    float ripple = sin(53. * uv.y + sin(20. * uv.x - .33 * uTime) * 1.3 - .86 * uTime);
    vec2 refraction = water * vec2(ripple * .0034, sin(39. * uv.x + 47. * uv.y + .46 * uTime) * .002);
    vec3 base = texture2D(uPoster, uv + refraction).rgb;

    float lum = dot(base, vec3(.299, .587, .114));
    float sparkle = pow(max(0., ripple), 6.) * water * smoothstep(.11, .65, lum);
    vec2 shaft = vec2(uv.x + .52 * (.9 - uv.y), uv.y);
    float beam = pow(max(0., 1. - abs(shaft.x - .77) * 6.), 2.) * smoothstep(.28, .93, uv.y);
    float breath = .016 + .014 * sin(.37 * uTime + 19. * shaft.x);
    vec2 motes = uv * vec2(72., 59.) + vec2(.09 * uTime, -.12 * uTime);
    vec2 cell = floor(motes);
    vec2 motePos = vec2(noise(cell), noise(cell + 17.1)) * .66 + .17;
    float dust = (1. - smoothstep(.026, .055, length(fract(motes) - motePos))) *
      step(.89, noise(cell + 31.5)) * beam * .18;
    vec3 light = vec3(1., .68, .39) * (sparkle * .043 + beam * breath + dust);
    gl_FragColor = vec4(min(base + light, 1.), 1.);
  }
`;

function compile(gl, kind, source) {
  const shader = gl.createShader(kind);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
  gl.deleteShader(shader);
  return null;
}

export function mountAperture(canvas, poster, fallback) {
  if (!('ResizeObserver' in window)) return null;
  if (navigator.deviceMemory && navigator.deviceMemory <= 2) return null;
  const gl = canvas.getContext('webgl', {
    alpha: false, antialias: false, depth: false, stencil: false,
    preserveDrawingBuffer: false, powerPreference: 'low-power', failIfMajorPerformanceCaveat: true
  });
  if (!gl) return null;
  const vs = compile(gl, gl.VERTEX_SHADER, vertex);
  const fs = compile(gl, gl.FRAGMENT_SHADER, fragment);
  if (!vs || !fs) {
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
    return null;
  }
  const program = gl.createProgram();
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  const buffer = gl.createBuffer();
  const texture = gl.createTexture();
  if (!buffer || !texture) {
    gl.deleteBuffer(buffer);
    gl.deleteTexture(texture);
    gl.deleteProgram(program);
    return null;
  }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'aPosition');
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  gl.enableVertexAttribArray(position);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, poster);
  gl.uniform1i(gl.getUniformLocation(program, 'uPoster'), 0);
  gl.uniform2f(gl.getUniformLocation(program, 'uImage'), poster.naturalWidth, poster.naturalHeight);
  const resolution = gl.getUniformLocation(program, 'uResolution');
  const cursor = gl.getUniformLocation(program, 'uCursor');
  const time = gl.getUniformLocation(program, 'uTime');

  let animated = false;
  let disposed = false;
  let frame = 0;
  let elapsed = 0;
  let previous = 0;
  let rendered = 0;
  let x = 0;
  let y = 0;
  let targetX = 0;
  let targetY = 0;

  const fps = matchMedia('(max-width: 680px)').matches ? 24 : 30;
  function resize() {
    if (disposed) return;
    const { width, height } = canvas.getBoundingClientRect();
    const maxPixels = width < 680 ? 570_000 : 1_700_000;
    const scale = Math.min(window.devicePixelRatio || 1, 1.6, Math.sqrt(maxPixels / Math.max(1, width * height)));
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(resolution, canvas.width, canvas.height);
    paint();
  }
  function paint() {
    gl.uniform2f(cursor, x, y);
    gl.uniform1f(time, elapsed);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function loop(now) {
    frame = 0;
    if (!animated || disposed || document.hidden) return;
    if (!rendered || now - rendered >= 1000 / fps - 2) {
      elapsed = (elapsed + (previous ? Math.min(now - previous, 80) / 1000 : 0)) % 4096;
      x += (targetX - x) * .08;
      y += (targetY - y) * .08;
      paint();
      previous = now;
      rendered = now;
    }
    frame = requestAnimationFrame(loop);
  }
  function schedule() {
    if (frame) cancelAnimationFrame(frame);
    previous = 0;
    rendered = 0;
    frame = animated && !document.hidden && !disposed ? requestAnimationFrame(loop) : 0;
  }
  function pointer(event) {
    if (event.pointerType !== 'mouse') return;
    targetX = event.clientX / window.innerWidth - .5;
    targetY = .5 - event.clientY / window.innerHeight;
  }
  function onLost(event) {
    event.preventDefault();
    dispose();
    fallback();
  }
  const sizes = new ResizeObserver(resize);
  function dispose() {
    disposed = true;
    schedule();
    sizes.disconnect();
    document.removeEventListener('visibilitychange', schedule);
    window.removeEventListener('pointermove', pointer);
    canvas.classList.remove('is-live');
    canvas.removeEventListener('webglcontextlost', onLost);
    gl.deleteTexture(texture);
    gl.deleteBuffer(buffer);
    gl.deleteProgram(program);
  }
  resize();
  sizes.observe(canvas);
  canvas.addEventListener('webglcontextlost', onLost);
  document.addEventListener('visibilitychange', schedule);
  window.addEventListener('pointermove', pointer, { passive: true });

  return {
    running(value) {
      animated = value;
      if (value) canvas.classList.add('is-live');
      schedule();
    },
    dispose
  };
}
