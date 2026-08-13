const POINTS = {
  pool: (vehicle) => [-13 + vehicle * 2.2, 0.3, -5],
  approach: [-8, 0.3, 0],
  stage: [-3.2, 0.3, 0],
  crane: [0, 0.3, 0],
  yard: [0, 0.3, -9]
};

function addSegment(segments, start, end, phase, from, to, move) {
  if (Number.isFinite(start) && Number.isFinite(end) && end > start) segments.push({ start, end, phase, from, to, move });
}

function fillAvailability(segments, horizon, vehicle) {
  const ordered = [...segments].sort((left, right) => left.start - right.start || left.end - right.end);
  const complete = [];
  let cursor = 0;
  for (const segment of ordered) {
    if (segment.start > cursor) addSegment(complete, cursor, segment.start, 'AVAILABLE', POINTS.pool(vehicle), POINTS.pool(vehicle), null);
    if (segment.start < cursor) throw new Error(`Overlapping vehicle intervals for vehicle ${vehicle}`);
    complete.push(segment);
    cursor = segment.end;
  }
  if (cursor < horizon) addSegment(complete, cursor, horizon, 'AVAILABLE', POINTS.pool(vehicle), POINTS.pool(vehicle), null);
  return complete;
}

function moveSegments(move, policy) {
  const handoffStart = move.svc_start - move.handoff;
  const segments = [];
  if (policy === 'R0_REACTIVE') {
    addSegment(segments, move.demand, handoffStart, 'PRESENTING', POINTS.approach, POINTS.crane, move);
  } else if (move.approach !== null && move.stage_in !== null) {
    addSegment(segments, move.approach, move.stage_in, 'POSITIONING_STAGE', POINTS.approach, POINTS.stage, move);
    addSegment(segments, move.stage_in, handoffStart, 'STAGED', POINTS.stage, POINTS.stage, move);
  } else {
    addSegment(segments, move.demand, handoffStart, 'PRESENTING', POINTS.approach, POINTS.crane, move);
  }
  // The DES records the vehicle's final handoff ending at `svc_start`.  The
  // crane's following service interval can overlap the vehicle's loaded trip
  // to the yard, so the vehicle must not remain drawn under the crane then.
  addSegment(segments, handoffStart, move.svc_start, 'HANDOFF', POINTS.crane, POINTS.crane, move);
  addSegment(segments, move.svc_start, move.yard_arr, 'LOADED_TRAVEL', POINTS.crane, POINTS.yard, move);
  addSegment(segments, move.yard_arr, move.yard_start, 'YARD_QUEUE', POINTS.yard, POINTS.yard, move);
  addSegment(segments, move.yard_start, move.yard_out, 'YARD_SERVICE', POINTS.yard, POINTS.yard, move);
  addSegment(segments, move.yard_out, move.veh_return, 'EMPTY_TRAVEL', POINTS.yard, POINTS.pool(move.veh), move);
  return segments;
}

export function buildVehicleTracks(trace, policy) {
  const tracks = new Map(trace.vehicles.map((vehicle) => [vehicle, []]));
  for (const move of trace.policies[policy].moves) tracks.get(move.veh).push(...moveSegments(move, policy));
  return new Map([...tracks].map(([vehicle, segments]) => [vehicle, fillAvailability(segments, trace.horizon_s, vehicle)]));
}

export function positionAt(segment, time) {
  const progress = Math.min(1, Math.max(0, (time - segment.start) / (segment.end - segment.start)));
  return segment.from.map((value, index) => value + (segment.to[index] - value) * progress);
}

function vehicleAt(segments, time) {
  const segment = segments.find((candidate) => time >= candidate.start && time <= candidate.end) ?? segments.at(-1);
  return { phase: segment.phase, position: positionAt(segment, time), move: segment.move };
}

export function craneAt(moves, time) {
  const servicing = moves.find((move) => time >= move.svc_start && time <= move.svc_end);
  if (servicing) return { phase: 'SERVICING', move: servicing, interval: [servicing.svc_start, servicing.svc_end] };
  for (let index = 1; index < moves.length; index += 1) {
    const previous = moves[index - 1];
    const next = moves[index];
    if (time >= previous.svc_end && time <= next.svc_start) return { phase: 'DWELL', move: next, interval: [previous.svc_end, next.svc_start] };
  }
  return { phase: 'IDLE_START', move: moves[0] ?? null, interval: [0, 0] };
}

export function cumulativeDwell(moves, time) {
  let dwell = 0;
  let transitions = 0;
  for (let index = 1; index < moves.length; index += 1) {
    const start = moves[index - 1].svc_end;
    const end = moves[index].svc_start;
    if (time >= end) {
      dwell += end - start;
      transitions += 1;
    } else if (time > start) {
      dwell += time - start;
      transitions += 1;
    }
  }
  return { total: dwell, mean: transitions ? dwell / transitions : 0, transitions };
}

export function sceneState(trace, policy, time, tracks = buildVehicleTracks(trace, policy)) {
  const safeTime = Math.min(trace.horizon_s, Math.max(0, time));
  const moves = trace.policies[policy].moves;
  return {
    time: safeTime,
    crane: craneAt(moves, safeTime),
    dwell: cumulativeDwell(moves, safeTime),
    vehicles: trace.vehicles.map((vehicle) => ({ vehicle, ...vehicleAt(tracks.get(vehicle), safeTime) }))
  };
}
