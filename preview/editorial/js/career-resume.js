const maxFileBytes = 10 * 1024 * 1024;
const maxTextLength = 200_000;
const noText = 'No readable resume text was found. Export a text-based PDF, DOCX, or TXT and try again.';
let catalog;

function listItems(list, lines) {
  list.replaceChildren(...lines.map(text => {
    const item = document.createElement('li');
    item.textContent = text;
    return item;
  }));
}

for (const picker of document.querySelectorAll('[data-career-languages]')) {
  const search = picker.querySelector('[data-language-search]');
  const select = picker.querySelector('[data-language-select]');
  const status = picker.querySelector('[role="status"]');
  const names = new Intl.DisplayNames(['en'], { type: 'language', fallback: 'none' });
  let selected = 'en';
  try { selected = sessionStorage.getItem('tovenza:career-language') || 'en'; } catch {}
  async function show() {
    try {
      catalog ??= fetch('/career/languages.json').then(response => {
        if (!response.ok) throw new Error('Language catalog unavailable');
        return response.json();
      }).catch(error => { catalog = undefined; throw error; });
      const all = await catalog;
      const term = search.value.trim().toLocaleLowerCase();
      const rows = (term ? all.filter(([code, name]) => code.includes(term) || name.toLocaleLowerCase().includes(term) ||
        names.of(code)?.toLocaleLowerCase().includes(term)) : all).slice(0, 80);
      const current = all.find(([code]) => code === selected);
      const options = [...rows];
      if (current && !options.some(([code]) => code === selected)) options.unshift(current);
      select.replaceChildren(...options.map(([code, name]) => new Option(name + ' (' + code + ')', code)));
      select.value = selected;
      status.textContent = rows.length ? 'Select a result, or refine the search.' : 'No languages match this search.';
    } catch {
      status.textContent = 'The language catalog is unavailable. You can still analyze a resume.';
    }
  }
  search.addEventListener('focus', show);
  search.addEventListener('input', show);
  select.addEventListener('focus', show);
  select.addEventListener('change', () => {
    selected = select.value;
    try { sessionStorage.setItem('tovenza:career-language', selected); } catch {}
  });
  if (selected !== 'en') void show();
}

async function pdfText(bytes) {
  const pdf = await import('./career-pdf.mjs');
  pdf.GlobalWorkerOptions.workerSrc = new URL('./career-pdf-worker.mjs', import.meta.url).href;
  const task = pdf.getDocument({ data: bytes, isEvalSupported: false, enableXfa: false, useWasm: false, disableFontFace: true });
  try {
    const document = await task.promise;
    if (document.numPages > 40) throw new Error('Choose a resume PDF with 40 pages or fewer.');
    const pages = [];
    for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber++) {
      const page = await document.getPage(pageNumber);
      const content = await page.getTextContent();
      pages.push(content.items.map(item => item.str === undefined ? '' : item.str + (item.hasEOL ? '\n' : ' ')).join(''));
      page.cleanup();
    }
    return pages.join('\n');
  } finally {
    await task.destroy();
  }
}

async function docxText(bytes) {
  const { unzipSync } = await import('./career-zip.js');
  const files = unzipSync(bytes, { filter: entry => entry.name === 'word/document.xml' && entry.originalSize <= 2 * 1024 * 1024 });
  if (!files['word/document.xml']) throw new Error('This DOCX has no readable document body.');
  const xml = new DOMParser().parseFromString(new TextDecoder().decode(files['word/document.xml']), 'application/xml');
  if (xml.querySelector('parsererror')) throw new Error('This DOCX document could not be read.');
  const namespace = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  return Array.from(xml.getElementsByTagNameNS(namespace, 'p'), paragraph =>
    Array.from(paragraph.getElementsByTagNameNS(namespace, 't'), text => text.textContent).join('')).join('\n');
}

