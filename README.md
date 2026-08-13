# ZERO-WAIT DES Research Viewer

`SYNTHETIC_OFFLINE_NOT_CHESSCON`

This static viewer renders the verified outputs of the offline synthetic ZERO-WAIT discrete-event study. It is separate from the PEMA visual demonstration and does not claim a terminal deployment, field outcome, native simulation-platform result, or operational performance.

The immutable study release is [v2.0.0-synthetic-2026-08-13](https://github.com/Praharsh-Projects/zero-wait-synthetic-des/tree/v2.0.0-synthetic-2026-08-13). Its exact identity, supplied ZIP hash, source-manifest hash, and browser-bundle hash are recorded in [`study-source.lock.json`](study-source.lock.json).

## What It Shows

- paired R0 reactive and R1 staging summaries for nominal, congestion, and disruption conditions;
- trace-backed replication playback for one condition and seed;
- a shared-clock comparison of the paired policies;
- the verified presentation-off-critical-path mechanism and its fallback behavior;
- all 180 synthetic run records, bootstrap intervals, event counts, and staged-vehicle holding trade-off;
- model scope, assumptions, and limitations.

## Run Locally

```bash
npm install
npm run dev
```

The viewer loads the committed static bundle under `public/data/`. To regenerate it from the companion study source, set the study path and run:

```bash
ZERO_WAIT_DES_ROOT=/Users/praharshchintu/dev/ZERO_WAIT_SYNTHETIC_DES_PYTHON_DATA npm run data:sync
```

## Quality Checks

```bash
npm run lint
npm run claims
npm test
npm run build
npm run bundle:check
npm run quality
```

See [docs/DATA_CONTRACT.md](docs/DATA_CONTRACT.md), [docs/METHOD_SUMMARY.md](docs/METHOD_SUMMARY.md), and [docs/ELEMENT_CLASSIFICATION.md](docs/ELEMENT_CLASSIFICATION.md).

## Deployment

GitHub Actions regenerates the browser bundle from the immutable study tag, compares it byte-for-byte with this repository, then runs the quality and browser suites before deploying GitHub Pages. The Vite production base is `/zero-wait-des-viewer/` and routes use hashes, so no server-side rewrite is required.
