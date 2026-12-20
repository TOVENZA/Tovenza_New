import { test } from 'node:test';
import assert from 'node:assert/strict';
import { apparentVector, astronomyView } from '../preview/astronomy.mjs';
import { compareVector, referenceCases } from '../preview/runtime-lab/astronomy-benchmark.mjs';

test('Astronomy Engine geocentric apparent vectors agree with 35 JPL Horizons reference vectors', async () => {
  const cases = await referenceCases();
  assert.equal(cases.length, 35);
  assert.equal(new Set(cases.map(x => x.body)).size, 7);
  for (const { body, instant, xyz } of cases) {
    const { arcsec, rangeAu } = compareVector(apparentVector(body, instant), xyz);
    assert.ok(arcsec < 60, `${body} ${instant.toISOString()}: ${arcsec} arcsec`);
    assert.ok(rangeAu < .001, `${body} ${instant.toISOString()}: ${rangeAu} AU`);
  }
  assert.equal(astronomyView(new URLSearchParams('date=2024-02-30')), null);
  assert.match(astronomyView(new URLSearchParams('date=2024-01-05')), /Sidereal conversion.*outside this calculation path/);
});
