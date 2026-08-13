export const ARTIFACT_LABEL = 'SYNTHETIC_OFFLINE_NOT_CHESSCON';
export const SCHEMA_MAJOR = '1';
export const POLICIES = ['R0_REACTIVE', 'R1_ZERO_WAIT'];

function fail(errors) {
  return { ok: false, errors };
}

function pass(value) {
  return { ok: true, value };
}

function common(payload) {
  const errors = [];
  if (!payload || typeof payload !== 'object') errors.push(['root', 'object', typeof payload]);
  if (payload?.artifact_label !== ARTIFACT_LABEL) errors.push(['artifact_label', ARTIFACT_LABEL, payload?.artifact_label]);
  if (String(payload?.schema_version ?? '').split('.')[0] !== SCHEMA_MAJOR) errors.push(['schema_version', `major ${SCHEMA_MAJOR}`, payload?.schema_version]);
  return errors;
}

function finite(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

export function validateManifest(payload) {
  const errors = common(payload);
  if (!Array.isArray(payload?.files)) errors.push(['files', 'array', typeof payload?.files]);
  if (!Array.isArray(payload?.traces)) errors.push(['traces', 'array', typeof payload?.traces]);
  for (const trace of payload?.traces ?? []) {
    if (!trace.condition || !Number.isInteger(trace.seed) || !trace.path) errors.push(['traces[]', 'condition, integer seed, path', trace]);
  }
  return errors.length ? fail(errors) : pass(payload);
}

export function validateSummary(payload) {
  const errors = common(payload);
  for (const key of ['study_id', 'study', 'conditions', 'mechanism', 'boundary']) {
    if (!payload?.[key]) errors.push([key, 'required', payload?.[key]]);
  }
  for (const condition of Object.values(payload?.conditions ?? {})) {
    for (const metric of Object.values(condition.metrics ?? {})) {
      for (const field of ['r0_mean', 'r1_mean', 'paired_difference', 'bootstrap_lower', 'bootstrap_upper']) {
        if (!finite(metric[field])) errors.push([`metric.${field}`, 'finite number', metric[field]]);
      }
    }
  }
  return errors.length ? fail(errors) : pass(payload);
}

export function validateRuns(payload) {
  const errors = common(payload);
  if (!Array.isArray(payload?.fields) || !Array.isArray(payload?.rows)) errors.push(['runs', 'fields and rows arrays', payload]);
  for (const row of payload?.rows ?? []) {
    if (!Array.isArray(row) || row.length !== payload.fields.length) errors.push(['runs.rows[]', `array length ${payload?.fields?.length}`, row]);
  }
  return errors.length ? fail(errors) : pass(payload);
}

export function validateTrace(payload) {
  const errors = common(payload);
  if (!finite(payload?.horizon_s) || payload.horizon_s <= 0) errors.push(['horizon_s', 'positive finite number', payload?.horizon_s]);
  for (const policy of POLICIES) {
    const moves = payload?.policies?.[policy]?.moves;
    if (!Array.isArray(moves) || moves.length !== 120) {
      errors.push([`policies.${policy}.moves`, '120 moves', moves?.length]);
      continue;
    }
    if (moves.filter((move) => move.in_dwell).length !== 119) errors.push([`policies.${policy}.moves`, '119 dwell moves', moves.filter((move) => move.in_dwell).length]);
    for (const move of moves) {
      if (!Number.isInteger(move.n) || !Number.isInteger(move.task) || !Number.isInteger(move.veh)) errors.push([`policies.${policy}.move`, 'integer n/task/veh', move]);
    }
  }
  return errors.length ? fail(errors) : pass(payload);
}
