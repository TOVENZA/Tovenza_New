import { approvedHorizons } from '../src/content.mjs';
import { esc } from '../src/views.mjs';

export const horizonRoutes = new Map(approvedHorizons.map((horizon) => ['/ventures/' + horizon.slug, horizon]));

export function renderHomeComposition(template, horizon) {
  const sections = approvedHorizons.map(({ slug, name }) => {
    const current = horizon?.slug === slug ? ' aria-current="page"' : '';
    if (current && slug === 'learning-and-business') {
      return `<section class="section" id="${slug}" aria-labelledby="${slug}-h">
        <div class="horizon-note">
          <h2 id="${slug}-h">${esc(name)}</h2>
          <p>Programmes and services will be listed here once their scope is confirmed.</p>
          <a href="/ventures">All Horizons</a>
        </div>
      </section>`;
    }
    return `<section class="section" id="${slug}" aria-labelledby="${slug}-h"><h2 id="${slug}-h"><a href="/ventures/${slug}"${current}>${esc(name)}</a></h2></section>`;
  });
  const page = template.replace('<!-- approved-horizons -->', sections.join('\n    '));
  if (!horizon) return page;

  const name = esc(horizon.name);
  const workspace = horizon.slug !== 'learning-and-business';
  const target = workspace ? `/ventures/${horizon.slug}/workspace` : '#learning-and-business';
  const label = workspace ? `Explore ${name}` : 'Explore Learning &amp; Business';
  return page
    .replace('<title>TOVENZA — Built to endure</title>', `<title>${name} · TOVENZA</title>`)
    .replace('<h1 class="wordmark">', `<h1 class="wordmark" aria-label="TOVENZA · ${name}">`)
    .replace('>BUILT TO ENDURE.</p>', `>${esc(horizon.name.toUpperCase())}</p>`)
    .replace('href="/foundations.html"', `href="${target}" aria-label="${label}"`);
}

export function approvedHorizonsView() {
  return `<section class="shell narrow standalone">
    <h1>Horizons</h1>
    <nav aria-label="TOVENZA Horizons">
      <ul class="link-list">${approvedHorizons.map(({ slug, name }) =>
        `<li><a href="/ventures/${slug}"><strong>${esc(name)}</strong></a></li>`).join('')}</ul>
    </nav>
  </section>`;
}
