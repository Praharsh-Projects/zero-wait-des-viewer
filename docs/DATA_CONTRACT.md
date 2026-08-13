# Data Contract

The viewer reads only the versioned static JSON bundle in `public/data/`. It does not execute the Python study, calculate new quantitative outcomes, or contact an external system.

## Required boundary fields

Every payload must include:

| Field | Required value |
| --- | --- |
| `artifact_label` | `SYNTHETIC_OFFLINE_NOT_CHESSCON` |
| `schema_version` | compatible with major version `1` |
| `study_id` | `ZERO_WAIT_DES_V2_SYNTHETIC_2026_08_13` |

`bundle_manifest.json` also lists every delivered file, its byte size, SHA-256 digest, and the trace inventory. The loader validates the label and schema before a quantitative route can render, verifies fetched source bytes with Web Crypto when available, and blocks the quantitative views when a required payload cannot be loaded or validated.

## Payloads

| File | Contents | Browser use |
| --- | --- | --- |
| `bundle_manifest.json` | export version, file hashes, byte counts, selected trace paths | first request and integrity inventory |
| `summary.json` | paired means, bootstrap intervals, difference definitions, model resources, controller description, boundary text, mechanism values | overview, mechanism, analytics, method |
| `runs.json` | compact records for all 180 completed policy-condition-seed runs | analytics distribution and diagnostics |
| `traces/*.json` | two policy records for one condition/seed, with 120 ordered move event rows per policy | replication and paired comparison |

The bundle deliberately excludes raw per-move CSV/JSON, raw per-run CSV/JSON, random-tape materialization, figures, and failure record files. Those remain in the companion source repository.

## Trace invariants

Each trace must contain the two policy keys `R0_REACTIVE` and `R1_ZERO_WAIT`, exactly 120 moves under each policy, 119 dwell-denominator rows under each policy, and a positive `horizon_s`.

The replication geometry is a display adapter over event timestamps. It has no physical-distance, speed, sensor, lane, PLC, or telemetry interpretation. A vehicle's final handoff ends at `svc_start`; its subsequent loaded travel may occur while the crane's service interval continues. This prevents the display adapter from assigning one vehicle two visual locations at once.

## Source lock

`study-source.lock.json` records the intended companion repository, immutable release tag, commit, study ID, artifact label, supplied ZIP SHA-256, source-manifest SHA-256, and frontend-bundle SHA-256. The CI workflow regenerates an export from the locked tag and rejects any difference from committed viewer data or canonical claim patterns.
