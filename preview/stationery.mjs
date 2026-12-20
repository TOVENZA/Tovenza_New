import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chartProfiles, demoChartIndicators, demoPlacements } from './product-data.mjs';

const master = new URL('./report-templates/TOVENZA-Creative-Stamp-Paper.pdf', import.meta.url);
const binary = fileURLToPath(new URL('../data/compose-stationery', import.meta.url));
const masterSHA256 = '76518492ebc11415d27b4698a39c7e3703e27ede09f6d445a5bcc3b26e1f735d';
let active = 0;

export async function sendStationeryReport(req, res, query, html, limited) {
  const key = query.get('profile') || 'delhi';
  const chart = query.get('chart') || 'd1';
  if (!Object.hasOwn(chartProfiles, key) || !['d1', 'd9'].includes(chart)) {
    return html('Invalid report selection', '<section class="shell standalone"><h1>Choose a valid synthetic profile and chart.</h1></section>', 400);
  }
  limited?.('stationery', 8);
  if (active >= 2) return html('Report export busy', '<section class="shell standalone"><h1>Try the report export again shortly.</h1></section>', 503);
  const profile = chartProfiles[key];
  const hindi = query.get('lang') === 'hi';
  const placements = demoPlacements(profile, chart === 'd9' ? 9 : 1);
  const indicators = demoChartIndicators(profile);
  const generated = new Date().toISOString().slice(0, 10);
  const pages = [[
    hindi ? 'ज्योतिष · उदाहरण रिपोर्ट' : 'Astrology · Synthetic sample report',
    `Profile: ${profile.name}`,
    `Sample date: ${profile.date} · Local: ${profile.time} · UTC: ${profile.utc}`,
    `Place lookup: ${profile.zone} · ${profile.coords}`,
    `Generated ${generated} UTC · Built-in synthetic fixture`,
    'Method: whole-sign houses from illustrative angles.',
    'D9 uses synthetic angles multiplied by nine modulo 360.',
    hindi ? 'यह उदाहरण है। कोई सत्यापित गणना नहीं की गई।' : 'No verified ephemeris calculation was performed.',
    'Traditional interpretation is illustrative. No prediction is asserted.',
    '1 / 3'
  ], [
    `${chart.toUpperCase()} · Planetary placements`,
    ...placements.map(({ planet, sign, house, degree }) => `${planet}  ·  ${sign}  ·  House ${house}  ·  ${degree}°`),
    'Degrees are measured within each sign.',
    '2 / 3'
  ], [
    'Interpretation notes',
    'Raj Yoga example: distinct angular and trinal lords in one D1 sign.',
    indicators.candidates[0] || 'No candidate in this fixture.',
    'Positional indicator: planets in houses 1, 4, 7 and 10.',
    indicators.angular.join(', ') || 'No angular planets in this fixture.',
    'A verified strength score and Yoga interpretation are unavailable.',
    'This stationery is decorative. Its printed number belongs to the master.',
    '3 / 3'
  ]];
  active++;
  try {
    const digest = createHash('sha256').update(await readFile(master)).digest('hex');
    if (digest !== masterSHA256) throw new Error('Stationery master differs from approved checksum');
    const data = await new Promise((resolve, reject) => {
      const process = execFile(binary, [fileURLToPath(master)], { encoding: 'buffer', timeout: 3000, maxBuffer: 2_000_000 }, (error, stdout) =>
        error ? reject(error) : resolve(stdout));
      process.stdin.on('error', () => {});
      process.stdin.end(JSON.stringify({ pages }));
    });
    res.writeHead(200, { 'Content-Type': 'application/pdf', 'Content-Disposition': 'attachment; filename="tovenza-astrology-sample.pdf"', 'Content-Length': data.length });
    res.end(req.method === 'HEAD' ? undefined : data);
    return true;
  } catch {
    return html('Report export unavailable', '<section class="shell standalone"><h1>Stationery export unavailable</h1><p>The approved master or local PDF composer could not be used. The HTML sample remains available.</p><a href="/astrology/report">Open HTML sample</a></section>', 503);
  } finally { active--; }
}
