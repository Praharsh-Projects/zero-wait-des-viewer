import { describe, expect, it } from 'vitest';
import manifest from '../../public/data/bundle_manifest.json';
import runs from '../../public/data/runs.json';
import summary from '../../public/data/summary.json';
import trace from '../../public/data/traces/nominal_seed01.json';
import { validateManifest, validateRuns, validateSummary, validateTrace } from './schemas.js';

describe('bundle schemas', () => {
  it('accepts the committed verified bundle', () => {
    expect(validateManifest(manifest).ok).toBe(true);
    expect(validateSummary(summary).ok).toBe(true);
    expect(validateRuns(runs).ok).toBe(true);
    expect(validateTrace(trace).ok).toBe(true);
  });

  it('rejects a wrong artifact label and a malformed trace', () => {
    expect(validateSummary({ ...summary, artifact_label: 'WRONG' }).ok).toBe(false);
    expect(validateTrace({ ...trace, policies: { ...trace.policies, R0_REACTIVE: { ...trace.policies.R0_REACTIVE, moves: [] } } }).ok).toBe(false);
  });

  it('rejects an incompatible schema version, an invalid metric, and a wrong move count', () => {
    expect(validateSummary({ ...summary, schema_version: '2.0' }).ok).toBe(false);
    expect(validateSummary({ ...summary, conditions: { ...summary.conditions, nominal: { ...summary.conditions.nominal, metrics: { ...summary.conditions.nominal.metrics, effective_moves_per_hour: { ...summary.conditions.nominal.metrics.effective_moves_per_hour, r0_mean: 'not-a-number' } } } } }).ok).toBe(false);
    expect(validateTrace({ ...trace, policies: { ...trace.policies, R1_ZERO_WAIT: { ...trace.policies.R1_ZERO_WAIT, moves: trace.policies.R1_ZERO_WAIT.moves.slice(1) } } }).ok).toBe(false);
  });
});
