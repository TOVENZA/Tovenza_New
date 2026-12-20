import { approvedHorizons, careerResources, horizons } from '../src/content.mjs';
import { exampleChart } from '../src/ephemeris.mjs';
import {
  accountView, chartView, enquiryView, errorView, esc, noteForm, operationsView, readingView
} from '../src/views.mjs';

const customer = { name: 'Sample member', email: 'member@example.test', focus: 'Career', role: 'member' };
const sampleEnquiry = {
  id: '00000000-0000-4000-8000-000000000001', domain: 'career', category: horizons.find(({ slug }) => slug === 'career').actions[0].value,
  status: 'in-review', detail: 'Synthetic record for reviewing the enquiry layout.', owner_name: customer.name,
  structured: '{}', version: 1, created_at: '2026-12-19'
};
const notifications = [{ enquiry_id: sampleEnquiry.id, summary: 'Sample enquiry has moved to review.', created_at: '2026-12-19' }];
const sampleNote = { slug: 'sample-note', title: 'Sample institutional note', body: 'Synthetic content for the visual review.', state: 'published', version: 1 };
const signs = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];
const mockChart = {
  houses: signs.map((sign, n) => ({ house: n + 1, sign, bodies: n === 0 ? ['Sun'] : [] })),
  placements: [{ name: 'Sun', sign: signs[0], longitude: 16.12, house: 1 }]
};

export const auditStates = {
  account: ['Customer account', () => accountView(customer, [sampleEnquiry], notifications, true)],
  'empty-account': ['Empty account', () => accountView(customer, [], [], false)],
  enquiry: ['Customer enquiry', () => enquiryView(sampleEnquiry, false, 'Sample enquiry recorded.')],
  operations: ['Operations dashboard', () => operationsView([sampleEnquiry], '', '', [
    { ...sampleNote, updated_at: '2026-12-19' }
  ], [{ event: 'Sample status change', created_at: '2026-12-19' }], [], [], true)],
  'operator-enquiry': ['Operations enquiry', () => enquiryView(sampleEnquiry, true)],
  'new-note': ['Create note', () => noteForm({}, true)],
  'edit-note': ['Edit note', () => noteForm(sampleNote, false)],
  note: ['Published note', () => readingView('Institutional notes', sampleNote.title, [sampleNote.body], '/search', 'Search Tovenza')],
  chart: ['Diagnostics form', () => chartView(exampleChart)],
  'chart-error': ['Diagnostics error', () => chartView(exampleChart, null, 'Check the UTC date, time, and supported coordinate range.')],
  'chart-result': ['Diagnostics result', () => chartView(exampleChart, mockChart)],
  'access-restricted': ['Restricted access', () => errorView(403, 'This workspace view requires access.', '/', 'Return home')]
};

export const publicAuditRoutes = [
  ['/', 'Homepage'], ['/index.html', 'Homepage alias'], ['/foundations.html', 'Foundations'],
  ['/institution', 'Institution'], ['/ventures', 'Horizons'],
  ...approvedHorizons.map(({ name, slug }) => ['/ventures/' + slug, name]),
  ...careerResources.map(({ slug, title }) => ['/ventures/career/resources/' + slug, title || slug]),
  ['/ventures/career/workspace', 'Career workspace'], ['/ventures/astrology/workspace', 'Astrology workspace'], ['/ventures/astrology/chart', 'D1 chart method'],
  ['/career', 'Career landing'], ['/astrology', 'Astrology landing'], ['/learning', 'Learning & Business landing'], ['/career/workspace', 'Career demo'], ['/astrology/workspace', 'Astrology demo'], ['/learning/workspace', 'Learning & Business demo'], ['/contact', 'Contact'], ['/workspace', 'Workspace notice'], ['/privacy', 'Privacy'], ['/terms', 'Terms'],
  ['/search', 'Search'], ['/search?q=career', 'Search results'], ['/search?q=zzzz-no-match', 'Empty search'],
  ['/sign-in', 'Sign in'], ['/register', 'Registration'], ['/visual-audit-not-found', 'Page not found'],
  ['/engineering', 'Engineering dashboard'], ['/engineering/design', 'Visual audit']
];

export function auditIndex() {
  const list = (routes) => '<ul class="link-list">' + routes.map(([route, label]) =>
    `<li><a href="${esc(route)}">${esc(label)}</a></li>`).join('') + '</ul>';
  return `<section class="shell narrow standalone">
    <h1>Global Design Consistency</h1>
    <p class="lede">Review the white editorial shell across the public routes and synthetic workspace states.</p>
    <h2>Public routes</h2>${list(publicAuditRoutes)}
    <h2>Sample workspace states</h2>
    ${list(Object.entries(auditStates).map(([slug, [label]]) => ['/engineering/states/' + slug, label]))}
  </section>`;
}
