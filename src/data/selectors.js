export function availableSeeds(manifest, condition) {
  return manifest.traces.filter((trace) => trace.condition === condition).map((trace) => trace.seed).sort((left, right) => left - right);
}

export function traceOptions(manifest) {
  return manifest.traces.map((trace) => ({ ...trace, label: `${trace.condition} / seed ${trace.seed}` }));
}

export function fallbackMoves(trace, policy = 'R1_ZERO_WAIT') {
  return trace.policies[policy].moves.filter((move) => move.flags.includes('fallback'));
}

export function pairedMoves(trace, index) {
  return {
    r0: trace.policies.R0_REACTIVE.moves[index] ?? null,
    r1: trace.policies.R1_ZERO_WAIT.moves[index] ?? null
  };
}
