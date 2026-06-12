import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const binName = process.platform === 'win32' ? 'pkg.cmd' : 'pkg';
const pkgBin = path.join(root, 'node_modules', '.bin', binName);
const distDir = path.join(root, 'dist');

const cases = [
  {
    id: 'a',
    entry: 'app/app-a.mjs',
    plainOutput: 'esm-only ok',
    expectedError: 'ERR_PACKAGE_PATH_NOT_EXPORTED',
  },
  {
    id: 'b',
    entry: 'app/app-b.mjs',
    plainOutput: 'req-mjs ok',
    expectedError: 'MODULE_NOT_FOUND',
    expectedDetail: 'req-mjs/index.mjs',
  },
];

const run = (cmd, args, options = {}) =>
  spawnSync(cmd, args, {
    cwd: root,
    encoding: 'utf8',
    ...options,
  });

const fail = (message, result) => {
  console.error(message);
  if (result?.stdout) console.error(result.stdout.trim());
  if (result?.stderr) console.error(result.stderr.trim());
  process.exit(1);
};

if (!existsSync(pkgBin)) {
  fail(`Missing ${pkgBin}. Run npm install first.`);
}

rmSync(distDir, { recursive: true, force: true });
mkdirSync(distDir, { recursive: true });

for (const testCase of cases) {
  console.log(`===== case ${testCase.id}: plain node =====`);
  const plain = run(process.execPath, [testCase.entry]);
  if (plain.status !== 0) fail(`Plain node failed for case ${testCase.id}`, plain);
  if (plain.stdout.trim() !== testCase.plainOutput) {
    fail(`Unexpected plain node output for case ${testCase.id}`, plain);
  }
  console.log(plain.stdout.trim());

  console.log(`===== case ${testCase.id}: packaged =====`);
  const outputPath = path.join(distDir, `packaged-${testCase.id}`);
  const pack = run(pkgBin, ['-t', 'node22', '-o', outputPath, testCase.entry]);
  if (pack.status !== 0) fail(`pkg build failed for case ${testCase.id}`, pack);

  const packaged = run(outputPath, []);
  const combinedOutput = `${packaged.stdout}\n${packaged.stderr}`;
  if (packaged.status === 0) {
    fail(`Expected packaged case ${testCase.id} to reproduce the pkg startup crash`, packaged);
  }
  if (!combinedOutput.includes(testCase.expectedError)) {
    fail(`Packaged case ${testCase.id} did not include ${testCase.expectedError}`, packaged);
  }
  if (testCase.expectedDetail && !combinedOutput.includes(testCase.expectedDetail)) {
    fail(`Packaged case ${testCase.id} did not mention ${testCase.expectedDetail}`, packaged);
  }
  console.log(`reproduced ${testCase.expectedError}`);
}

console.log('E2E reproduced ISSUE.md for both cases.');
