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

document.querySelector('[data-print-report]')?.addEventListener('click', () => window.print());
