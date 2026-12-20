import { saveSampleForm } from './local-data.mjs';
import { esc, options } from '../src/views.mjs';
import { analyzeResume, chartProfiles, demoChartIndicators, demoJobs, demoPlacements, profiles, roles, tracks, verifiedJobs } from './product-data.mjs';

const pick = (items, key) => Object.hasOwn(items, key) ? items[key] : undefined;
const list = (entries) => '<ul class="product-list">' + entries.map((entry) => '<li>' + entry + '</li>').join('') + '</ul>';
const section = (id, title, inner, heading = 'h2') => `<section class="special-section" id="${id}" aria-labelledby="${id}-title"><${heading} id="${id}-title">${title}</${heading}>${inner}</section>`;
const button = (label, url) => `<a class="button button--outline" href="${esc(url)}">${label}</a>`;
const select = (label, name, values, value) => `<label>${label}<select name="${name}">${options(Object.keys(values), value, (id) => values[id])}</select></label>`;
const terms = {
  demo: ['Synthetic demonstration', 'कृत्रिम उदाहरण', 'Sample demonstration'],
  career: ['Career workspace', 'करियर कार्यक्षेत्र', 'Career workspace'],
  astrology: ['Astrology workspace', 'ज्योतिष कार्यक्षेत्र', 'Jyotish workspace'],
  learning: ['Learning & Business', 'सीखना और व्यवसाय', 'Learning aur business'],
  language: ['Language', 'भाषा', 'Bhasha'],
  apply: ['Apply', 'लागू करें', 'Apply karein'],
  demoNote: ['Use the supplied samples. Live integrations are disabled.', 'दिए गए उदाहरणों का उपयोग करें। लाइव सेवाएँ बंद हैं।', 'Diye gaye samples use karein. Live services band hain.'],
  read: ['Read only', 'केवल पढ़ें', 'Sirf padhein'],
  visual: ['Visual + read', 'दृश्य और पाठ', 'Visual aur text'],
  assessment: ['Assessment', 'आकलन', 'Assessment']
};

