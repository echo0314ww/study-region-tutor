import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { afterEach, describe, expect, it } from 'vitest';
import { checkRendererBundle } from '../scripts/check-renderer-bundle.mjs';

const roots: string[] = [];

function createBundle(files: Record<string, number>, indexScript = 'index-entry.js'): string {
  const root = mkdtempSync(join(tmpdir(), 'study-region-bundle-'));
  const out = join(root, 'out', 'renderer');
  const assets = join(out, 'assets');

  mkdirSync(assets, { recursive: true });
  writeFileSync(join(out, 'index.html'), `<script type="module" src="./assets/${indexScript}"></script>`);

  for (const [file, size] of Object.entries(files)) {
    writeFileSync(join(assets, file), 'x'.repeat(size));
  }

  roots.push(root);
  return root;
}

afterEach(() => {
  for (const root of roots.splice(0)) {
    rmSync(root, { recursive: true, force: true });
  }
});

describe('checkRendererBundle', () => {
  it('accepts entry and lazy chunks within budget', () => {
    const root = createBundle({
      'index-entry.js': 90,
      'lazy-panel.js': 80
    });

    expect(checkRendererBundle({ root, initialJsBudget: 100, lazyJsBudget: 100 }).failures).toEqual([]);
  });

  it('reports entry chunk budget regressions', () => {
    const root = createBundle({
      'index-entry.js': 120,
      'lazy-panel.js': 80
    });

    expect(checkRendererBundle({ root, initialJsBudget: 100, lazyJsBudget: 100 }).failures[0]).toContain(
      'Renderer entry script index-entry.js'
    );
  });

  it('reports lazy chunk budget regressions', () => {
    const root = createBundle({
      'index-entry.js': 80,
      'lazy-panel.js': 120
    });

    expect(checkRendererBundle({ root, initialJsBudget: 100, lazyJsBudget: 100 }).failures[0]).toContain(
      'Renderer lazy chunk lazy-panel.js'
    );
  });
});
