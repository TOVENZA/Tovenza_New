import { approvedHorizons, careerResources, diligence, findTopic, foundations, horizons, horizonBySlug, labels, products, statuses, transitions } from './content.mjs';
import { payments } from './integrations.mjs';
import release from '../package.json' with { type: 'json' };
import { handLayer } from './hand-layout.mjs';

export const esc = (value = '') => String(value ?? '').replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[char]);

const baseDescription = 'Tovenza is a founder-led institutional vision rooted in India. Beyond Business. Built to Endure.';
const legacyBrand = (className = '') => `<a class="brand ${className}" href="/" aria-label="Tovenza home"><span class="emblem" aria-hidden="true"><i></i></span><span>TOVENZA</span></a>`;
const brand = (editorial) => editorial
  ? '<a class="brand" href="/" aria-label="Tovenza home"><img src="/assets/tovenza-logo.svg" alt="" width="132" height="28"></a>'
  : legacyBrand();
const button = (text, href, variant = '') => `<a class="button ${variant}" href="${esc(href)}">${esc(text)}</a>`;
const eyebrow = (text) => `<p class="eyebrow">${esc(text)}</p>`;
const navLink = (href, text, active) => `<a href="${href}"${active ? ' aria-current="page"' : ''}>${text}</a>`;
const date = (value) => esc(String(value || '').slice(0, 10));
const status = (value) => `<span class="status status--${esc(value)}">${esc(labels[value])}</span>`;
const motionControl = () => '<button class="motion-toggle" type="button" data-motion-control hidden><span class="motion-symbol" aria-hidden="true"></span><span data-motion-label>Pause motion</span></button>';

function header(path, viewer, aperture, editorial) {
  const account = viewer ? '/account' : '/sign-in';
  return `<header class="site-head ${aperture ? 'site-head--aperture' : ''}">
  <div class="head-inner">
    ${brand(editorial)}
    ${aperture ? '' : `<nav class="nav" id="navigation" aria-label="Main">
      ${navLink('/institution', 'Institution', path === '/institution')}
      ${navLink('/ventures', editorial ? 'Horizons' : 'Ventures', path.startsWith('/ventures'))}
      ${navLink('/search', 'Search', path === '/search')}
      ${navLink('/contact', 'Contact', path === '/contact')}
    </nav><button type="button" class="menu-toggle" aria-controls="navigation" aria-expanded="false" hidden>Menu</button>`}
    ${button(viewer ? 'Account' : 'Sign In', account, 'button--thin')}
  </div></header>`;
}

function footer(editorial) {
  return `<footer class="site-foot"><div class="shell foot-inner">
    <div>${brand(editorial)}<p>Beyond Business. Built to Endure.</p></div>
    <nav aria-label="Footer"><a href="/institution">Institution</a><a href="/ventures">${editorial ? 'Horizons' : 'Ventures'}</a><a href="/contact">Contact</a><a href="/workspace">Workspace notice</a><a href="/privacy">Privacy</a><a href="/terms">Terms</a></nav>
    <div class="foot-settings"><p class="eyebrow">Rooted in India</p><p class="small"><a class="underlink" href="mailto:support.tovenza@gmail.com">support.tovenza@gmail.com</a></p>${motionControl()}</div>
  </div></footer>`;
}

export function page({ path, title, description = baseDescription, viewer, body, origin = '', index = false, aperture = false, extraScript = '', editorial = false }) {
  const fullTitle = title ? `${title} · Tovenza` : 'Tovenza · Beyond Business. Built to Endure.';
  return `<!doctype html>
<html lang="en-IN"${editorial ? ' class="editorial"' : ''}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="${editorial ? '#FAFAFA' : '#080909'}">
<title>${esc(fullTitle)}</title><meta name="description" content="${esc(description)}">
<meta name="robots" content="${index ? 'index,follow' : 'noindex,nofollow'}">
<meta property="og:type" content="website"><meta property="og:title" content="${esc(fullTitle)}"><meta property="og:description" content="${esc(description)}">
<meta name="twitter:card" content="summary_large_image">
${origin && index ? `<link rel="canonical" href="${esc(origin + path)}"><meta property="og:url" content="${esc(origin + path)}"><meta property="og:image" content="${esc(origin)}/media/aperture.jpg">` : ''}
<link rel="stylesheet" href="/style.css?v=${release.version}">
${editorial ? `<link rel="icon" type="image/svg+xml" href="/assets/tovenza-icon.svg">
<link rel="stylesheet" href="/css/tokens.css">
<link rel="stylesheet" href="/css/institution.css">
<link rel="stylesheet" href="/css/hand.css">
<link rel="stylesheet" href="/css/continuity.css">
<script type="module" src="/js/hand-ambient.js"></script>` : ''}
${aperture ? `<link rel="stylesheet" href="/story.css?v=${release.version}">
<link rel="preload" href="/media/fonts/cormorant.woff2" as="font" type="font/woff2" crossorigin>` : ''}
<script type="module" src="/main.mjs?v=${release.version}" blocking="render"></script>
${extraScript ? `<script type="module" src="${esc(extraScript)}"></script>` : ''}
</head>
<body class="${aperture ? 'aperture-page' : 'interior-page'}">
${editorial ? handLayer() : ''}
<a class="skip" href="#main">Skip to content</a>
${header(path, viewer, aperture, editorial)}
<main id="main" tabindex="-1">${body}</main>
${footer(editorial)}
</body></html>`;
}

