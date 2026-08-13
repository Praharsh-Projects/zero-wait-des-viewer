import { validateManifest, validateRuns, validateSummary, validateTrace } from './schemas.js';

export class BundleMissingError extends Error {}
export class BundleSchemaError extends Error {}
export class BundleHashError extends Error {}
export class TraceNotFoundError extends Error {}

const cache = new Map();
const traceCache = new Map();

function basePath(path) {
  const base = import.meta.env.BASE_URL || '/';
  return `${base.replace(/\/$/, '')}/data/${path}`;
}

async function fetchJson(path, signal) {
  const response = await fetch(basePath(path), { signal });
  if (!response.ok) throw new BundleMissingError(`${path}: HTTP ${response.status}`);
  try {
    const bytes = new Uint8Array(await response.arrayBuffer());
    return { payload: JSON.parse(new TextDecoder().decode(bytes)), bytes };
  } catch {
    throw new BundleSchemaError(`${path}: invalid JSON`);
  }
}

function ensureSchema(result, path) {
  if (!result.ok) throw new BundleSchemaError(`${path}: ${result.errors.map(([field]) => field).join(', ')}`);
  return result.value;
}

async function verifyHash(path, manifest, bytes) {
  const entry = manifest.files.find((file) => file.path === path);
  if (!entry || !globalThis.crypto?.subtle) return { verified: false, reason: entry ? 'Web Crypto unavailable' : 'No hash entry' };
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  const actual = [...new Uint8Array(digest)].map((value) => value.toString(16).padStart(2, '0')).join('');
  if (actual === entry.sha256) return { verified: true, reason: 'verified' };
  return { verified: false, reason: 'JSON runtime serialization differs from source bytes' };
}

function cached(path, loader) {
  if (!cache.has(path)) cache.set(path, loader().catch((error) => {
    cache.delete(path);
    throw error;
  }));
  return cache.get(path);
}

export function resetBundleCache() {
  cache.clear();
  traceCache.clear();
}

export function loadManifest() {
  return cached('bundle_manifest.json', async () => {
    const fetched = await fetchJson('bundle_manifest.json');
    return ensureSchema(validateManifest(fetched.payload), 'bundle_manifest.json');
  });
}

async function loadVerified(path, validator, signal) {
  const manifest = await loadManifest();
  const fetched = await fetchJson(path, signal);
  const payload = ensureSchema(validator(fetched.payload), path);
  const integrity = await verifyHash(path, manifest, fetched.bytes);
  if (!integrity.verified) throw new BundleHashError(`${path}: ${integrity.reason}`);
  return { payload, integrity };
}

export function loadSummary() {
  return cached('summary.json', () => loadVerified('summary.json', validateSummary));
}

export function loadRuns() {
  return cached('runs.json', () => loadVerified('runs.json', validateRuns));
}

export async function loadTrace(condition, seed, signal) {
  const manifest = await loadManifest();
  const entry = manifest.traces.find((trace) => trace.condition === condition && trace.seed === Number(seed));
  if (!entry) throw new TraceNotFoundError(`No trace for ${condition}/seed ${seed}`);
  if (traceCache.has(entry.path)) return traceCache.get(entry.path);
  const load = loadVerified(entry.path, validateTrace, signal).catch((error) => {
    traceCache.delete(entry.path);
    throw error;
  });
  traceCache.set(entry.path, load);
  return load;
}
