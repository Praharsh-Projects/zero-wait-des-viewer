import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

const sourceRoot = process.env.ZERO_WAIT_DES_ROOT;
if (!sourceRoot) throw new Error('ZERO_WAIT_DES_ROOT must point to the companion study source.');

const root = process.cwd();
const sourceBundle = path.join(sourceRoot, 'web_bundle');
const sourcePatterns = path.join(sourceRoot, 'claim_patterns.json');
const targetData = path.join(root, 'public', 'data');
const targetPatterns = path.join(root, 'config', 'claim_patterns.json');

await fs.access(path.join(sourceBundle, 'bundle_manifest.json'));
await fs.access(sourcePatterns);
await fs.rm(targetData, { recursive: true, force: true });
await fs.cp(sourceBundle, targetData, { recursive: true });
await fs.copyFile(sourcePatterns, targetPatterns);

const sourceHash = crypto.createHash('sha256').update(await fs.readFile(sourcePatterns)).digest('hex');
const targetHash = crypto.createHash('sha256').update(await fs.readFile(targetPatterns)).digest('hex');
if (sourceHash !== targetHash) throw new Error('Claim pattern synchronization failed.');
console.log(`Synced verified bundle and claim patterns from ${sourceRoot}.`);
