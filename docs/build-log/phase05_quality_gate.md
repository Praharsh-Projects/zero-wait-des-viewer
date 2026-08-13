# Phase 05: Quality Gate

The viewer quality command runs ESLint, the canonical claim scanner, Vitest, the production build, static bundle-size/hash validation, and the high-severity dependency audit.

At the local gate, lint passed; the claim scanner passed; 10 unit tests passed; Vite built the static viewer; all bundle hashes and budgets passed; and `npm audit --audit-level=high` reported zero vulnerabilities after test-tool updates.

The release workflow independently checks out the locked study tag, reruns the Python study/verifier/exporter, compares the regenerated bundle and canonical claim patterns byte-for-byte, then runs the viewer quality and browser suites before Pages deployment.

The trace spot check compares raw source CSV rows for nominal seed 1 at moves 1, 60, and 120 under both policies. It checks service order, task, vehicle, service timing, dwell, presentation, final-handoff, and stage values at the compact trace's stated two-decimal display precision: 60 source-to-viewer field comparisons in total.
