import { esc } from '../src/views.mjs';
import { chartProfiles, profiles, roles, tracks } from './product-data.mjs';

const fields = {
  career: { profile: Object.keys(profiles), role: Object.keys(roles) },
  draft: { state: ['draft', 'review'] },
  astrology: { profile: Object.keys(chartProfiles) },
  report: { profile: Object.keys(chartProfiles), chart: ['d1', 'd9'] },
  learning: { track: Object.keys(tracks), level: ['start', 'practice', 'review'] }
};
const labels = { career: 'Career analysis', draft: 'Draft review', astrology: 'Birth profile', report: 'Report selection', learning: 'Learning stage' };

export function saveSampleForm(kind, values, hosted = false) {
  const account = hosted ? 'invite-only account' : 'local account';
  return `<form class="stack-form no-print" method="post" action="/account/samples">
    <input type="hidden" name="kind" value="${esc(kind)}">
    ${Object.entries(values).map(([name, value]) => `<input type="hidden" name="${esc(name)}" value="${esc(value)}">`).join('')}
    <label><span><input type="checkbox" name="consent" value="yes" required> Save this synthetic selection to my ${account}.</span></label>
    <button type="submit" class="button">Save to ${account}</button>
  </form>`;
}

export async function localDataRoute(req, res, path, origin, context, html, missing) {
  const { viewer, store, limited, formData, field } = context;
  const accountTitle = context.hosted ? 'Invite-only account' : 'Local account';
  if (!viewer) {
    res.writeHead(303, { Location: '/sign-in' }).end();
    return true;
  }
  if (req.method === 'POST') {
    if (req.headers.origin !== origin) return html('Access restricted', '<section class="shell standalone"><h1>Use the TOVENZA workspace form</h1></section>', 403);
    limited('demo-write', 30);
    const form = await formData(req);
    if (path === '/account/samples/delete') {
      if (field(form, 'confirm', { max: 8 }) !== 'yes') return html('Confirmation required', '<section class="shell standalone"><h1>Confirm deletion first</h1></section>', 400);
      await store.deleteDemos(viewer.id);
    } else {
      const kind = field(form, 'kind', { max: 12 });
      const schema = Object.hasOwn(fields, kind) && fields[kind];
      const payload = schema && Object.fromEntries(Object.keys(schema).map((name) => [name, field(form, name, { max: 40 })]));
      if (!payload || field(form, 'consent', { max: 5 }) !== 'yes' ||
          Object.entries(schema).some(([name, allowed]) => !allowed.includes(payload[name]))) {
        return html('Sample not saved', '<section class="shell standalone"><h1>Sample not saved</h1><p>Choose a valid synthetic selection and confirm storage.</p></section>', 400);
      }
      // The final review state may only follow a saved draft for the same owner.
      if (kind === 'draft' && payload.state === 'review' && !(await store.demoRecords(viewer.id)).some(({ kind, payload }) =>
        kind === 'draft' && JSON.parse(payload).state === 'draft')) {
        return html('Draft required', '<section class="shell standalone"><h1>Save a draft before approving it</h1></section>', 409);
      }
      await store.saveDemo(viewer.id, kind, payload);
    }
    res.writeHead(303, { Location: '/account' }).end();
    return true;
  }
  if (path === '/account/samples' || path === '/account/samples/delete') return missing();
  const records = (await store.demoRecords(viewer.id)).map(row => ({ ...row, payload: JSON.parse(row.payload) }));
  if (path === '/account/export') {
    limited('demo-export', 20);
    const body = JSON.stringify({ records }, null, 2);
    const filename = context.hosted ? 'tovenza-samples.json' : 'tovenza-local-samples.json';
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Disposition': 'attachment; filename="' + filename + '"', 'Content-Length': Buffer.byteLength(body) });
    res.end(req.method === 'HEAD' ? undefined : body);
    return true;
  }
  return html(accountTitle, `<section class="shell narrow standalone"><h1>${accountTitle}</h1>
    <p>Signed in as ${esc(viewer.name)}. This account stores synthetic selections only.</p>
    ${records.length ? '<ul class="link-list">' + records.map(({ kind, payload, updated_at }) => `<li><strong>${labels[kind]}</strong> · ${esc(Object.values(payload).join(', '))} <small>${esc(updated_at)} UTC</small></li>`).join('') + '</ul>' : '<p>No samples saved.</p>'}
    <p><a class="underlink" href="/account/export">Export my sample records</a></p>
    <form class="stack-form" method="post" action="/account/samples/delete"><label><span><input type="checkbox" name="confirm" value="yes" required> Delete all my sample records.</span></label><button type="submit" class="button">Delete saved samples</button></form>
    <form method="post" action="/sign-out"><button class="button button--outline" type="submit">Sign out</button></form>
  </section>`);
}
