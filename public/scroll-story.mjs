const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));
const PI = Math.PI;
const smooth = (value) => {
  const t = clamp(value);
  return t * t * (3 - 2 * t);
};

// Sample a continuous curve in document space. Vertical positions stay ordered
// so the visible ribbon can be reconstructed from any scroll position.
export function sampleRibbon(points, spacing) {
  const result = [];
  const slope = (index) => {
    const a = points[Math.max(0, index - 1)];
    const b = points[Math.min(points.length - 1, index + 1)];
    return (b[0] - a[0]) / (b[1] - a[1]);
  };
  for (let i = 0; i < points.length - 1; i += 1) {
    const [ax, ay] = points[i];
    const [bx, by] = points[i + 1];
    const height = by - ay;
    const segments = Math.max(2, Math.ceil(height / spacing));
    const m0 = slope(i) * height;
    const m1 = slope(i + 1) * height;
    for (let segment = 0; segment < segments; segment += 1) {
      const t = segment / segments;
      const t2 = t * t;
      const t3 = t2 * t;
      const x = (2 * t3 - 3 * t2 + 1) * ax + (t3 - 2 * t2 + t) * m0 +
        (-2 * t3 + 3 * t2) * bx + (t3 - t2) * m1;
      const derivative = (6 * t2 - 6 * t) * ax + (3 * t2 - 4 * t + 1) * m0 +
        (-6 * t2 + 6 * t) * bx + (3 * t2 - 2 * t) * m1;
      const magnitude = Math.hypot(height, derivative);
      result.push({ x, y: ay + height * t, nx: height / magnitude, ny: -derivative / magnitude });
    }
  }
  const [x, y] = points.at(-1);
  const tangent = slope(points.length - 1);
  const magnitude = Math.hypot(1, tangent);
  result.push({ x, y, nx: 1 / magnitude, ny: -tangent / magnitude });
  return result;
}

function ribbonProfile(root, aperture, chapters, width) {
  const origin = root.getBoundingClientRect().top;
  const source = aperture.getBoundingClientRect();
  const land = chapters.map((chapter) => {
    const box = chapter.getBoundingClientRect();
    const art = chapter.querySelector('[data-story-art]').getBoundingClientRect();
    const copy = chapter.querySelector('.story-copy').getBoundingClientRect();
    return {
      top: box.top - origin, height: box.height, artX: (art.left + art.width / 2) / width,
      copyTop: copy.top - origin, copyBottom: copy.bottom - origin
    };
  });
  const [middle, end] = land;
  const compact = window.matchMedia('(max-width: 780px)').matches;
  const hero = source.bottom - origin;
  const points = [
    [.67, hero * .72], [compact ? .83 : .74, hero * .84], [compact ? .80 : .53, hero * .96],
    [compact ? .90 : .59, middle.top + middle.height * .10],
    [compact ? .93 : Math.min(.89, middle.artX + .17), middle.top + middle.height * .27],
    [compact ? .86 : Math.min(.92, middle.artX + .22), middle.top + middle.height * .45],
    [middle.artX + (compact ? .02 : .05), middle.top + middle.height * .64],
    [compact ? .45 : .53, middle.top + middle.height * .81],
    [compact ? .80 : .62, middle.top + middle.height * .97],
    [compact ? .94 : Math.min(.89, end.artX + .16), end.top + end.height * .16],
    [compact ? .89 : Math.min(.91, end.artX + .20), end.top + end.height * .34],
    [end.artX + (compact ? .17 : .08), end.top + end.height * .54],
    [end.artX, end.top + end.height * (compact ? .79 : .72)]
  ].map(([x, y]) => [x * width, y]);
  return { compact, hero, land, points: sampleRibbon(points, compact ? 9 : 10) };
}

function surface(point, cross) {
  const offset = cross * point.halfWidth + Math.sin((cross + 1) * PI / 2) * point.curl;
  return [point.x + point.nx * offset, point.y + point.ny * offset];
}

