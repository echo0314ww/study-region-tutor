import { readFileSync } from 'node:fs';
import ts from 'typescript';

const files = [
  'server/proxy-server.mjs',
  'server/proxy-helpers.mjs',
  'server/ngrok-dev.mjs',
  'server/runtime-env.mjs',
  'src/shared/providerBodies.mjs',
  'scripts/sync-release-notes.mjs',
  'scripts/check-renderer-bundle.mjs',
  'scripts/check-docs.mjs',
  'scripts/check-security-boundaries.mjs',
  'scripts/check-syntax.mjs'
];

const failures = [];
const formatHost = {
  getCanonicalFileName: (fileName) => fileName,
  getCurrentDirectory: () => process.cwd(),
  getNewLine: () => '\n'
};

for (const file of files) {
  try {
    const source = readFileSync(file, 'utf8');
    const sourceFile = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);

    if (sourceFile.parseDiagnostics.length > 0) {
      failures.push(`${file}\n${ts.formatDiagnosticsWithColorAndContext(sourceFile.parseDiagnostics, formatHost)}`);
    }
  } catch (error) {
    failures.push(`${file}\n${error instanceof Error ? error.message : String(error)}`);
  }
}

if (failures.length > 0) {
  console.error('[syntax:check] failed');
  for (const failure of failures) {
    console.error(`- ${failure}`);
  }
  process.exitCode = 1;
} else {
  console.log(`[syntax:check] ok - checked ${files.length} scripts`);
}
