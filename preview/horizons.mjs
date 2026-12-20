import { approvedHorizons } from '../src/content.mjs';
import { esc } from '../src/views.mjs';
import { productView } from './products.mjs';
import { renderHandBackdrop } from '../src/hand-layout.mjs';

const paths = ['/career', '/astrology', '/learning'];
const descriptions = {
  career: 'Compare your skills with a sample role and identify practical next steps.',
  astrology: 'Explore illustrative birth charts and see how a sample report is structured.',
  'learning-and-business': 'Try a guided skill pathway with short lessons and practice exercises.'
};
const landings = approvedHorizons.map((horizon, index) => ({ ...horizon, path: paths[index] }));
export const horizonRoutes = new Map(landings.map((horizon) => ['/ventures/' + horizon.slug, horizon]));
export const canonicalHorizons = new Map(landings.map((horizon) => [horizon.path, horizon]));

export function renderHomeComposition(template, horizon, query = new URLSearchParams()) {
  const sections = landings.map(({ slug, name, path }) => {
    const current = horizon?.slug === slug ? ' aria-current="page"' : '';
    if (!horizon) {
      const workspace = productView(path + '/workspace', query, false, false, true);
      return `<section class="section section--inline" id="${slug}" tabindex="-1" aria-labelledby="${slug}-h"><div class="horizon-summary"><h2 id="${slug}-h"><a href="${path}">${esc(name)}</a></h2><p>${esc(descriptions[slug])}</p></div>${workspace.body}</section>`;
    }
    return `<section class="section" id="${slug}" aria-labelledby="${slug}-h"><div class="horizon-summary"><h2 id="${slug}-h"><a href="${path}"${current}>${esc(name)}</a></h2><p>${esc(descriptions[slug])}</p></div></section>`;
  });
  const page = renderHandBackdrop(template, horizon ? 'ambient' : 'hero')
    .replace('<!-- approved-horizons -->', sections.join('\n    '))
    .replace(/<button type="button" class="noise-pill-btn signup-tab"[^>]*>(.*?)<\/button>/, (_, contents) =>
      `<a class="noise-pill-btn signup-tab" href="/sign-in">${contents.replace('>Signup<', '>Login<')}</a>`)
    .replace(/  <div id="signup-modal"[\s\S]*?(?=  <script type="module")/, '');
  if (!horizon) return page
    .replace('href="/foundations.html"', 'href="#career"')
    .replace('</body>', '  <script type="module" src="/js/product-demo.js"></script>\n</body>');

  const name = esc(horizon.name);
  return page
    .replace('<title>TOVENZA — Built to endure</title>', `<title>${name} · TOVENZA</title>`)
    .replace('<h1 class="wordmark">', `<h1 class="wordmark" aria-label="TOVENZA · ${name}">`)
    .replace('>BUILT TO ENDURE.</p>', `>${esc(horizon.name.toUpperCase())}</p>`)
    .replace('href="/foundations.html"', `href="${horizon.path}/workspace" aria-label="Explore ${name}"`);
}

export function approvedHorizonsView() {
  return `<section class="shell narrow standalone">
    <h1>Horizons</h1>
    <nav aria-label="TOVENZA Horizons">
      <ul class="link-list">${landings.map(({ path, name }) =>
        `<li><a href="${path}"><strong>${esc(name)}</strong></a></li>`).join('')}</ul>
    </nav>
  </section>`;
}
