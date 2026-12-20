import * as astronomy from 'astronomy-engine';
import { esc } from '../src/views.mjs';

const { Body, GeoVector } = astronomy.default ?? astronomy;

export const astronomyBodies = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn'];

export function apparentVector(body, instant) {
  if (!astronomyBodies.includes(body) || !(instant instanceof Date) || !Number.isFinite(instant.valueOf())) {
    throw new TypeError('Use a supported body and a valid UTC instant.');
  }
  const { x, y, z } = GeoVector(Body[body], instant, true);
  return [x, y, z];
}

export function astronomyView(query) {
  const dates = Array.from({ length: 5 }, (_, i) => '2024-01-0' + (i + 1));
  const date = query.get('date') || dates[0];
  if (!dates.includes(date)) return null;
  const rows = astronomyBodies.map((body) => {
    const vector = apparentVector(body, new Date(date + 'T00:00:00Z'));
    return '<tr><th scope="row">' + body + '</th>' + vector.map((value) => '<td>' + value.toFixed(7) + '</td>').join('') + '</tr>';
  });
  return `<section class="shell standalone"><h1>Astronomy reference check</h1>
    <p class="lede">Astronomy Engine 2.1.19 calculates apparent geocentric vectors with aberration enabled in the J2000 equatorial frame. Coordinates are in astronomical units.</p>
    <p>These fixed UTC dates are reference examples. Sidereal conversion, ascendant, nodes, houses and divisional charts remain outside this calculation path.</p>
    <form class="inline-form" action="/astrology/astronomy"><label>Reference date, 00:00 UTC <select name="date">${dates.map((d) => `<option${date === d ? ' selected' : ''}>${esc(d)}</option>`).join('')}</select></label><button class="button" type="submit">Calculate</button></form>
    <table class="placements"><thead><tr><th scope="col">Body</th><th scope="col">X (AU)</th><th scope="col">Y (AU)</th><th scope="col">Z (AU)</th></tr></thead><tbody>${rows.join('')}</tbody></table>
    <p><a class="underlink" href="/astrology/workspace">Back to Astrology</a></p>
  </section>`;
}
