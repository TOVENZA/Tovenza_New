import { readFile } from 'node:fs/promises';
import { apparentVector } from '../astronomy.mjs';

export function compareVector(x, y) {
  const cross = Math.hypot(x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]);
  const dot = x[0] * y[0] + x[1] * y[1] + x[2] * y[2];
  return { arcsec: Math.atan2(cross, dot) * 180 * 3600 / Math.PI, rangeAu: Math.abs(Math.hypot(...x) - Math.hypot(...y)) };
}

export async function referenceCases() {
  const source = await readFile(new URL('../../test/fixtures/order006-jpl-vectors.json', import.meta.url), 'utf8');
  return JSON.parse(source).vectors.map(({ utc, ...v }) => ({ ...v, instant: new Date(utc) }));
}

if (process.argv[1]?.endsWith('/astronomy-benchmark.mjs')) {
  const vectors = await referenceCases();
  const cases = vectors.map(({ body, instant, xyz }) => ({ body, ...compareVector(apparentVector(body, instant), xyz) }));
  const repetitions = 200;
  const start = performance.now();
  const previous = process.cpuUsage();
  for (let i = 0; i < repetitions; i++) for (const { body, instant } of vectors) apparentVector(body, instant);
  const cpu = process.cpuUsage(previous);
  console.log(JSON.stringify({
    samples: cases.length,
    maxAngularArcsec: Math.max(...cases.map(item => item.arcsec)),
    maxRangeAu: Math.max(...cases.map(item => item.rangeAu)),
    angularByBody: Object.fromEntries([...new Set(cases.map(item => item.body))].map(body => [
      body, Math.max(...cases.filter(x => x.body === body).map(x => x.arcsec))
    ])),
    operations: repetitions * cases.length, wallMs: performance.now() - start,
    cpuMs: (cpu.user + cpu.system) / 1000, peakProcessRssKiB: process.resourceUsage().maxRSS
  }, null, 2));
}