export function apertureView() {
  return `<div class="aperture-story" data-scroll-story>
  <div class="story-motion-layer" aria-hidden="true"><canvas class="story-ribbon" width="1" height="1"></canvas></div>
  <section class="aperture" aria-label="The Aperture" data-story-aperture>
    <picture class="aperture-image">
      <source media="(max-width: 640px)" srcset="/media/aperture-sm.jpg">
      <img src="/media/aperture.jpg" width="1536" height="1024" alt="" fetchpriority="high">
    </picture>
    <canvas id="aperture-motion" class="aperture-motion" aria-hidden="true"></canvas>
    <div class="aperture-shade" aria-hidden="true"></div>
    <div class="aperture-content" data-intro>
      ${eyebrow('Global Institutional Group')}
      <h1>TOVENZA</h1>
      <span class="aperture-rule" aria-hidden="true"></span>
      <p class="aperture-tagline">Beyond Business. <em>Built to Endure.</em></p>
      ${button('Explore', '#journey', 'button--aperture')}
    </div>
    <div class="aperture-foot">
      <p><span class="foot-diamond" aria-hidden="true"></span><span>The Aperture</span></p>
      <p class="aperture-origin">Rooted in India</p>
      ${motionControl()}
    </div>
  </section>
  <section class="story-chapter story-chapter--institution" id="journey" tabindex="-1" aria-labelledby="story-institution" data-story-chapter>
    <div class="shell story-layout">
      <div class="story-copy" data-reveal>
        ${eyebrow('The Institution')}
        <h2 id="story-institution">Rooted in India.<br><em>Built to endure.</em></h2>
        <p>Four foundations shape the institution we’re building. Origin, Order, Prosperity, and Continuum.</p>
        ${button('Discover the Institution', '/institution', 'button--outline')}
      </div>
      <div class="story-stack" data-story-art aria-hidden="true">
        <figure class="story-image story-image--main">
          <img src="/media/story/institution.jpg" width="540" height="810" alt="" loading="lazy" decoding="async">
        </figure>
        <figure class="story-image story-image--rise">
          <img src="/media/story/career.jpg" width="540" height="810" alt="" loading="lazy" decoding="async">
        </figure>
        <figure class="story-image story-image--side">
          <img src="/media/story/real-estate.jpg" width="540" height="810" alt="" loading="lazy" decoding="async">
        </figure>
      </div>
    </div>
  </section>
  <section class="story-chapter story-chapter--ventures" id="story-horizons" aria-labelledby="story-ventures" data-story-chapter>
    <div class="shell story-layout">
      <div class="story-copy" data-reveal>
        ${eyebrow('Tovenza Ventures')}
        <h2 id="story-ventures">Five working<br><em>horizons.</em></h2>
        <p>Recruitment, Career, Astrology, Fashion, and Real Estate. Each has its own work and shares an institutional foundation.</p>
        ${button('Explore Ventures', '/ventures', 'button--outline')}
      </div>
      <div class="story-gallery" data-story-art aria-hidden="true">
        ${horizons.map((item) => `<figure class="story-image"><img src="/media/story/${item.slug}.jpg" width="540" height="810" alt="" loading="lazy" decoding="async"></figure>`).join('')}
      </div>
    </div>
  </section></div>`;
}

export function institutionView(editorial = false) {
  const stations = foundations.map((item) => `<li><a href="#${item.slug}"><span>${item.numeral}</span>${item.name}</a></li>`).join('');
  return `<section class="shell inner-hero institution-hero">
    <div class="intro" data-intro>
      ${eyebrow('The Institution')}
      <h1>An institution<br>with a <em>long view.</em></h1>
      <p class="lede">Rooted in India, with the ambition to build an independent institution whose work can carry across generations.</p>
      <a class="underlink" href="#meridian">The four foundations</a>
    </div>
    <figure class="image-panel institution-art" data-parallax><img src="/media/institution.jpg" width="733" height="1100" alt=""><figcaption>The Living Meridian</figcaption></figure>
  </section>
  <section class="shell meridian" id="meridian" aria-labelledby="meridian-heading" data-meridian data-chapter="origin">
    <header class="section-heading">${eyebrow('Institutional philosophy')}<h2 id="meridian-heading">The Living Meridian</h2></header>
    <div class="meridian-journey">
      <div class="meridian-rail">
        <div class="meridian-art" aria-hidden="true"><span class="meridian-orbit"></span><span class="meridian-numeral" data-meridian-numeral>I</span></div>
        <nav aria-label="The four foundations" class="meridian-nav"><ol>${stations}</ol></nav>
      </div>
      <ol class="stations">${foundations.map((item) => `<li class="station station--${item.slug}" id="${item.slug}" data-reveal data-numeral="${item.numeral}">
        <span class="station-no" aria-hidden="true">${item.numeral}</span>
        <div><h3>${item.name}</h3><p class="station-line"><em>${item.line}</em></p><p>${item.description}</p><p class="station-principle">${item.principle}</p></div>
      </li>`).join('')}</ol>
    </div>
  </section>
  <section class="institution-practice" id="in-practice" aria-labelledby="practice-heading" data-reveal>
    <div class="shell practice-inner">
      <header class="section-heading" data-reveal>
        ${eyebrow('From heritage to practice')}<h2 id="practice-heading">The institution in <em>practice.</em></h2>
        <p class="lede">The foundations inform what you can explore and do in the Tovenza workspace today.</p>
      </header>
      <ul class="practice-list">
        <li data-reveal><a href="/ventures"><strong>${editorial ? 'Three Horizons' : 'Five working horizons'}</strong><span>${editorial ? 'Career, Astrology, and Learning &amp; Business.' : 'Explore the five areas of work and their individual tools.'}</span></a></li>
        <li data-reveal><a href="/account"><strong>Enquiry tracking</strong><span>Follow your requests and status updates from your account.</span></a></li>
        <li data-reveal><a href="/workspace"><strong>Workspace scope</strong><span>See what this build supports and how workspace data is handled.</span></a></li>
      </ul>
      ${button(editorial ? 'Explore Horizons' : 'Explore Ventures', '/ventures', 'button--outline')}
    </div>
  </section>`;
}

