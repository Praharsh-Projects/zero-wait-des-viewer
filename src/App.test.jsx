import { readFileSync } from 'node:fs';
import { webcrypto } from 'node:crypto';
import path from 'node:path';
import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from './App.jsx';
import { resetBundleCache } from './data/bundleLoader.js';

const raw = (file) => readFileSync(path.join(process.cwd(), 'public', 'data', file));

function responseFor(bytes) {
  const view = new Uint8Array(bytes);
  return { ok: true, status: 200, arrayBuffer: async () => view.buffer.slice(view.byteOffset, view.byteOffset + view.byteLength) };
}

describe('application boundary', () => {
  afterEach(() => { resetBundleCache(); vi.unstubAllGlobals(); window.location.hash = '#/overview'; });

  it('renders the persistent synthetic boundary and bundle-backed overview', async () => {
    vi.stubGlobal('crypto', webcrypto);
    vi.stubGlobal('fetch', vi.fn((url) => {
      const location = String(url);
      if (location.includes('bundle_manifest')) return Promise.resolve(responseFor(raw('bundle_manifest.json')));
      if (location.includes('runs.json')) return Promise.resolve(responseFor(raw('runs.json')));
      return Promise.resolve(responseFor(raw('summary.json')));
    }));
    render(<App />);
    await waitFor(() => expect(screen.getByText(/Vehicle presentation moves before the crane demand point/)).not.toBeNull());
    expect(screen.getByText(/SYNTHETIC_OFFLINE_NOT_CHESSCON/)).not.toBeNull();
  });
});
