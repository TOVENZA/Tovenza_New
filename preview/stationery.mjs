import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { masterSHA256, stationeryPages } from './stationery-content.mjs';

const master = new URL('./report-templates/TOVENZA-Creative-Stamp-Paper.pdf', import.meta.url);
const binary = fileURLToPath(new URL('../data/compose-stationery', import.meta.url));
let active = 0;

export async function sendStationeryReport(req, res, query, html, limited) {
  const pages = stationeryPages(query);
  if (!pages) return html('Invalid report selection', '<section class="shell standalone"><h1>Choose a valid synthetic profile and chart.</h1></section>', 400);
  limited?.('stationery', 8);
  if (active >= 2) return html('Report export busy', '<section class="shell standalone"><h1>Try the report export again shortly.</h1></section>', 503);

  active++;
  try {
    const digest = createHash('sha256').update(await readFile(master)).digest('hex');
    if (digest !== masterSHA256) throw new Error('Stationery master differs from approved checksum');
    const data = await new Promise((resolve, reject) => {
      const process = execFile(binary, [fileURLToPath(master)], { encoding: 'buffer', timeout: 3000, maxBuffer: 2_000_000 }, (error, stdout) =>
        error ? reject(error) : resolve(stdout));
      process.stdin.on('error', () => {});
      process.stdin.end(JSON.stringify({ pages }));
    });
    res.writeHead(200, { 'Content-Type': 'application/pdf', 'Content-Disposition': 'attachment; filename="tovenza-astrology-sample.pdf"', 'Content-Length': data.length });
    res.end(req.method === 'HEAD' ? undefined : data);
    return true;
  } catch {
    return html('Report export unavailable', '<section class="shell standalone"><h1>Stationery export unavailable</h1><p>The approved master or local PDF composer could not be used. The HTML sample remains available.</p><a href="/astrology/report">Open HTML sample</a></section>', 503);
  } finally { active--; }
}