export function venturesView() {
  const initial = horizons[0];
  return `<section class="shell ventures" data-ventures>
    <div class="section-heading ventures-heading" data-intro>${eyebrow('Tovenza Ventures')}<h1>Five <em>Horizons.</em></h1><p class="lede">Five independent areas of work, connected by one institutional foundation.</p></div>
    <div class="venture-layout">
      <ol class="venture-list">
        ${horizons.map((item, index) => `<li data-reveal><a class="venture-row" href="/ventures/${item.slug}" data-horizon="${item.slug}" data-label="${item.name}" aria-describedby="summary-${item.slug}">
          <span class="venture-no">${item.numeral}</span><span class="venture-text"><strong>${item.name}</strong><span id="summary-${item.slug}">${item.summary}</span></span>
          <span class="venture-thumb"><img src="/media/${item.slug}.jpg" width="72" height="84" alt="" loading="${index === 0 ? 'eager' : 'lazy'}"></span>
        </a></li>`).join('')}
      </ol>
      <div class="venture-stage" data-parallax><figure class="image-panel venture-art" data-venture-art data-variant="${initial.slug}">
        <div class="venture-visual"><img class="is-visible" src="/media/${initial.slug}.jpg" width="733" height="1100" alt=""><img src="/media/${initial.slug}.jpg" width="733" height="1100" alt=""></div>
        <figcaption data-venture-caption>${initial.name}</figcaption>
      </figure></div>
    </div>
  </section>`;
}

function enquiryForm(item, viewer, key) {
  const formPath = item.slug === 'general' ? '/contact' : '/ventures/' + item.slug;
  return `<section class="enquiry" id="enquiry" aria-labelledby="enquiry-heading">
    ${eyebrow('Enquiries')}
    <h2 id="enquiry-heading">${esc(item.form)}</h2>
    <p>Enquiries are recorded in this local validation workspace. Use sample information and leave out confidential or personal records.</p>
    ${viewer ? `<form class="stack-form" action="/enquiries" method="post">
      <input type="hidden" name="domain" value="${item.slug}">
      <input type="hidden" name="key" value="${esc(key)}">
      <label>Request type <select name="category">${item.actions.map((action) => `<option value="${action.value}">${esc(action.label)}</option>`).join('')}</select></label>
      ${(item.fields ?? []).map(({ key: fieldKey, label, max }) => `<label>${esc(label)} (optional) <input name="context-${fieldKey}" maxlength="${max}"></label>`).join('')}
      <label>${esc(item.detail)} <textarea name="detail" required minlength="15" maxlength="2000" rows="5" aria-describedby="detail-help"></textarea></label>
      <p id="detail-help" class="small">15–2,000 characters.</p>
      <button class="button" type="submit">Record enquiry</button>
    </form>` : button('Sign in to continue', '/sign-in?next=' + encodeURIComponent(formPath + '#enquiry'))}
  </section>`;
}

function careerContent(query, workspace) {
  const topic = query.get('topic') || '';
  const resources = careerResources.filter((item) => !topic || item.topic === topic);
  return `<section class="special-section" aria-labelledby="resources-heading" id="resources">
    <h2 id="resources-heading">Career resources</h2>
    <form class="inline-form" action="/ventures/career${workspace ? '/workspace' : ''}#resources"><label>Topic <select name="topic">
      ${options(['', ...careerResources.map((item) => item.topic)], topic, (value) => value || 'All topics')}</select></label>
      <button class="button button--outline" type="submit">Apply filter</button>
    </form>
    <ul class="link-list">${resources.map((item) => `<li><a href="/ventures/career/resources/${item.slug}"><strong>${esc(item.name)}</strong><span>${esc(item.description)}</span></a></li>`).join('')}</ul>
    ${resources.length ? '' : '<p>No resources match this topic.</p>'}
  </section>`;
}

function fashionContent(query) {
  const category = query.get('category') || '';
  const term = (query.get('q') || '').trim().slice(0, 100);
  const list = products.filter((item) => (!category || item.category === category) &&
    [item.name, item.material, item.category, item.tone].join(' ').toLowerCase().includes(term.toLowerCase()));
  return `<section class="special-section" id="collection" data-catalogue="${esc(JSON.stringify(Object.fromEntries(products.map((item) => [item.slug, item.name]))))}" aria-labelledby="collection-heading">
    ${eyebrow('Sample design studies')}
    <h2 id="collection-heading">The material collection</h2>
    <p>Explore sample designs. This collection has no live inventory or checkout.</p>
    <form class="inline-form" action="/ventures/fashion#collection">
      <label>Search designs <input type="search" name="q" value="${esc(term)}" maxlength="100"></label>
      <label>Category <select name="category">${options(['', ...new Set(products.map((item) => item.category))], category, (value) => value || 'All categories')}</select></label>
      <button class="button button--outline" type="submit">Apply filters</button>
    </form>
    ${list.length ? '' : '<p>No designs match these filters.</p>'}
    <ul class="catalogue">${list.map((item) => `<li class="catalogue-item">
      <span class="swatch swatch--${item.slug}" aria-hidden="true"></span>
      <a href="/ventures/fashion/collection/${item.slug}"><strong>${esc(item.name)}</strong><span>${esc(item.material)} · ${esc(item.category)}</span></a>
      <button class="quiet-button" data-save="${item.slug}" type="button" aria-pressed="false" hidden>Save</button>
    </li>`).join('')}</ul>
    <div id="shortlist" class="shortlist" hidden><h3>Your shortlist</h3><p id="shortlist-status" role="status"></p><ul id="shortlist-items" class="link-list"></ul><a class="underlink" id="compare-link" hidden href="/ventures/fashion/compare">Compare saved designs</a></div>
  </section>`;
}