async function extract(file) {
  const type = file.name.split('.').at(-1).toLowerCase();
  if (!['pdf', 'docx', 'txt'].includes(type) || file.size > maxFileBytes || !file.size) {
    throw new Error('Choose a non-empty PDF, DOCX, or TXT file up to 10 MB.');
  }
  if (type === 'txt') {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const charset = bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf-16le' :
      bytes[0] === 0xfe && bytes[1] === 0xff ? 'utf-16be' : 'utf-8';
    return new TextDecoder(charset, { fatal: true }).decode(bytes);
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  return type === 'pdf' ? pdfText(bytes) : docxText(bytes);
}

const skills = {
  reporting: /\b(report(?:s|ing)?|dashboard(?:s)?|metrics|kpis?)\b/i,
  sql: /\b(sql|postgres(?:ql)?|mysql|queries| joins?)\b/i,
  requirements: /\b(requirements?|user stories|acceptance criteria|specifications?)\b/i,
  coordination: /\b(coordinat\w+|handoffs?|scheduling|cross-functional)\b/i,
  facilitation: /\b(facilitat\w+|workshops?|moderated|led meetings)\b/i
};

function summarize(text) {
  const clipped = text.slice(0, maxTextLength).replace(/\u0000/g, '');
  const lines = clipped.split(/\n+|(?<=[.!?])\s+/).map(line => line.trim()).filter(Boolean);
  if (!/\p{L}/u.test(clipped)) throw new Error(noText);
  const headings = ['experience', 'education', 'skills', 'projects', 'certifications'].filter(
    heading => lines.some(line => new RegExp('^(?:work |professional |technical )?' + heading + '\\s*[:–-]?$', 'i').test(line)));
  const quantified = lines.filter(line => /\d+(?:\.\d+)?\s*(?:%|hours?\b|days?\b|users?\b|clients?\b|teams?\b)|[$₹€£]\s*\d/i.test(line));
  const evidence = Object.fromEntries(Object.entries(skills).flatMap(([skill, pattern]) => {
    const matches = lines.filter(line => pattern.test(line));
    return matches.length ? [[skill, matches.slice(0, 2).map(line => line.slice(0, 240))]] : [];
  }));
  return { words: clipped.match(/[\p{L}\p{N}]+/gu)?.length || 0, headings, quantified, evidence };
}

for (const panel of document.querySelectorAll('[data-career-resume]')) {
  const find = name => panel.querySelector('[data-resume-' + name + ']');
  const input = find('file'), status = find('status'), output = find('analysis'), results = find('results');
  const roles = JSON.parse(panel.dataset.roles), samples = JSON.parse(panel.dataset.samples);
  let analysis, generation = 0;
  let parsing = false;
  input.addEventListener('change', async () => {
    const job = ++generation;
    const file = input.files[0];
    analysis = undefined;
    output.hidden = results.hidden = true;
    if (!file) { status.textContent = ''; return; }
    if (parsing) { status.textContent = 'Wait for the current file, then select the resume again.'; return; }
    parsing = true;
    input.disabled = true;
    status.textContent = 'Reading and analyzing the resume in this browser…';
    try {
      const resume = summarize(await extract(file));
      if (job !== generation) return;
      analysis = resume;
      find('overview').textContent = resume.words + ' words extracted. Recognized headings: ' +
        (resume.headings.join(', ') || 'none in the rubric') + '. Quantified statements: ' + resume.quantified.length + '.';
      listItems(find('evidence'), Object.entries(resume.evidence).flatMap(([skill, lines]) => lines.map(line => skill + ': ' + line)));
      output.hidden = false;
      status.textContent = 'Resume analysis complete. Choose a target role below.';
    } catch (error) {
      if (job === generation) {
        status.textContent = error.message === noText || /^(?:Choose a|This DOCX)/.test(error.message)
          ? error.message : 'The resume could not be parsed. Check that it is readable, unencrypted, and in a supported format.';
      }
    } finally {
      input.disabled = false;
      parsing = false;
    }
  });
  find('compare').addEventListener('click', () => {
    if (!analysis) return;
    const role = roles[find('role').value], sample = samples[find('sample').value];
    const list = document.createElement('ul');
    results.hidden = false;
    if (!role?.skills) { results.textContent = 'Choose a target role first.'; return; }
    const matches = role.skills.filter(skill => Object.hasOwn(analysis.evidence, skill));
    const gaps = role.skills.filter(skill => !matches.includes(skill));
    const ranked = Object.values(roles).map(item => ({
      name: item.name, score: item.skills.filter(skill => Object.hasOwn(analysis.evidence, skill)).length
    })).sort((a, b) => b.score - a.score);
    const lines = [
      role.name + ': ' + matches.length + '/' + role.skills.length + ' signals found in the text. Check the evidence in context.',
      ...matches.map(skill => skill + ': ' + analysis.evidence[skill][0]),
      ...gaps.map(skill => 'Add a concrete example of ' + skill + ' if you have one.'),
      'Next-role options to explore: ' + ranked.map(item => item.name + ' (' + item.score + ' signals)').join(', ') + '.'
    ];
    if (sample?.evidence) lines.push('Synthetic comparison: ' + sample.name + ' shows evidence for ' + Object.keys(sample.evidence).join(', ') + '.');
    listItems(list, lines);
    results.replaceChildren(list);
  });
}
