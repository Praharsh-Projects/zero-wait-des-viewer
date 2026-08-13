import fs from 'node:fs/promises';
import path from 'node:path';

const sourceRoot = process.env.ZERO_WAIT_DES_ROOT;
if (!sourceRoot) throw new Error('ZERO_WAIT_DES_ROOT must point to the companion study source.');

const root = process.cwd();
const csv = await fs.readFile(path.join(sourceRoot, 'generated', 'raw_per_move.csv'), 'utf8');
const [header, ...lines] = csv.trim().split(/\r?\n/);
const fields = header.split(',');
const rows = lines.map((line) => Object.fromEntries(line.split(',').map((value, index) => [fields[index], value])));
const trace = JSON.parse(await fs.readFile(path.join(root, 'public', 'data', 'traces', 'nominal_seed01.json'), 'utf8'));
const indexes = [1, 60, 120];
const fieldsToCheck = new Map([
  ['service_order', 'n'], ['task_id', 'task'], ['vehicle_id', 'veh'], ['sts_service_start_s', 'svc_start'],
  ['sts_service_end_s', 'svc_end'], ['inter_cycle_dwell_s', 'dwell'], ['presentation_s', 'present'],
  ['common_final_handoff_s', 'handoff'], ['stage_arrival_s', 'stage_in'], ['stage_wait_s', 'stage_wait']
]);

const failures = [];
for (const policy of ['R0_REACTIVE', 'R1_ZERO_WAIT']) {
  const sourceRows = rows.filter((row) => row.condition === 'nominal' && row.seed === '1' && row.policy === policy);
  for (const order of indexes) {
    const source = sourceRows.find((row) => Number(row.service_order) === order);
    const displayed = trace.policies[policy].moves.find((move) => move.n === order);
    if (!source || !displayed) {
      failures.push(`${policy} move ${order}: missing source or display row`);
      continue;
    }
    for (const [sourceKey, displayedKey] of fieldsToCheck) {
      const raw = source[sourceKey];
      const actual = displayed[displayedKey];
      // The compact browser trace is intentionally exported at two-decimal
      // display precision; compare it to the same precision in raw source.
      const expected = raw === '' ? null : Number(Number(raw).toFixed(2));
      if (expected !== actual) failures.push(`${policy} move ${order}: ${sourceKey} ${expected} != ${actual}`);
    }
  }
}
if (failures.length) throw new Error(`Trace sample check failed:\n${failures.join('\n')}`);
console.log('Trace sample check passed: nominal seed 1, moves 1/60/120, both policies, 60 source-to-viewer field comparisons.');