function propertyContent() {
  return `<section class="special-section" id="checklist" aria-labelledby="checklist-heading">
    <h2 id="checklist-heading">Due diligence checklist</h2>
    <p>Selections stay in this browser session. Use this worksheet to track research questions.</p>
    <ul class="checklist">${diligence.map(([key, title, detail]) => `<li><label>
      <input type="checkbox" value="${key}" data-diligence><span><strong>${esc(title)}</strong><small>${esc(detail)}</small></span>
    </label></li>`).join('')}</ul><p id="diligence-progress" class="small" role="status"></p>
  </section>`;
}

export function horizonView(item, query, viewer, key, calculationAvailable, workspace = false) {
  const special = {
    career: () => careerContent(query, workspace),
    astrology: () => `<section class="special-section"><h2>D1 chart workspace</h2>
      <p>${calculationAvailable ? 'Calculate a sidereal D1 chart and view the positions used to build it.' : 'Calculation is unavailable in this workspace until a verified local ephemeris is configured.'}</p>
      ${calculationAvailable || workspace ? button(workspace ? 'View the chart method' : 'Open the chart workspace', '/ventures/astrology/chart', 'button--outline') : ''}</section>`,
    fashion: () => fashionContent(query),
    'real-estate': propertyContent
  }[item.slug];
  return `<section class="horizon horizon--${item.slug}">
    <div class="shell inner-hero horizon-hero">
      <div class="intro" data-intro><a class="underlink crumb" href="${workspace ? '/ventures/' + item.slug : '/ventures'}">${workspace ? esc(item.name) : 'Tovenza Ventures'}</a>
        ${eyebrow(item.name)}<h1>${esc(item.headline)}</h1><p class="lede">${esc(item.summary)}</p>
        ${workspace && item.slug === 'career' ? button('Explore career resources', '#resources', 'button--outline') : button('Explore the workflow', '#approach', 'button--outline')}
      </div>
      <figure class="image-panel horizon-art" data-horizon-cover="${item.slug}" data-parallax><img src="/media/${item.slug}.jpg" width="733" height="1100" alt="" fetchpriority="high"><figcaption>${esc(item.name)}</figcaption></figure>
    </div>
  </section>
  <section class="shell horizon-body" id="approach">
    <div class="section-heading"><h2>The approach</h2></div>
    <ol class="workflow-steps">${item.sections.map(([title, description], index) => `<li data-reveal><span class="step-no">0${index + 1}</span><div><h3>${esc(title)}</h3><p>${esc(description)}</p></div></li>`).join('')}</ol>
    ${special ? special() : ''}
    ${workspace ? '<section class="enquiry" aria-labelledby="enquiry-heading"><h2 id="enquiry-heading">Enquiries</h2><p>Enquiries are unavailable in this read-only preview.</p></section>' : enquiryForm(item, viewer, key)}
    <a class="underlink" href="/ventures">${workspace ? 'All Horizons' : 'All five horizons'}</a>
  </section>`;
}

export function chartView(fields = {}, chart = null, error = '') {
  return `<section class="shell standalone"><a class="underlink crumb" href="/ventures/astrology">Astrology</a>
    <h1>D1 chart workspace</h1>
    <p class="lede">Sidereal Lahiri, whole sign houses, and the mean lunar node. Swiss Ephemeris calculates the positions using its Moshier model. The result is a traditional chart without interpretation or timing predictions.</p>
    ${error ? `<p class="error" role="alert">${esc(error)}</p>` : ''}
    <p class="small">Enter a UTC time and sample coordinates. The inputs and chart are not stored.</p>
    <form class="stack-form chart-form" action="/ventures/astrology/chart" method="post">
      <label>Date <input name="date" type="date" min="1900-01-01" max="2099-12-31" required value="${esc(fields.date)}"></label>
      <label>UTC time <input name="time" type="time" required value="${esc(fields.time)}"></label>
      <label>Latitude (between −65 and 65) <input name="latitude" type="number" step="0.0001" min="-65" max="65" required value="${esc(fields.latitude)}"></label>
      <label>Longitude (between −180 and 180) <input name="longitude" type="number" step="0.0001" min="-180" max="180" required value="${esc(fields.longitude)}"></label>
      <button class="button" type="submit">Calculate chart</button>
    </form>
    <a class="underlink" href="/ventures/astrology/chart?sample=1">Fill the form with sample values</a>
    ${chart ? `<section class="special-section" aria-labelledby="chart-result">
      <h2 id="chart-result">D1 whole sign chart</h2>
      <ol class="chart-houses">${chart.houses.map((item) => `<li><span class="eyebrow">House ${item.house}</span><strong>${esc(item.sign)}</strong><span>${esc(item.bodies.join(' · ') || '—')}</span></li>`).join('')}</ol>
      <h3>Sidereal positions</h3>
      <table class="placements"><thead><tr><th scope="col">Point</th><th scope="col">Sign</th><th scope="col">Degrees</th><th scope="col">House</th></tr></thead>
      <tbody>${chart.placements.map((item) => `<tr><th scope="row">${esc(item.name)}</th><td>${esc(item.sign)}</td><td>${item.longitude.toFixed(4)}°</td><td>${item.house}</td></tr>`).join('')}</tbody></table>
    </section>` : ''}
  </section>`;
}

