import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const lock = JSON.parse(await fs.readFile(path.join(root, 'study-source.lock.json'), 'utf8'));
const bundleManifest = path.join(root, 'public', 'data', 'bundle_manifest.json');
const bundle = JSON.parse(await fs.readFile(bundleManifest, 'utf8'));
const hash = async (file) => crypto.createHash('sha256').update(await fs.readFile(file)).digest('hex');

if (lock.artifact_label !== bundle.artifact_label || lock.study_id !== bundle.study_id) {
  throw new Error('The source lock does not match the committed browser bundle identity.');
}
if (!lock.commit || !lock.immutable_tag || !lock.repository || !lock.source_manifest_sha256 || !lock.frontend_bundle_sha256) {
  throw new Error('The source lock is incomplete.');
}
if (await hash(bundleManifest) !== lock.frontend_bundle_sha256) {
  throw new Error('The committed browser bundle manifest does not match study-source.lock.json.');
}

const sourceRoot = process.env.ZERO_WAIT_DES_ROOT;
if (sourceRoot) {
  const sourceManifest = path.join(sourceRoot, 'SHA256_MANIFEST.csv');
  if (await hash(sourceManifest) !== lock.source_manifest_sha256) {
    throw new Error('The available companion source manifest does not match study-source.lock.json.');
  }
}
console.log(`Provenance lock passed for ${lock.study_id} at ${lock.immutable_tag}.`);
