// Only fixed demo identifiers and bounded UI state are stored.
for (const panel of document.querySelectorAll('[data-product-demo]')) {
  const kind = panel.dataset.productDemo;
  const key = 'tovenza:order004:' + kind;
  const status = panel.querySelector('[role="status"]');
  const profile = panel.querySelector('[data-saved-profile]');
  const draft = panel.querySelector('[data-draft]');
  const review = panel.querySelector('[data-action="review"]');
  let state = '';
  try { state = sessionStorage.getItem(key) || ''; } catch {}
  if (!(kind === 'profile' ? ['delhi', 'london'] : ['draft', 'review']).includes(state)) state = '';

  function show() {
    if (profile) {
      profile.hidden = !state;
      const url = new URL(location.href);
      url.searchParams.set('profile', state);
      profile.href = url.href;
      status.textContent = state ? 'Synthetic profile saved for this session.' : 'No sample profile saved.';
    }
    if (draft) {
      draft.hidden = !state;
      review.disabled = state !== 'draft';
      status.textContent = state === 'review' ? 'Approved in this browser session. Publication is disabled.' :
        state === 'draft' ? 'Sample draft queued for review.' : 'Approval queue is empty.';
    }
  }
  panel.addEventListener('click', (event) => {
    const action = event.target.closest('button[data-action]')?.dataset.action;
    if (!action) return;
    if (action === 'review' && state !== 'draft') return;
    const next = action === 'reset' ? '' : action === 'save' ? panel.dataset.profile : action;
    try {
      sessionStorage.setItem(key, next);
      state = next;
      show();
    } catch { status.textContent = 'Browser storage is unavailable. The sample was not saved.'; }
  });
  show();
}

function readQueue(key, allowed) {
  try {
    const values = JSON.parse(sessionStorage.getItem(key) || '[]');
    return Array.isArray(values) ? [...new Set(values.filter(value => allowed.includes(value)))] : [];
  } catch {
    return [];
  }
}

function writeQueue(key, values, status, message) {
  try {
    sessionStorage.setItem(key, JSON.stringify(values));
    status.textContent = message;
    return true;
  } catch {
    status.textContent = 'Browser storage is unavailable. The queue was not changed.';
    return false;
  }
}

for (const panel of document.querySelectorAll('[data-report-queue]')) {
  const key = 'tovenza:reports';
  const allowed = ['delhi:d1', 'delhi:d9', 'london:d1', 'london:d9'];
  const selection = panel.dataset.profile + ':' + panel.dataset.chart;
  const status = panel.querySelector('[role="status"]');
  const list = panel.querySelector('[data-queue-list]');
  function show() {
    list.replaceChildren(...readQueue(key, allowed).map(value => {
      const [profile, chart] = value.split(':');
      const item = document.createElement('li');
      const link = document.createElement('a');
      link.href = '/astrology/report.pdf?' + new URLSearchParams({ profile, chart, lang: panel.dataset.lang || 'en' });
      link.textContent = (profile === 'delhi' ? 'Delhi' : 'London') + ' · ' + chart.toUpperCase() + ' sample PDF';
      item.append(link);
      return item;
    }));
  }
  panel.addEventListener('click', event => {
    const action = event.target.closest('[data-queue]')?.dataset.queue;
    if (!action) return;
    const next = action === 'clear' ? [] : [...new Set([...readQueue(key, allowed), selection])];
    if (writeQueue(key, next, status, action === 'clear' ? 'Report queue cleared.' : 'Sample PDF queued in this browser session.')) show();
  });
  show();
}

for (const panel of document.querySelectorAll('[data-learning-practice]')) {
  const key = 'tovenza:practice';
  const allowed = ['skills', 'business'];
  const track = panel.dataset.track;
  const status = panel.querySelector('[role="status"]');
  const list = panel.querySelector('[data-progress-list]');
  const save = panel.querySelector('[data-progress="save"]');
  let passed = false;
  function show() {
    list.replaceChildren(...readQueue(key, allowed).map(value => {
      const item = document.createElement('li');
      item.textContent = value === 'business' ? 'Business mechanics practice completed' : 'Skill gap practice completed';
      return item;
    }));
  }
  panel.addEventListener('click', event => {
    const answer = event.target.closest('[data-practice-answer]')?.dataset.practiceAnswer;
    const action = event.target.closest('[data-progress]')?.dataset.progress;
    if (answer !== undefined) {
      passed = answer === '0';
      save.disabled = !passed;
      status.textContent = passed ? (track === 'business' ? 'Correct. 100 − 60 = 40 before fixed costs.' :
        'Correct. A measurable change and a supporting example make the claim verifiable.') :
        (track === 'business' ? 'Try again. Subtract the direct cost from the sample sale.' : 'Try again. Look for a measurable result and a source.');
    }
    if (action === 'clear' || (action === 'save' && passed)) {
      const next = action === 'clear' ? [] : [...new Set([...readQueue(key, allowed), track])];
      if (writeQueue(key, next, status, action === 'clear' ? 'Local practice queue cleared.' : 'Completed practice saved in this browser session.')) show();
    }
  });
  show();
}

if (document.querySelector('[data-career-resume]')) {
  import('./career-resume.js').catch(() => {
    const status = document.querySelector('[data-resume-status]');
    status.textContent = 'Resume analysis is unavailable. Reload the page to try again.';
  });
}

if ('IntersectionObserver' in window) {
  const wheelObserver = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) target.classList.toggle('is-visible', isIntersecting);
  });
  document.querySelectorAll('.sample-chart-wheel').forEach(wheel => wheelObserver.observe(wheel));
}
