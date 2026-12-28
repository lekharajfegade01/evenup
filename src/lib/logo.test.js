import { existsSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { LOGOS, logoFiles } from './logo.js';

const inPublic = (file) => new URL(`../../public/${file.replace('./', '')}`, import.meta.url);

it('has every file that each logo names', () => {
  for (const id of Object.keys(LOGOS)) {
    const files = Object.values(logoFiles(id));
    const icons = JSON.parse(readFileSync(inPublic(logoFiles(id).manifest))).icons.map((i) => i.src);
    for (const file of [...files, ...icons]) expect(existsSync(inPublic(file)), file).toBe(true);
  }
});
