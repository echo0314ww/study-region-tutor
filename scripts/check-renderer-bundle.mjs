import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const DEFAULT_INITIAL_JS_BUDGET = 650 * 1024;
export const DEFAULT_LAZY_JS_BUDGET = 650 * 1024;

function formatKb(bytes) {
  return `${(bytes / 1024).toFixed(1)} KiB`;
}

export function checkRendererBundle({
  root = process.cwd(),
  initialJsBudget = DEFAULT_INITIAL_JS_BUDGET,
  lazyJsBudget = DEFAULT_LAZY_JS_BUDGET
} = {}) {
  const rendererDir = resolve(root, 'out/renderer');
  const assetsDir = resolve(rendererDir, 'assets');
  const failures = [];
  const fail = (message) => failures.push(message);

  if (!existsSync(rendererDir) || !existsSync(assetsDir)) {
    fail('out/renderer is missing. Run npm run build before npm run bundle:check.');
  } else {
    const indexHtml = readFileSync(resolve(rendererDir, 'index.html'), 'utf8');
    const entryMatch = indexHtml.match(/src="\.?\/?assets\/([^"]+\.js)"/);
    const jsFiles = readdirSync(assetsDir).filter((file) => file.endsWith('.js'));
    const entryFile = entryMatch?.[1];

    if (!entryFile) {
      fail('Could not find renderer entry script in out/renderer/index.html.');
    } else {
      const entryPath = resolve(assetsDir, entryFile);
      const entrySize = existsSync(entryPath) ? statSync(entryPath).size : 0;

      if (!entrySize) {
        fail(`Renderer entry script ${entryFile} is missing.`);
      } else if (entrySize > initialJsBudget) {
        fail(`Renderer entry script ${entryFile} is ${formatKb(entrySize)}, budget is ${formatKb(initialJsBudget)}.`);
      }
    }

    for (const file of jsFiles) {
      if (file === entryFile) {
        continue;
      }

      const size = statSync(resolve(assetsDir, file)).size;
      if (size > lazyJsBudget) {
        fail(`Renderer lazy chunk ${file} is ${formatKb(size)}, budget is ${formatKb(lazyJsBudget)}.`);
      }
    }
  }

  return { failures };
}

function main() {
  const { failures } = checkRendererBundle();

  if (failures.length > 0) {
    console.error('[bundle:check] failed');
    for (const failure of failures) {
      console.error(`- ${failure}`);
    }
    process.exitCode = 1;
  } else {
    console.log(
      `[bundle:check] ok - renderer entry <= ${formatKb(DEFAULT_INITIAL_JS_BUDGET)}, lazy chunks <= ${formatKb(DEFAULT_LAZY_JS_BUDGET)}`
    );
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