export function productView(path, query, signedIn = false, hosted = false, inline = false) {
  const match = path.match(/^\/(career|astrology|learning)\/(workspace|report|skills\/[a-z-]+)$/);
  if (!match) return null;
  const [, area, view] = match;
  if (view === 'report' && area !== 'astrology' || view.startsWith('skills/') && area !== 'learning') return null;
  const incoming = query;
  const prefix = inline && area !== 'career' ? area + '_' : '';
  if (prefix) query = new URLSearchParams([...incoming]
    .filter(([key]) => key.startsWith(prefix))
    .map(([key, value]) => [key.slice(prefix.length), value]));
  const languages = { en: 'English', hi: 'हिन्दी', ...(area === 'learning' ? { hinglish: 'Hinglish' } : {}), all: 'All Languages' };
  const requested = query.get('lang') || 'en';
  const lang = pick(languages, requested) ? requested : 'en';
  const t = (key) => {
    const parts = terms[key];
    if (lang === 'all') return parts.slice(0, area === 'learning' ? 3 : 2).join(' / ');
    const index = { en: 0, hi: 1, hinglish: 2 }[lang];
    return `<span lang="${lang === 'hinglish' ? 'hi-Latn' : lang}">${parts[index]}</span>`;
  };
  const keys = /^(?:(?:astrology|learning)_)?(?:lang|profile|role|period|chart|track|level|mode|jobs)$/;
  const state = (skip) => [...incoming].filter(([key]) =>
    keys.test(key) && !skip.some(name => key === prefix + name)).map(([key, value]) =>
    `<input type="hidden" name="${key}" value="${esc(value.slice(0, 60))}">`).join('');
  const url = (target, params = {}) => `${target}?${new URLSearchParams({ lang, ...params })}`;
  const filter = (controls, skip, label = t('apply'), anchor = '') => `<form class="inline-form" method="get" action="${inline ? '/' : path}${anchor || (inline ? '#' + (area === 'learning' ? 'learning-and-business' : area) : '')}">${state(skip)}${controls.replace(/ name="([a-z]+)"/g, (_, key) => ` name="${prefix}${key}"`)}<button class="button" type="submit">${label}</button></form>`;
  const accountType = hosted ? 'an invited account' : 'a local test account';
  const save = (kind, data) => inline ? `<p><a class="underlink" href="${esc(url(path, data))}">Open this selection in the Career workspace to save it</a>.</p>` :
    signedIn ? saveSampleForm(kind, data, hosted) : `<p class="small no-print"><a class="underlink" href="/sign-in">Sign in with ${accountType} to save this sample</a>.</p>`;
  const heading = t(area);
  const body = area === 'career' ? career() : area === 'astrology' ? astrology() : learning();
  if (body === null) return null;
  const notice = `<p class="lede"><strong>${t('demo')}.</strong> ${t('demoNote')}</p>`;
  const languageForm = filter(select(t('language'), 'lang', languages, lang), ['lang']);
  if (inline) return {
    title: terms[area][0],
    body: `<div class="inline-horizon-workspace">${notice}${languageForm}${body}<p><a class="underlink" href="${esc(url(path, Object.fromEntries([...query].filter(([key]) => keys.test(key) && !key.includes('_')))))}">Open the full ${area === 'learning' ? 'Learning &amp; Business' : area === 'astrology' ? 'Astrology' : 'Career'} workspace</a></p></div>`
  };
  return {
    title: terms[area][0],
    body: `<section class="shell standalone product-workspace">
      <a class="underlink crumb no-print" href="/${area}">Horizon</a>
      <h1>${heading}</h1>
      ${notice}
      <div class="no-print">${languageForm}
      <p class="small">${lang !== requested ? 'Unsupported locale. English selected. ' : ''}Navigation and language controls support the listed languages. Detailed sample content is in English.</p></div>
      ${body}</section>`
  };

  function career() {
    const profileKey = query.get('profile');
    const roleKey = query.get('role');
    const profile = pick(profiles, profileKey);
    const role = pick(roles, roleKey);
    const analyzed = profile && role ? analyzeResume(profile, role) : null;
    const analyzer = filter(select('Synthetic resume', 'profile', { '': 'Choose a sample', ...Object.fromEntries(Object.entries(profiles).map(([id, item]) => [id, item.name])) }, profileKey) +
      select('Target role', 'role', { '': 'Choose a role', ...Object.fromEntries(Object.entries(roles).map(([id, item]) => [id, item.name])) }, roleKey), ['profile', 'role'], 'Analyze', '#resume') +
      (analyzed ? `<div class="editorial-panel" role="status"><h3>Evidence and next steps</h3>
        <p>Target role: ${esc(role.name)}. Missing evidence is a prompt to verify, not a judgment about ability.</p>
        <h4>Transferable evidence</h4>${list(analyzed.transferable.map(([skill, evidence]) => `<strong>${esc(skill)}</strong> · ${esc(evidence)}`))}
        <h4>Priority gaps</h4>${analyzed.gaps.length ? list(analyzed.gaps.map((gap) => `Create a documented practice example for ${esc(gap)}.`)) : '<p>No gaps in the selected sample rubric.</p>'}
        <h4>Next-role options</h4>${list(analyzed.options.map(esc))}<p>No employment outcome is guaranteed.</p></div>` + save('career', { profile: profileKey, role: roleKey }) :
        `<p role="status">${profileKey || roleKey ? 'Choose both a valid sample and a target role.' : 'Select a sample and a role to start.'}</p>`);
    const liveJobs = verifiedJobs([]);
    const seeded = query.get('jobs') !== 'verified';
    const rows = seeded ? demoJobs : liveJobs;
    const jobs = filter(select('Source mode', 'jobs', { seed: 'Seed fixtures', verified: 'Verified only' }, seeded ? 'seed' : 'verified'), ['jobs'], 'Show sources', '#jobs') +
      `<p role="status">${liveJobs.length} of 10 verified slots today. ${seeded ? 'Synthetic source fixtures. No verified openings.' : 'No approved provider is connected.'}</p>` +
      (rows.length ? list(rows.map(job => `<strong>${esc(job.employer)}</strong> · ${esc(job.role)}. Source: ${esc(job.source)}. Verification: ${esc(job.verifiedAt || 'unverified fixture')}. <a class="underlink" href="${esc(job.apply)}">Official careers portal</a>`)) : '<p>No verified jobs to show.</p>');
    const social = `<p>Seed topic: show the evidence behind a work result. No live trending feed or authorized comment-view metrics are available.</p>
      <p>Sample teardown: open with the context, state the result, then add the supporting evidence and a question.</p>
      <div data-product-demo="draft"><button class="button" type="button" data-action="draft">Create sample draft</button>
      <button class="button button--outline" type="button" data-action="review">Approve sample locally</button>
      <button class="button button--outline" type="button" data-action="reset">Clear queue</button><p role="status"></p>
      <p data-draft hidden>One useful interview habit: pair each claimed skill with one verifiable example. What evidence would make your strongest example clearer?</p>
      <noscript><p>Enable JavaScript to use the browser-session approval queue.</p></noscript></div>`;
    const headingLevel = inline ? 'h3' : 'h2';
    return section('resume', 'Resume gap and next-role analyzer', analyzer, headingLevel) +
      section('jobs', 'Daily job source slots', jobs, headingLevel) +
      section('linkedin', 'LinkedIn draft approval queue', social + (signedIn ? save('draft', { state: 'draft' }) + save('draft', { state: 'review' }).replace(hosted ? 'Save to invite-only account' : 'Save to local account', 'Approve saved draft') : ''), headingLevel);
  }

  function astrology() {
    const profileKey = query.get('profile') || 'delhi';
    const profile = pick(chartProfiles, profileKey);
    const division = query.get('chart') === 'd9' ? 9 : 1;
    const quarterly = query.get('period') === 'quarter';
    if (!profile) return '<p role="alert">Unknown synthetic profile. <a class="underlink" href="/astrology/workspace">Choose a sample</a>.</p>';
    const placements = demoPlacements(profile, division);
    const summary = `<dl class="key-values">
      <div><dt>Sample profile</dt><dd>${esc(profile.name)}</dd></div>
      <div><dt>DOB and local time</dt><dd>${profile.date} ${profile.time}</dd></div>
      <div><dt>Place resolution</dt><dd>${profile.zone}, ${profile.coords}</dd></div>
      <div><dt>UTC</dt><dd>${profile.utc}</dd></div>
      </dl><p>Time zone and coordinates come from a fixed place lookup. The angles are illustrative fixtures. D9 multiplies fixture angles by nine modulo 360 and uses whole-sign counting from the transformed ascendant. No verified ephemeris generated these results.</p>`;
    const indicators = demoChartIndicators(profile);
    const chart = `<h3>D${division} · ${division === 1 ? 'Kundli' : 'Navamsa'}</h3>
      <table class="placements"><thead><tr><th scope="col">Planet</th><th scope="col">Sign</th><th scope="col">House</th><th scope="col">Degree</th></tr></thead>
      <tbody>${placements.map(({ planet, sign, house, degree }) => `<tr><th scope="row">${planet}</th><td>${sign}</td><td>${house}</td><td>${degree}°</td></tr>`).join('')}</tbody></table>
      <h3>Raj Yoga and strength</h3><p>Illustrative D1 conjunction rule: check whether distinct rulers of angular houses (1, 4, 7, 10) and trinal houses (5, 9) share a sign. ${esc(indicators.candidates.join('; ') || 'No candidate in this fixture.')}</p>
      <p>Illustrative positional strength factor: planets in angular houses. ${esc(indicators.angular.join(', ') || 'None in this fixture')}. A verified full strength score and Raj Yoga interpretation are unavailable.</p>`;
    const now = new Date();
    const span = quarterly ? 3 : 6;
    const anchorMonth = Math.floor(now.getUTCMonth() / span) * span;
    if (inline) {
      const windows = [0, span, span * 2].map((months, i) => {
        const start = new Date(Date.UTC(now.getUTCFullYear(), anchorMonth + months));
        const end = new Date(Date.UTC(now.getUTCFullYear(), anchorMonth + months + span - 1));
        const action = ['Review the transferable evidence in the Career analyzer.', 'Choose a priority gap and plan a sample practice task.', 'Compare your evidence with the target role again.'][i];
        return `<li><strong>${start.toISOString().slice(0, 7)} to ${end.toISOString().slice(0, 7)}</strong><p>${action}</p></li>`;
      }).join('');
      const chartControls = select('Synthetic DOB profile', 'profile', Object.fromEntries(Object.entries(chartProfiles).map(([id, value]) => [id, value.name])), profileKey) +
        select('Chart', 'chart', { d1: 'D1 · Kundli', d9: 'D9 · Navamsa' }, division === 1 ? 'd1' : 'd9');
      const reportURL = esc(url('/astrology/report.pdf', { profile: profileKey, chart: 'd' + division }));
      return section('astrology-chart', 'Synthetic DOB profile and D1/D9 summary',
        filter(chartControls, ['profile', 'chart'], 'Generate demo chart', '#astrology-chart') + summary + chart, 'h3') +
        section('astrology-timing', 'Career-linked sample timing windows',
          '<p>Planning prompts from the synthetic Career demo. No astrological prediction is made. <a href="#resume">Open the inline Career analyzer</a>.</p>' +
          filter(select('Time view', 'period', { half: 'Six-month', quarter: 'Quarterly' }, quarterly ? 'quarter' : 'half'), ['period'], 'Update timing', '#astrology-timing') +
          `<ul class="sample-cards">${windows}</ul>`, 'h3') +
        section('astrology-queue', 'Sample PDF report queue',
          `<div data-report-queue data-profile="${esc(profileKey)}" data-chart="d${division}" data-lang="${esc(lang)}">
            <button type="button" data-queue="add">Queue this sample PDF</button>
            <button type="button" data-queue="clear">Clear report queue</button>
            <p role="status"></p><ul data-queue-list></ul><a href="${reportURL}">Download this sample PDF</a>
          </div>`, 'h3');
    }
    const prompts = ['Review the evidence for a choice.', 'Compare two practical options.', 'Identify a decision you can revisit.', 'Reflect on what changed.'];
    const timeline = list(Array.from({ length: 120 / span + 1 }, (_, i) => {
      const months = i * span - 60;
      const periodStart = new Date(Date.UTC(now.getUTCFullYear(), anchorMonth + months));
      const band = months < 0 ? 'Past' : months === 0 ? 'Current example' : 'Future example';
      const prompt = prompts[i % prompts.length];
      return `<strong>${periodStart.toISOString().slice(0, 7)} · ${band}</strong><p>${prompt} Reason: example prompt for this ${span}-month card. No transit or dasha was calculated.</p>`;
    }));
    if (view === 'report') return `<article class="editorial-panel product-report">
      <p class="eyebrow">TOVENZA · Decorative report · No legal stamp value</p><h2>Astrology demonstration report</h2>
      <p>Generated ${new Date().toISOString().slice(0, 10)} UTC. Source: built-in synthetic fixture.</p>
      ${summary}${chart}<p>Interpretations are traditional and illustrative. No prediction is asserted.</p>
      <p class="no-print">${button('Download approved stationery PDF', url('/astrology/report.pdf', { profile: profileKey, chart: division === 9 ? 'd9' : 'd1' }))}</p>
      ${save('report', { profile: profileKey, chart: division === 9 ? 'd9' : 'd1' })}
    </article>`;
    const houses = '<ol class="chart-houses">' + Array.from({ length: 12 }, (_, i) => {
      const occupants = placements.filter(({ house }) => house === i + 1).map(({ planet }) => planet);
      return `<li><strong>House ${i + 1}</strong><span>${esc(occupants.join(', ') || 'Empty')}</span></li>`;
    }).join('') + '</ol>';
    return '<p><a class="underlink" href="/astrology/astronomy">Open the astronomical reference check</a></p>' + section('profile', 'Saved synthetic DOB profile',
      filter(select('Synthetic profile', 'profile', Object.fromEntries(Object.entries(chartProfiles).map(([id, value]) => [id, value.name])), profileKey) +
        select('Chart', 'chart', { d1: 'D1 · Kundli', d9: 'D9 · Navamsa' }, division === 1 ? 'd1' : 'd9'),
      ['profile', 'chart'], 'Generate demo chart', '#chart') +
      summary + `<div data-product-demo="profile" data-profile="${esc(profileKey)}">
        <button type="button" class="button" data-action="save">Save sample profile for this session</button>
        <button type="button" class="button button--outline" data-action="reset">Clear saved sample</button>
        <p role="status"></p><a class="underlink" data-saved-profile hidden>Open saved sample</a>
      </div>` + save('astrology', { profile: profileKey })) + section('chart', 'Demonstration chart', houses + chart + button('Open printable sample report', url('/astrology/report', { profile: profileKey, chart: division === 9 ? 'd9' : 'd1' }))) +
      section('timeline', 'Five-year reflection timeline', `<p>Examples are grouped around the current UTC period. These cards show traditional interpretation layout and reflection examples.</p>` +
        filter(select('Time view', 'period', { half: 'Six-month', quarter: 'Quarterly' }, quarterly ? 'quarter' : 'half'), ['period'], 'Update timeline', '#timeline') + timeline);
  }

  function learning() {
    const mode = query.get('mode') === 'read' ? 'read' : 'visual';
    const depth = view.startsWith('skills/') ? view.slice('skills/'.length) : null;
    const trackKey = query.get('track') || 'skills';
    const track = pick(tracks, trackKey);
    if (!track) return '<p role="alert">Unknown learning track. <a class="underlink" href="/learning/workspace">Choose a track</a>.</p>';
    const modes = filter(select('Display mode', 'mode', { read: t('read').replace(/<[^>]+>/g, ''), visual: t('visual').replace(/<[^>]+>/g, '') }, mode), ['mode'], t('apply'), '#learning-content');
    if (inline) {
      const cards = track.levels.map(({ title, action, rubric }, i) =>
        `<li><strong>${esc(title)}</strong><p>${esc(action)}</p><p>${esc(rubric)}</p>${mode === 'visual' ? `<progress max="3" value="${i + 1}" aria-label="Pathway step ${i + 1} of 3"></progress>` : ''}</li>`).join('');
      const economics = trackKey === 'business';
      const prompt = economics ? 'A sample sale is 100 units and its direct cost is 60. What is the contribution before fixed costs?' : 'Which example gives a reviewer evidence for a work result?';
      const choices = economics ? ['40 units', '60 units'] : ['I reduced processing time by 20% in the sample report.', 'I am good at working quickly.'];
      return section('learning-content', 'Guided skill pathways', filter(
        select('Track', 'track', Object.fromEntries(Object.entries(tracks).map(([key, item]) => [key, item.label])), trackKey) +
        select('Display mode', 'mode', { read: 'Read-only', visual: 'Visual + Read' }, mode),
        ['track', 'mode'], 'Show pathway', '#learning-content') + `<ul class="sample-cards">${cards}</ul>`, 'h3') +
        section('learning-practice', 'Quick practice and local progress queue', `<div data-learning-practice data-track="${esc(trackKey)}">
          <p>${esc(prompt)}</p>
          ${choices.map((choice, i) => `<button type="button" data-practice-answer="${i}">${esc(choice)}</button>`).join(' ')}
          <p role="status"></p><button type="button" data-progress="save" disabled>Queue completed practice</button>
          <button type="button" data-progress="clear">Clear local progress</button><ul data-progress-list></ul>
        </div>`, 'h3');
    }
    if (depth) {
      const level = track.levels.find(({ slug }) => slug === depth);
      if (!level) return null;
      return section('learning-content', esc(level.title), modes + `<p>${esc(level.action)}</p>` +
        (mode === 'visual' ? '<progress max="3" value="1" aria-label="Sample progression, first of three steps"></progress>' : '') +
        `<p><strong>Check your work.</strong> ${esc(level.rubric)}</p>` + button('Back to assessment', url('/learning/workspace', { track: trackKey, mode })));
    }
    const level = query.get('level');
    const progression = { start: 0, practice: 1, review: 2 };
    const index = pick(progression, level);
    const selected = index === undefined ? undefined : track.levels[index];
    return section('learning-content', t('assessment'), filter(
      select('Track', 'track', Object.fromEntries(Object.entries(tracks).map(([key, item]) => [key, item.label])), trackKey) +
      select('Sample stage', 'level', { '': 'Choose a stage', start: 'Getting started', practice: 'Practising', review: 'Reviewing evidence' }, level) +
      select('Display mode', 'mode', { read: 'Read only', visual: 'Visual + read' }, mode),
      ['track', 'level', 'mode'], 'Show progression', '#learning-content') +
      (selected ? `<div class="editorial-panel" role="status"><h3>${esc(selected.title)}</h3><p>${esc(selected.action)}</p><p>${esc(selected.rubric)}</p>
        ${mode === 'visual' ? `<progress max="3" value="${index}" aria-label="Selected synthetic starting point"></progress>` : ''}
        <p>Sample stage ${index + 1} of 3. This reflects your selection.</p></div>` + save('learning', { track: trackKey, level }) :
        `<p role="status">${level ? 'Choose a valid sample stage.' : 'Select a stage to see a suggested next exercise.'}</p>`) +
      list(track.levels.map(({ slug, title }) => `<a class="underlink" href="${esc(url('/learning/skills/' + slug, { track: trackKey, mode }))}">${esc(title)}</a>`)));
  }
}
