import { describe, expect, it } from 'vitest';
import trace from '../../public/data/traces/nominal_seed01.json';
import disruption from '../../public/data/traces/disruption_seed05.json';
import summary from '../../public/data/summary.json';
import { buildVehicleTracks, craneAt, cumulativeDwell, sceneState } from './sceneState.js';

describe('trace-derived scene state', () => {
  it('is deterministic when evaluated directly at the same playhead', () => {
    const tracks = buildVehicleTracks(trace, 'R1_ZERO_WAIT');
    expect(sceneState(trace, 'R1_ZERO_WAIT', 5000, tracks)).toEqual(sceneState(trace, 'R1_ZERO_WAIT', 5000, tracks));
  });

  it('has the same state when a playhead is sampled directly or after intermediate samples', () => {
    const tracks = buildVehicleTracks(trace, 'R1_ZERO_WAIT');
    const direct = sceneState(trace, 'R1_ZERO_WAIT', 5000, tracks);
    [500, 1600, 3100, 4300, 5000].forEach((time) => sceneState(trace, 'R1_ZERO_WAIT', time, tracks));
    expect(sceneState(trace, 'R1_ZERO_WAIT', 5000, tracks)).toEqual(direct);
  });

  it('covers each vehicle horizon without gaps or overlaps', () => {
    const tracks = buildVehicleTracks(trace, 'R1_ZERO_WAIT');
    for (const segments of tracks.values()) {
      expect(segments[0].start).toBe(0);
      expect(segments.at(-1).end).toBe(trace.horizon_s);
      for (let index = 1; index < segments.length; index += 1) expect(segments[index - 1].end).toBe(segments[index].start);
    }
  });

  it('reconstructs final dwell to exported trace display precision', () => {
    for (const policy of ['R0_REACTIVE', 'R1_ZERO_WAIT']) {
      const output = cumulativeDwell(trace.policies[policy].moves, trace.horizon_s);
      expect(output.mean).toBeCloseTo(trace.policies[policy].run.inter_cycle_dwell_s_per_move, 2);
    }
  });

  it('keeps crane states exclusive and R0 free of stage-controller state', () => {
    const moves = trace.policies.R0_REACTIVE.moves;
    for (const moment of [0, 120, 4500, trace.horizon_s]) expect(['SERVICING', 'DWELL', 'IDLE_START']).toContain(craneAt(moves, moment).phase);
    expect(moves.every((move) => move.ticks === 0 && !move.flags.includes('fallback'))).toBe(true);
  });

  it('retains explicitly marked fallback moves in the disruption trace', () => {
    const fallback = disruption.policies.R1_ZERO_WAIT.moves.filter((move) => move.flags.includes('fallback'));
    expect(fallback.length).toBeGreaterThan(0);
  });

  it('marks fallback moves and retains the common final-handoff primitive for the paired seed', () => {
    const r0 = disruption.policies.R0_REACTIVE.moves;
    const fallback = disruption.policies.R1_ZERO_WAIT.moves.filter((move) => move.flags.includes('fallback'));
    expect(fallback.length).toBeGreaterThan(0);
    fallback.forEach((move) => expect(move.handoff).toBe(r0.find((candidate) => candidate.n === move.n).handoff));
  });

  it('reconstructs the paired dwell difference for the selected trace and retains mechanism values', () => {
    const r0 = cumulativeDwell(trace.policies.R0_REACTIVE.moves, trace.horizon_s).mean;
    const r1 = cumulativeDwell(trace.policies.R1_ZERO_WAIT.moves, trace.horizon_s).mean;
    expect(r0 - r1).toBeCloseTo(trace.policies.R0_REACTIVE.run.inter_cycle_dwell_s_per_move - trace.policies.R1_ZERO_WAIT.run.inter_cycle_dwell_s_per_move, 2);
    const mechanism = summary.mechanism.nominal;
    expect(mechanism.r0.presentation_s + mechanism.r0.final_handoff_s).toBeCloseTo(mechanism.r0.dwell_s, 2);
    expect(mechanism.r1_fallback.dwell_s).toBeGreaterThan(mechanism.r1_staged.dwell_s);
  });
});
