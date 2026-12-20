import { readFile } from 'node:fs/promises';

const vendorAssets = new Map([
  ['/js/career-pdf.mjs', new URL('../node_modules/pdfjs-dist/build/pdf.min.mjs', import.meta.url)],
  ['/js/career-pdf-worker.mjs', new URL('../node_modules/pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url)],
  ['/js/career-zip.js', new URL('../node_modules/fflate/esm/browser.js', import.meta.url)]
]);

export async function careerVendorAsset(path) {
  const file = vendorAssets.get(path);
  return file && readFile(file);
}