export function readingView(kicker, title, paragraphs, backHref, backText) {
  return `<article class="shell narrow standalone">${eyebrow(kicker)}<h1>${esc(title)}</h1>${paragraphs.map((text) => `<p class="reading">${esc(text)}</p>`).join('')}${button(backText, backHref, 'button--outline')}</article>`;
}

export function productView(item) {
  return `<article class="shell narrow standalone">${eyebrow('Fashion · Sample design study')}<h1>${esc(item.name)}</h1>
    <div class="product-material swatch--${item.slug}" aria-hidden="true"></div>
    <dl class="facts"><div><dt>Category</dt><dd>${esc(item.category)}</dd></div><div><dt>Material</dt><dd>${esc(item.material)}</dd></div><div><dt>Tone</dt><dd>${esc(item.tone)}</dd></div></dl>
    <p class="reading">${esc(item.note)}</p><p>This is a sample design. It is unavailable for purchase.</p>
    <button class="button button--outline" type="button" data-save="${item.slug}" aria-pressed="false" hidden>Save</button>
    ${button('Back to collection', '/ventures/fashion#collection', 'button--outline')}
  </article>`;
}

export function compareView(items) {
  return `<section class="shell standalone">${eyebrow('Fashion · Sample design studies')}<h1>Compare designs</h1>
    ${items.length < 2 ? '<p>Save two designs from the collection to compare them.</p>' : `<div class="comparison">
      ${items.map((item) => `<article><div class="product-material swatch--${item.slug}" aria-hidden="true"></div>
        <h2><a href="/ventures/fashion/collection/${item.slug}">${esc(item.name)}</a></h2><dl class="facts"><div><dt>Category</dt><dd>${esc(item.category)}</dd></div><div><dt>Material</dt><dd>${esc(item.material)}</dd></div><div><dt>Tone</dt><dd>${esc(item.tone)}</dd></div></dl>
        <p>${esc(item.note)}</p></article>`).join('')}
    </div>`}
    ${button('Back to collection', '/ventures/fashion#collection', 'button--outline')}
  </section>`;
}

export function options(values, selected, label = (value) => value) {
  return values.map((value) => `<option value="${esc(value)}"${value === selected ? ' selected' : ''}>${esc(label(value))}</option>`).join('');
}

export function searchView(query, area, found, started, editorial = false) {
  return `<section class="shell narrow standalone">${eyebrow('Discover Tovenza')}<h1>Search</h1>
    <form action="/search" class="inline-form search-form">
      <label>Search pages and resources <input name="q" type="search" maxlength="100" value="${esc(query)}"></label>
      <label>Area <select name="area">${options(['', 'Institution', ...(editorial ? approvedHorizons : horizons).map((item) => item.name)], area, (value) => value || 'All areas')}</select></label>
      <button class="button" type="submit">Search</button>
    </form>
    ${started ? `<p role="status" class="small">${found.length ? `${found.length} ${found.length === 1 ? 'result' : 'results'}` : 'No pages match your search.'}</p>
      <ul class="link-list">${found.map((item) => `<li><a href="${esc(item.url)}"><span class="eyebrow">${esc(item.area)}</span><strong>${esc(item.name)}</strong><span>${esc(item.description)}</span></a></li>`).join('')}</ul>` :
      '<p>Search the institution, the Horizons, and their public resources.</p>'}
  </section>`;
}

export function authView(register, next, error = '', values = {}, readOnly = false, localOnly = false) {
  const title = register ? 'Create an account' : 'Sign In';
  const action = register ? '/register' : '/sign-in';
  const alternate = register ? '/sign-in' : '/register';
  return `<section class="shell narrow standalone auth-area">${eyebrow('Tovenza workspace')}<h1>${title}</h1>
    <p class="lede">${localOnly === 'hosted' ? 'Synthetic demonstration. Sign in with an invited account. Public registration is disabled.' : localOnly ? 'Sign in with a locally provisioned synthetic account. Public registration is disabled.' : 'Manage your profile and track enquiries in the local validation workspace.'}</p>
    ${error ? `<p class="error" role="alert">${esc(error)}</p>` : ''}
    ${readOnly ? '<p class="editorial-panel">Accounts are unavailable in this read-only preview.</p>' : ''}
    <form action="${action}" method="post" class="stack-form">
      <input type="hidden" name="next" value="${esc(next)}">
      ${register ? `<label>Name <input name="name" ${readOnly ? 'disabled' : 'required'} maxlength="80" autocomplete="name" value="${esc(values.name)}"></label>` : ''}
      <label>Email <input name="email" type="email" ${readOnly ? 'disabled' : 'required'} maxlength="254" autocomplete="username" value="${esc(values.email)}"></label>
      <label>Password <input name="password" type="password" ${readOnly ? 'disabled' : 'required'} maxlength="128" ${register ? 'minlength="12"' : ''} autocomplete="${register ? 'new-password' : 'current-password'}"></label>
      ${register && !readOnly ? '<p class="small">Use a unique test password of at least 12 characters. This workspace does not verify email ownership.</p>' : ''}
      <button type="submit" class="button"${readOnly ? ' disabled' : ''}>${title}</button>
    </form>
    ${localOnly ? '' : `<p class="small"><a class="underlink" href="${alternate}?next=${encodeURIComponent(next)}">${register ? 'Sign in to an existing account' : 'Create a workspace account'}</a></p>`}
  </section>`;
}

