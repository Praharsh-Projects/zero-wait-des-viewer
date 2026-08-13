import fs from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const patternsPath = path.join(root, 'config', 'claim_patterns.json');
const source = JSON.parse(await fs.readFile(patternsPath, 'utf8'));
const patterns = source.patterns.map((value) => new RegExp(value, 'i'));
const ignored = new Set(['node_modules', 'dist', 'build', '.git', 'public']);
const allowedExtensions = new Set(['.md', '.json', '.js', '.jsx', '.ts', '.tsx', '.html', '.css', '.yml', '.yaml']);
const targets = ['README.md', 'index.html', 'package.json', 'study-source.lock.json', 'src', 'scripts', 'docs', '.github'];

function negativeContext(line, start) {
  const prefix = line.slice(Math.max(0, start - 80), start).toLowerCase();
  return ['not a ', 'not an ', 'not ', 'no native ', 'neither an ', 'neither a ', 'future native ', 'future '].some((phrase) => prefix.includes(phrase));
}

async function filesUnder(target) {
  const absolute = path.join(root, target);
  try {
    const stat = await fs.stat(absolute);
    if (stat.isFile()) return [absolute];
  } catch {
    return [];
  }
  const entries = await fs.readdir(absolute, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    if (ignored.has(entry.name)) continue;
    const nested = path.join(target, entry.name);
    if (entry.isDirectory()) files.push(...await filesUnder(nested));
    if (entry.isFile()) files.push(path.join(root, nested));
  }
  return files;
}

const files = (await Promise.all(targets.map(filesUnder))).flat();
const violations = [];
for (const file of files) {
  if (path.basename(file) === 'claim_patterns.json' || !allowedExtensions.has(path.extname(file))) continue;
  const lines = (await fs.readFile(file, 'utf8')).split(/\r?\n/);
  lines.forEach((line, index) => {
    patterns.forEach((pattern) => {
      const match = pattern.exec(line);
      if (match && !negativeContext(line, match.index)) {
        violations.push(`${path.relative(root, file)}:${index + 1}: ${match[0]}`);
      }
    });
  });
}

if (violations.length) {
  console.error('Claim-boundary violations:\n' + violations.join('\n'));
  process.exit(1);
}
console.log(`Claim-boundary scan passed across ${files.length} files.`);
