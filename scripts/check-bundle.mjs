import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const dataRoot = path.join(root, 'public', 'data');
const label = 'SYNTHETIC_OFFLINE_NOT_CHESSCON';
const budgets = new Map([
  ['summary.json', 40 * 1024],
  ['runs.json', 200 * 1024]
]);

const manifest = JSON.parse(await fs.readFile(path.join(dataRoot, 'bundle_manifest.json'), 'utf8'));
if (manifest.artifact_label !== label) throw new Error('Bundle manifest has an invalid artifact label.');

for (const file of manifest.files) {
  const absolute = path.join(dataRoot, file.path);
  const content = await fs.readFile(absolute);
  const hash = crypto.createHash('sha256').update(content).digest('hex');
  if (hash !== file.sha256) throw new Error(`Bundle hash mismatch: ${file.path}`);
  if (content.byteLength !== file.bytes) throw new Error(`Bundle size mismatch: ${file.path}`);
  const budget = budgets.get(file.path) ?? (file.path.startsWith('traces/') ? 250 * 1024 : null);
  if (budget && content.byteLength > budget) throw new Error(`Bundle budget exceeded: ${file.path}`);
}

const critical = manifest.files
  .filter((file) => ['summary.json', 'runs.json'].includes(file.path))
  .reduce((total, file) => total + file.bytes, 0);
if (critical > 300 * 1024) throw new Error('Initial data budget exceeded.');
console.log(`Bundle check passed: ${manifest.files.length} files, ${critical} eager data bytes.`);