export function accountView(viewer, enquiries, notifications, saved) {
  return `<section class="shell standalone account">
    ${eyebrow('Tovenza workspace')}<h1>Your account</h1>
    <div class="account-actions">${viewer.role === 'operator' ? button('Operations', '/operations', 'button--outline') : ''}
      <form action="/sign-out" method="post"><button class="button button--outline" type="submit">Sign out</button></form>
    </div>
    ${saved ? '<p class="success" role="status">Your profile was saved.</p>' : ''}
    <div class="account-grid"><section><h2>Profile</h2><p>${esc(viewer.email)}</p>
      <form class="stack-form" action="/account/profile" method="post">
        <label>Name <input name="name" required maxlength="80" autocomplete="name" value="${esc(viewer.name)}"></label>
        <label>Your professional focus <textarea name="focus" rows="3" maxlength="500">${esc(viewer.focus)}</textarea></label>
        <button type="submit" class="button">Save profile</button>
      </form></section>
      <section><h2>Notifications</h2>
        ${notifications.length ? `<ul class="link-list">${notifications.map((item) => `<li><a href="/account/enquiries/${item.enquiry_id}"><strong>${esc(item.summary)}</strong><span>${date(item.created_at)}${item.read_at ? '' : ' · Unread'}</span></a></li>`).join('')}</ul>` :
        '<p>There are no notifications yet.</p>'}
        ${notifications.some((item) => !item.read_at) ? '<form action="/account/notifications/read" method="post"><button class="button button--outline" type="submit">Mark all as read</button></form>' : ''}
      </section>
    </div>
    <section class="special-section"><h2>Enquiries</h2>
      ${enquiries.length ? enquiryList(enquiries, '/account/enquiries/') : '<p>No enquiries recorded. <a class="underlink" href="/ventures">Explore the Horizons</a></p>'}
    </section>
  </section>`;
}

function enquiryList(items, prefix) {
  return `<ul class="link-list">${items.map((item) => `<li><a class="line-item" href="${prefix}${item.id}"><div><strong>${esc(categoryName(item))}</strong>
    <span>${esc(findTopic(item.domain)?.name ?? item.domain)} · ${date(item.created_at)}${item.owner_name ? ' · ' + esc(item.owner_name) : ''}</span></div>${status(item.status)}</a></li>`).join('')}</ul>`;
}

function categoryName(item) {
  return findTopic(item.domain)?.actions.find(({ value }) => value === item.category)?.label ?? item.category;
}

export function enquiryView(item, operator, message = '') {
  const values = JSON.parse(item.structured);
  const facts = (findTopic(item.domain)?.fields ?? []).filter(({ key }) => values[key]);
  return `<article class="shell narrow standalone">
    ${eyebrow(operator ? 'Operations · Enquiry' : 'Your account · Enquiry')}
    <h1>${esc(categoryName(item))}</h1>
    ${message ? `<p class="success" role="status">${esc(message)}</p>` : ''}
    <p>${status(item.status)} <span class="small">Recorded ${date(item.created_at)}</span></p>
    ${operator ? `<p>Submitted by ${esc(item.owner_name)}</p>` : ''}
    ${facts.length ? `<dl class="facts">${facts.map(({ key, label }) => `<div><dt>${esc(label)}</dt><dd>${esc(values[key])}</dd></div>`).join('')}</dl>` : ''}
    <p class="reading pre-line">${esc(item.detail)}</p>
    <p class="small">Reference ${esc(item.id)}</p>
    ${operator && transitions[item.status].length ? `<form class="inline-form" action="/operations/enquiries/${item.id}/status" method="post">
      <input type="hidden" name="version" value="${item.version}">
      <label>Change status <select name="status" required>${options(['', ...transitions[item.status]], '', (value) => labels[value] || 'Choose status')}</select></label>
      <button class="button" type="submit">Update enquiry</button>
    </form>` : ''}
    ${button(operator ? 'Back to operations' : 'Back to account', operator ? '/operations' : '/account', 'button--outline')}
  </article>`;
}

export function operationsView(queue, domain, selectedStatus, notes, events, counts, analytics, editorial = false) {
  const availableHorizons = editorial ? approvedHorizons : horizons;
  return `<section class="shell standalone operations">
    ${eyebrow('Operator access')}<h1>Operations</h1>
    <nav class="section-nav" aria-label="Operations sections"><a href="#queue">Enquiries</a><a href="#notes">Content</a><a href="#evidence">Audit evidence</a></nav>
    <section id="queue" class="special-section"><h2>Enquiry queue</h2>
      <form action="/operations#queue" class="inline-form">
        <label>Horizon <select name="domain">${options(['', 'general', ...availableHorizons.map((item) => item.slug)], domain, (value) => (availableHorizons.find(({ slug }) => slug === value)?.name || findTopic(value)?.name || 'All horizons'))}</select></label>
        <label>Status <select name="status">${options(['', ...statuses], selectedStatus, (value) => labels[value] || 'All statuses')}</select></label>
        <button class="button" type="submit">Apply filters</button>
      </form>
      ${queue.length ? enquiryList(queue, '/operations/enquiries/') : '<p>No enquiries match these filters.</p>'}
    </section>
    <section id="notes" class="special-section"><h2>Institutional notes</h2>
      ${button('Create a note', '/operations/notes/new', 'button--outline')}
      ${notes.length ? `<ul class="link-list">${notes.map((item) => `<li><a href="/operations/notes/${esc(item.slug)}"><strong>${esc(item.title)}</strong><span>${esc(item.state)} · ${date(item.updated_at)}</span></a></li>`).join('')}</ul>` : '<p>No notes have been created.</p>'}
    </section>
    <section id="evidence" class="special-section"><h2>Audit evidence</h2>
      <p>Financial integration is ${esc(payments.mode)}.</p>
      <div class="account-grid"><section><h3>Notification events</h3>
      ${counts.length ? `<dl class="key-values">${counts.map((item) => `<div><dt>${esc(item.state)}</dt><dd>${item.total}</dd></div>`).join('')}</dl>` : '<p>No events recorded.</p>'}
      </section><section><h3>Page views · Last 30 days</h3>
      ${analytics.length ? `<dl class="key-values">${analytics.map((item) => `<div><dt>${esc(item.path)}</dt><dd>${item.total}</dd></div>`).join('')}</dl>` : '<p>No page views recorded.</p>'}</section></div>
      <h3>Recent activity</h3>
      ${events.length ? `<ul class="link-list audit-list">${events.map((item) => `<li><strong>${esc(item.event)}</strong><span>${esc(item.created_at)} UTC · Actor ${esc(item.actor_id || 'local operator CLI')}${item.target ? ' · Target ' + esc(item.target) : ''}</span></li>`).join('')}</ul>` : '<p>No audit events recorded.</p>'}
    </section>
  </section>`;
}

