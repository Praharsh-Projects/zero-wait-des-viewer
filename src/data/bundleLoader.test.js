import { readFileSync } from 'node:fs';
import { webcrypto } from 'node:crypto';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BundleHashError, BundleMissingError, TraceNotFoundError, loadManifest, loadSummary, loadTrace, resetBundleCache } from './bundleLoader.js';

const raw = (file) => readFileSync(path.join(process.cwd(), 'public', 'data', file));

function responseFor(bytes, status = 200) {
  const view = new Uint8Array(bytes);
  return { ok: status >= 200 && status < 300, status, arrayBuffer: async () => view.buffer.slice(view.byteOffset, view.byteOffset + view.byteLength) };
}

function staticFetch(url) {
  const location = String(url);
  if (location.includes('bundle_manifest')) return Promise.resolve(responseFor(raw('bundle_manifest.json')));
  if (location.includes('summary')) return Promise.resolve(responseFor(raw('summary.json')));
  if (location.includes('nominal_seed01')) return Promise.resolve(responseFor(raw('traces/nominal_seed01.json')));
  throw new Error(`Unexpected fetch ${location}`);
}

describe('bundle loader', () => {
  afterEach(() => { resetBundleCache(); vi.unstubAllGlobals(); });

  it('caches the manifest and summary requests', async () => {
    vi.stubGlobal('crypto', webcrypto);
    const fetch = vi.fn(staticFetch);
    vi.stubGlobal('fetch', fetch);
    await loadManifest();
    await loadManifest();
    await loadSummary();
    await loadSummary();
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('raises a typed missing-bundle error', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(responseFor(new Uint8Array(), 404))));
    await expect(loadManifest()).rejects.toBeInstanceOf(BundleMissingError);
  });

  it('rejects a payload whose fetched bytes do not match the manifest hash', async () => {
    vi.stubGlobal('crypto', webcrypto);
    vi.stubGlobal('fetch', vi.fn((url) => {
      if (String(url).includes('bundle_manifest')) return staticFetch(url);
      const altered = { ...JSON.parse(raw('summary.json').toString('utf8')), generated_at: 'altered-for-hash-test' };
      return Promise.resolve(responseFor(new TextEncoder().encode(JSON.stringify(altered))));
    }));
    await expect(loadSummary()).rejects.toBeInstanceOf(BundleHashError);
  });

  it('supports aborting a lazy trace request and retries it cleanly', async () => {
    vi.stubGlobal('crypto', webcrypto);
    let traceAttempt = 0;
    vi.stubGlobal('fetch', vi.fn((url, { signal } = {}) => {
      if (!String(url).includes('nominal_seed01')) return staticFetch(url);
      traceAttempt += 1;
      if (traceAttempt > 1) return staticFetch(url);
      return new Promise((_, reject) => {
        if (signal.aborted) reject(new DOMException('aborted', 'AbortError'));
        else signal.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
      });
    }));
    const controller = new AbortController();
    const pending = loadTrace('nominal', 1, controller.signal);
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
    await expect(loadTrace('nominal', 1)).resolves.toMatchObject({ integrity: { verified: true } });
  });

  it('reports a typed error for a trace outside the manifest inventory', async () => {
    vi.stubGlobal('fetch', vi.fn(staticFetch));
    await expect(loadTrace('missing', 99)).rejects.toBeInstanceOf(TraceNotFoundError);
  });
});
