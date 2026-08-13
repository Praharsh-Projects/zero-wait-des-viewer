import { POLICIES } from './schemas.js';

export function adaptRuns(payload) {
  return payload.rows.map((row) => Object.fromEntries(payload.fields.map((field, index) => [field, row[index]])));
}

export function adaptTrace(payload) {
  return {
    ...payload,
    policies: Object.fromEntries(POLICIES.map((policy) => [policy, {
      ...payload.policies[policy],
      moves: [...payload.policies[policy].moves].sort((left, right) => left.n - right.n)
    }]))
  };
}

export function runFor(runs, condition, seed, policy) {
  return runs.find((run) => run.condition === condition && run.seed === Number(seed) && run.policy === policy) ?? null;
}

export function selectedMetric(summary, condition, metric) {
  return summary.conditions[condition]?.metrics[metric] ?? null;
}

export function traceRun(trace, policy) {
  return trace.policies[policy].run;
}