function silhouette(context, rows, lower, upper) {
  context.beginPath();
  for (const [index, row] of rows.entries()) {
    const [x, y] = surface(row, lower);
    if (index === 0) context.moveTo(x, y);
    else context.lineTo(x, y);
  }
  for (let index = rows.length - 1; index >= 0; index -= 1) {
    const [x, y] = surface(rows[index], upper);
    context.lineTo(x, y);
  }
  context.closePath();
  context.fill();
}

function color(twist, cross) {
  const facing = .5 + .5 * Math.cos(twist * .85 - cross * 1.8 + .16);
  const specular = Math.max(0, Math.cos(twist * .69 + cross * 2.6 - .98)) ** 9;
  const diffuse = clamp(.12 + facing * .59 + specular * .42);
  return 'rgb(' + Math.round(161 + 94 * diffuse) + ',' +
    Math.round(104 + 138 * diffuse) + ',' + Math.round(82 + 135 * diffuse) + ')';
}

function drawSurface(context, rows, bands) {
  context.save();
  context.shadowColor = '#090608ad';
  context.shadowBlur = 11;
  context.shadowOffsetY = 5;
  context.fillStyle = '#150b103e';
  silhouette(context, rows, -1.02, 1.02);
  context.restore();

  for (let index = 1; index < rows.length; index += 1) {
    const previous = rows[index - 1];
    const row = rows[index];
    const from = surface(previous, -1);
    const to = surface(row, -1);
    const far = surface(row, 1);
    const near = surface(previous, 1);
    const shading = context.createLinearGradient(
      (from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (far[0] + near[0]) / 2, (far[1] + near[1]) / 2
    );
    for (let band = 0; band <= bands; band += 1) {
      const stop = band / bands;
      shading.addColorStop(stop, color((previous.twist + row.twist) / 2, stop * 2 - 1));
    }
    context.globalAlpha = row.alpha;
    context.beginPath();
    context.moveTo(...from);
    context.lineTo(...to);
    context.lineTo(...far);
    context.lineTo(...near);
    context.closePath();
    context.fillStyle = shading;
    context.strokeStyle = shading;
    context.lineWidth = .7;
    context.fill();
    if (row.alpha > .55) context.stroke();
  }

  context.strokeStyle = '#fff3ce';
  context.lineWidth = 1.25;
  for (let index = 1; index < rows.length; index += 1) {
    context.globalAlpha = rows[index].alpha * .38;
    context.beginPath();
    context.moveTo(...surface(rows[index - 1], .91));
    context.lineTo(...surface(rows[index], .91));
    context.stroke();
  }
  context.globalAlpha = 1;
}

function drawDroplets(context, rows, width, traveled) {
  if (rows.length < 3) return;
  for (const row of rows) {
    if (row.index % 17 !== 5 || row.halfWidth < 8) continue;
    const side = row.index % 2 ? 1 : -1;
    const flutter = .6 + Math.sin(row.index * .8 + traveled * 14) * .4;
    const distance = side * (row.halfWidth + (12 + width * .019) * flutter);
    const x = row.x + row.nx * distance;
    const y = row.y + row.ny * distance;
    const radius = 1.65 + flutter * (width > 680 ? 2.8 : 1.6);
    const shimmer = context.createRadialGradient(x - radius * .3, y - radius * .4, .25, x, y, radius);
    shimmer.addColorStop(0, '#fff5d8');
    shimmer.addColorStop(.42, '#dfb589');
    shimmer.addColorStop(1, '#663c37');
    context.fillStyle = shimmer;
    context.globalAlpha = row.alpha * .91;
    context.beginPath();
    context.ellipse(x, y, radius * .8, radius * 1.24, side * .38, 0, PI * 2);
    context.fill();
  }
  context.globalAlpha = 1;
}

export function mountScrollStory(root, enabled) {
  const canvas = root.querySelector('.story-ribbon');
  const ctx = canvas.getContext('2d');
  const aperture = root.querySelector('[data-story-aperture]');
  const chapters = [...root.querySelectorAll('[data-story-chapter]')];
  let width = 0;
  let height = 0;
  let profile;
  let queued = 0;
  let easedScroll = null;

  function measure() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) return;
    const ratio = Math.min(window.devicePixelRatio || 1, width < 681 ? 1.25 : 1.5, Math.sqrt(1_800_000 / (width * height)));
    if (ctx) {
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    }
    profile = ribbonProfile(root, aperture, chapters, width);
  }

  function measureAndSchedule() {
    measure();
    schedule();
  }

  function paint() {
    queued = 0;
    if (document.hidden || !height || !profile || !enabled()) return;

    if (ctx) ctx.clearRect(0, 0, width, height);
    const rootBounds = root.getBoundingClientRect();
    if (rootBounds.bottom < 0 || rootBounds.top > height) return;

    const scroll = Math.max(0, -rootBounds.top);
    for (const chapter of chapters) {
      const box = chapter.getBoundingClientRect();
      if (box.bottom < -height * .25 || box.top > height * 1.15) continue;
      const shift = clamp((height * .50 - box.top - box.height * .5) / height, -1, 1);
      chapter.style.setProperty('--story-drift', shift.toFixed(3));
    }

    if (!ctx) return;
    easedScroll ??= scroll;
    easedScroll += (scroll - easedScroll) * .30;
    if (Math.abs(scroll - easedScroll) < .75) easedScroll = scroll;
    const alpha = smooth(scroll / (profile.hero * .28));
    if (alpha < .01) return;

    const first = profile.points[0];
    const last = profile.points.at(-1);
    const head = clamp(easedScroll + height * .905, first.y, last.y);
    const travel = (head - first.y) / (last.y - first.y);
    const baseWidth = clamp(width * (profile.compact ? .080 : .063), 28, 92);
    const canvasTop = canvas.getBoundingClientRect().top;
    const rows = [];
    for (const [index, point] of profile.points.entries()) {
      const y = point.y - scroll - canvasTop;
      if (y < -120 || y > height + 120 || point.y > head + 9) continue;
      const distance = (point.y - first.y) / (last.y - first.y);
      const twist = distance * 4.1 * PI + travel * 1.3;
      const taper = .035 + .965 * smooth((point.y - first.y) / 200) * smooth((head - point.y) / 155);
      const halfWidth = baseWidth * (.26 + .74 * Math.abs(Math.cos(twist))) * taper * .56;
      let readable = 1;
      if (profile.compact) {
        for (const chapter of profile.land) {
          const overCopy = smooth((point.y - chapter.copyTop + 26) / 45) *
            smooth((chapter.copyBottom - point.y + 26) / 45);
          readable = Math.min(readable, 1 - .78 * overCopy);
        }
      }
      rows.push({
        ...point, index, y, twist, halfWidth, curl: Math.sin(twist) * halfWidth * .21,
        alpha: alpha * readable * (.15 + .82 * smooth((head - point.y) / 31))
      });
    }

    if (rows.length > 1) {
      drawSurface(ctx, rows, profile.compact ? 5 : 8);
      drawDroplets(ctx, rows, width, travel);
      if (last.y - head < 1) {
        ctx.strokeStyle = '#ffe4b696';
        ctx.lineWidth = 1;
        for (let ring = 1; ring <= 3; ring += 1) {
          ctx.globalAlpha = .52 - ring * .13;
          ctx.beginPath();
          ctx.ellipse(last.x, last.y - scroll - canvasTop, ring * 12, ring * 3.5, 0, 0, PI * 2);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
    }
    if (easedScroll !== scroll) schedule();
  }

  function schedule() {
    if (!queued && !document.hidden && enabled()) queued = requestAnimationFrame(paint);
  }

  if ('ResizeObserver' in window) {
    const observer = new ResizeObserver(measureAndSchedule);
    observer.observe(root);
  }
  window.addEventListener('resize', measureAndSchedule, { passive: true });
  window.addEventListener('scroll', schedule, { passive: true });
  document.addEventListener('visibilitychange', schedule);
  window.addEventListener('pageshow', measureAndSchedule);
  measureAndSchedule();

  return () => {
    if (enabled()) {
      schedule();
      return;
    }
    if (queued) cancelAnimationFrame(queued);
    queued = 0;
    easedScroll = null;
    if (ctx) ctx.clearRect(0, 0, width, height);
    for (const chapter of chapters) chapter.style.removeProperty('--story-drift');
  };
}
