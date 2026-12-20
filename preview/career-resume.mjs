import { esc, options } from '../src/views.mjs';
import { profiles, roles } from './product-data.mjs';

export function careerLanguagePicker() {
  return `<div class="editorial-panel" data-career-languages>
    <label>Search languages <input type="search" data-language-search placeholder="Search by name or code" maxlength="80" autocomplete="off"></label>
    <label>Language <select data-language-select><option value="en">English</option></select></label>
    <p>Browse the ISO 639-3 catalog. The interface stays in English; role evidence matching uses an English rubric.</p>
    <p role="status"></p>
  </div>`;
}

export function careerResumePanel() {
  return `<div data-career-resume data-roles="${esc(JSON.stringify(roles))}" data-samples="${esc(JSON.stringify(profiles))}">
    <p>Choose a PDF, DOCX, or TXT resume up to 10 MB. The file is processed in this browser and is never sent to the server.</p>
    <label>Resume file <input type="file" accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain" data-resume-file></label>
    <p role="status" data-resume-status></p>
    <div data-resume-analysis hidden>
      <div class="editorial-panel"><h4>Resume analysis</h4><p data-resume-overview></p><ul data-resume-evidence></ul></div>
      <label>Target role <select data-resume-role>${options(['', ...Object.keys(roles)], '', key => roles[key]?.name || 'Choose a target role')}</select></label>
      <label>Compare with a synthetic resume <select data-resume-sample>${options(['', ...Object.keys(profiles)], '', key => profiles[key]?.name || 'No sample comparison')}</select></label>
      <button class="button" type="button" data-resume-compare>Analyze next role</button>
      <div class="editorial-panel" data-resume-results aria-live="polite" hidden></div>
    </div>
    <noscript><p>Enable JavaScript to parse a resume locally.</p></noscript>
  </div>`;
}