export function noteForm(note, creating) {
  return `<section class="shell narrow standalone">${eyebrow('Operations · Content')}<h1>${creating ? 'Create a note' : 'Edit note'}</h1>
    <p>Published notes can be found in workspace search.</p>
    <form class="stack-form" action="/operations/notes/${creating ? 'new' : esc(note.slug)}" method="post">
      ${creating ? '<label>URL name <input name="slug" pattern="[a-z0-9]+(?:-[a-z0-9]+)*" maxlength="64" required aria-describedby="slug-help"></label><p id="slug-help" class="small">Use lowercase letters, digits, and hyphens.</p>' : `<input type="hidden" name="version" value="${note.version}">`}
      <label>Title <input name="title" required maxlength="110" value="${esc(note.title)}"></label>
      <label>Note <textarea name="body" rows="8" required minlength="10" maxlength="6000">${esc(note.body)}</textarea></label>
      <label>Visibility <select name="state">${options(['draft', 'published'], note.state || 'draft')}</select></label>
      <button class="button" type="submit">Save note</button>
    </form>
    ${note.state === 'published' ? button('View published note', '/notes/' + note.slug, 'button--outline') : ''}
  </section>`;
}

export function workspaceView(editorial = false) {
  if (editorial) return readingView('Workspace notice', 'A local institutional workspace.', [
    'This read-only preview covers Career, Astrology, and Learning & Business.',
    'Account creation and submissions are disabled. The engineering dashboard uses synthetic records for review.'
  ], '/privacy', 'Read Privacy Notice');
  return readingView('Workspace notice', 'A local institutional workspace.', [
    'Tovenza is an institutional project in development. Use sample information to validate the workspace.',
    'Accounts, profiles, enquiries, and internal notifications are stored locally. Aggregate page counts omit account identifiers, search terms, and IP addresses. Saved design studies and checklist selections stay in browser session storage for this session, while your motion preference stays in local browser storage on this device.',
    'The workspace has no live commerce, financial services, property listings, or automated astrology calculations. A recorded enquiry creates a local record for testing and does not guarantee a response. See the Privacy Notice and Terms of Use for full data-handling and DPDP Act details.'
  ], '/privacy', 'Read Privacy Notice');
}

function legalArticle(kicker, title, intro, sections, backHref, backText) {
  return `<article class="shell narrow standalone">${eyebrow(kicker)}<h1>${esc(title)}</h1><p class="reading">${esc(intro)}</p>${sections.map(([heading, paragraphs]) => `<section class="special-section"><h2>${esc(heading)}</h2>${paragraphs.map((text) => `<p class="reading">${esc(text)}</p>`).join('')}</section>`).join('')}${button(backText, backHref, 'button--outline')}</article>`;
}

