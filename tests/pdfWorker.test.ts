// pdf.js refuses a worker of another version, and then no CV can be read. The worker is a copy in public/, so an
// upgrade of pdfjs-dist has to replace it: cp node_modules/pdfjs-dist/build/pdf.worker.min.mjs public/

import { readFile } from 'node:fs/promises';
import { expect, test } from 'vitest';

test('public/ holds the worker of the installed pdf.js', async () => {
  const [served, installed] = await Promise.all(
    ['public/pdf.worker.min.mjs', 'node_modules/pdfjs-dist/build/pdf.worker.min.mjs']
      .map(async (path) => (await readFile(path, 'utf8')).replace(/\r\n/g, '\n')),
  );
  expect(served === installed).toBe(true);
});
