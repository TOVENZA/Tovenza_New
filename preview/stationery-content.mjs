import { chartProfiles, demoChartIndicators, demoPlacements } from './product-data.mjs';

export const masterSHA256 = '76518492ebc11415d27b4698a39c7e3703e27ede09f6d445a5bcc3b26e1f735d';

export function stationeryPages(query) {
  const key = query.get('profile') || 'delhi';
  const chart = query.get('chart') || 'd1';
  if (!Object.hasOwn(chartProfiles, key) || !['d1', 'd9'].includes(chart)) {
    return null;
  }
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
  return pages;
}