export function privacyView(editorial = false) {
  if (editorial === 'hosted') return legalArticle('DPDP Privacy Notice', 'Privacy Notice.',
    'The Tovenza workspace offers synthetic demonstrations and invite-only accounts.',
    [
      ['Accounts and saved samples', [
        'Supabase processes invited-account credentials and stores the synthetic selections you choose to save. A secure, HttpOnly session cookie maintains sign-in. Your saved selections are scoped to your account.',
        'Export or delete your saved samples from your account. Use the supplied samples and avoid submitting personal or third-party information into demonstrations.'
      ]],
      ['Privacy contact', [
        'For access, correction, erasure, consent withdrawal, or grievance requests, contact the Tovenza Grievance Officer at support.tovenza@gmail.com.'
      ]]
    ], '/terms', 'Read Terms of Use');
  return legalArticle('DPDP Privacy Notice', 'Local-processing privacy notice.',
    'Tovenza is a founder-led institutional workspace rooted in India. This notice describes how personal data is processed under the Digital Personal Data Protection Act, 2023 (DPDP Act) in this local validation and hosted preview environment.',
    [
      ['Data Fiduciary and Grievance Officer', [
        'Tovenza acts as the Data Fiduciary for data submitted through this workspace.',
        'For any privacy questions, consent withdrawal, or Data Principal grievances under the DPDP Act, contact the designated Grievance Officer at support.tovenza@gmail.com.'
      ]],
      ['Personal data processed and purposes', [
        'Accounts and authentication: When you register or sign in, the workspace stores your name, email address, a salted scrypt password hash, and optional professional focus to maintain your account and verify access. Session state uses a strictly necessary HttpOnly, SameSite=Strict cookie containing an opaque token whose SHA-256 digest is validated for up to 12 hours.',
        'Enquiries and internal notifications: Recorded enquiries store your selected horizon, category, optional structured context fields, and description, together with internal outbox/inbox status notifications. Please enter sample information only and omit third-party candidate records, financial details, property title documents, or birth details.',
        'Append-only audit records: Account creation, session changes, profile edits, role changes, enquiry creation, status transitions, and note publication generate timestamped internal audit entries. Passwords, session tokens, enquiry descriptions, and birth inputs are excluded from audit logs.',
        'Aggregate page counts: Optional page-view counts record only the normalized URL path and UTC calendar date, omitting IP addresses, cookies, search queries, and user identifiers.'
      ]],
      ['Transient calculations and browser storage', [
        'Astrology D1 calculations: When the optional local Swiss Ephemeris engine is enabled, date, UTC time, and coordinate inputs are processed transiently in memory and by the local subprocess. Inputs and calculated charts are not saved to the database or application logs (though local OS process inspection can briefly observe subprocess arguments while a calculation runs).',
        editorial
          ? 'Browser storage: Your motion pause preference stays in persistent browser localStorage as an accessibility setting.'
          : 'Browser storage: Fashion shortlist selections, Real Estate diligence checklist progress, and page transition state stay strictly in ephemeral browser sessionStorage and are never transmitted to third parties. Your motion pause preference (tovenza:motion-paused) stays in persistent browser localStorage as an accessibility setting.'
      ]],
      ['Local processing, retention, and third parties', [
        'No external analytics trackers, advertising networks, external messaging vendors, or payment processors are active. Financial integration is disabled in runtime configuration.',
        'In ephemeral serverless deployments, local SQLite state resets across cold starts. Sessions expire automatically after 12 hours and are revoked on sign-out or role changes.'
      ]],
      ['Your rights under the DPDP Act, 2023', [
        'You have the right to request a summary of your personal data, seek correction or erasure of personal data, withdraw consent, nominate a representative, and seek grievance redressal.',
        'You can update your profile name and focus directly on your account page. Self-service account deletion is not available in this build; all formal Data Principal access, correction, and erasure requests are fulfilled via email at support.tovenza@gmail.com.'
      ]]
    ], '/terms', 'Read Terms of Use');
}

export function termsView(editorial = false) {
  return legalArticle('Workspace Terms', 'Terms of Use.',
    'By accessing or using the Tovenza workspace, you agree to these Terms of Use for this institutional validation environment rooted in India.',
    [
      ['Validation scope and no live services', [
        'Tovenza is an institutional project in development. This workspace operates for validation and evaluation only.',
        'There is no live e-commerce, payment collection, financial service, property brokerage or listing service, or guaranteed response SLA for recorded enquiries.'
      ]],
      ['Sample data and acceptable use', [
        editorial === 'hosted' ? 'Use your invited account and the provided synthetic samples. Do not submit confidential third-party personal data, financial credentials, or regulated documents.' : 'Use sample information for accounts and enquiries, and choose a unique password of at least 12 characters. Do not submit confidential third-party personal data, financial credentials, or regulated documents.',
        'You must not attempt automated scraping, credential stuffing, rate-limit evasion, unauthorized operator access, or disruption of the service.'
      ]],
      ['Horizon-specific disclaimers', [
        `${editorial ? 'Career' : 'Recruitment and Career'}: Workflows and resource notes are informational templates only and do not constitute employment offers, placement commitments, or professional advice.`,
        editorial === 'hosted' ? 'Astrology: Sample charts and reports are illustrative and do not provide verified predictions or professional advice.' : 'Astrology: When enabled, the D1 workspace provides a mathematical calculation using Sidereal Lahiri, Moshier, and whole sign houses without interpretation, timing predictions, or advisory claims.',
        ...(!editorial ? [
          'Fashion: Listed items are editorial material studies only and are unavailable for purchase.',
        'Real Estate: The diligence checklist is a browser-session research worksheet and does not constitute legal, title, regulatory, or investment advice.'
        ] : [])
      ]],
      ['Intellectual property and open-source notices', [
        'Tovenza brand assets, copy, and artwork remain the property of Tovenza. Bundled typefaces are used under the SIL Open Font License. Optional local Swiss Ephemeris calculation is subject to its upstream vendor license.'
      ]],
      ['Limitation of liability, governing law, and legal inquiries', [
        'This workspace is provided on an "as is" validation basis without warranties of availability or fitness for a particular purpose. These Terms are governed by the laws of India.',
        'For legal inquiries or questions regarding these Terms of Use, contact support.tovenza@gmail.com.'
      ]]
    ], '/workspace', 'Back to Workspace notice');
}

export function contactView(item, viewer, key) {
  return `<section class="shell narrow standalone">${eyebrow('Tovenza')}
<h1>Contact</h1>
    <p class="lede">Record a general enquiry, or choose a horizon for a more specific workflow.</p>
    ${enquiryForm(item, viewer, key)}
  </section>`;
}

export function errorView(code, message, back = '/', backText = 'Return to the Aperture') {
  const titles = { 400: 'Check your request', 403: 'Access restricted', 404: 'Page not found', 405: 'Action unavailable', 409: 'The record has changed', 413: 'Request too large', 415: 'Unsupported request', 429: 'Please wait a moment', 500: 'Something went wrong' };
  return `<section class="shell narrow standalone">${eyebrow('Tovenza · ' + code)}
    <h1>${titles[code] || 'Request unavailable'}</h1><p class="reading">${esc(message)}</p>
    ${button(backText, back, 'button--outline')}
  </section>`;
}
