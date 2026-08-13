import React, { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ChevronLeft, ChevronRight, CirclePause, CirclePlay, Clock3, Info, RotateCcw } from 'lucide-react';
import { adaptRuns, adaptTrace, selectedMetric, traceRun } from './data/adapter.js';
import { BundleHashError, BundleMissingError, BundleSchemaError, loadManifest, loadRuns, loadSummary, loadTrace } from './data/bundleLoader.js';
import { clock, count, interval, movesPerHour, seconds, secondsPerMove } from './data/format.js';
import { availableSeeds, fallbackMoves, pairedMoves } from './data/selectors.js';
import { cumulativeDwell } from './scene/sceneState.js';

const ReplicationScene = lazy(() => import('./scene/ReplicationScene.jsx'));
const routes = ['overview', 'replication', 'compare', 'mechanism', 'analytics', 'method'];
const routeLabels = {
  overview: 'Overview', replication: 'Replication', compare: 'Paired comparison', mechanism: 'Mechanism', analytics: 'Analytics', method: 'Method'
};
const speeds = [
  { label: 'Slow', value: 15 }, { label: 'Normal', value: 60 }, { label: 'Fast', value: 180 }, { label: 'Very fast', value: 600 }
];

function currentRoute() {
  const candidate = window.location.hash.replace(/^#\/?/, '') || 'overview';
  return routes.includes(candidate) ? candidate : 'overview';
}

function useRoute() {
  const [route, setRoute] = useState(currentRoute);
  useEffect(() => {
    const update = () => setRoute(currentRoute());
    window.addEventListener('hashchange', update);
    return () => window.removeEventListener('hashchange', update);
  }, []);
  const navigate = (next) => { window.location.hash = `#/${next}`; };
  return [route, navigate];
}

function useBundle() {
  const [state, setState] = useState({ loading: true, error: null, manifest: null, summary: null, runs: null, integrity: null });
  useEffect(() => {
    let active = true;
    Promise.all([loadManifest(), loadSummary(), loadRuns()])
      .then(([manifest, summary, runs]) => {
        if (active) setState({ loading: false, error: null, manifest, summary: summary.payload, runs: adaptRuns(runs.payload), integrity: { summary: summary.integrity, runs: runs.integrity } });
      })
      .catch((error) => active && setState({ loading: false, error, manifest: null, summary: null, runs: null, integrity: null }));
    return () => { active = false; };
  }, []);
  return state;
}

function useTrace(condition, seed, enabled) {
  const [state, setState] = useState({ loading: false, error: null, trace: null, integrity: null });
  useEffect(() => {
    if (!enabled) {
      setState({ loading: false, error: null, trace: null, integrity: null });
      return undefined;
    }
    const controller = new AbortController();
    setState({ loading: true, error: null, trace: null, integrity: null });
    loadTrace(condition, seed, controller.signal)
      .then((result) => setState({ loading: false, error: null, trace: adaptTrace(result.payload), integrity: result.integrity }))
      .catch((error) => {
        if (error.name !== 'AbortError') setState({ loading: false, error, trace: null, integrity: null });
      });
    return () => controller.abort();
  }, [condition, seed, enabled]);
  return state;
}

function BoundaryBanner({ boundary }) {
  const text = boundary?.statement ?? 'Data bundle unavailable: quantitative views are blocked until a correctly labelled artifact is loaded.';
  return <div className="boundary-banner"><AlertTriangle size={17} /><span><strong>{boundary?.label ?? 'BOUNDARY ERROR'}</strong> — {text}</span></div>;
}

function Status({ label, value, tone = 'neutral' }) {
  return <div className={`status ${tone}`}><span>{label}</span><strong>{value}</strong></div>;
}

function NumberValue({ metric, value }) {
  if (metric === 'inter_cycle_dwell_s_per_move') return secondsPerMove(value);
  if (metric === 'effective_moves_per_hour') return movesPerHour(value);
  if (metric === 'completion_time_s' || metric === 'staged_vehicle_holding_s' || metric === 'yard_queue_wait_s') return seconds(value);
  return count(value);
}

function MetricCard({ title, metric, values }) {
  return <article className="metric-card">
    <span className="eyebrow">{title}</span>
    <div className="metric-pair"><div><span>Reactive</span><strong>{NumberValue({ metric, value: values.r0_mean })}</strong></div><div><span>Staging</span><strong>{NumberValue({ metric, value: values.r1_mean })}</strong></div></div>
    <p><b>Paired difference:</b> {NumberValue({ metric, value: values.paired_difference })}</p>
    <p><b>Bootstrap interval:</b> {interval(values.bootstrap_lower, values.bootstrap_upper, metric === 'effective_moves_per_hour' ? 'moves/h' : metric.includes('s') ? 's' : '')}</p>
    <small>{values.difference_definition}</small>
  </article>;
}

function Overview({ summary, condition, setCondition, integrity }) {
  const metric = selectedMetric(summary, condition, 'inter_cycle_dwell_s_per_move');
  const rate = selectedMetric(summary, condition, 'effective_moves_per_hour');
  return <section className="route-page overview-page">
    <div className="page-heading"><span className="eyebrow">Paired simulated scenario summaries</span><h1>Vehicle presentation moves before the crane demand point.</h1><p>The study compares a reactive policy with one physical stage reservation under the same synthetic random inputs for each paired seed.</p></div>
    <div className="condition-tabs" role="tablist">{Object.keys(summary.conditions).map((item) => <button key={item} className={item === condition ? 'active' : ''} onClick={() => setCondition(item)}>{item}</button>)}</div>
    <div className="metric-grid"><MetricCard title={`${condition} dwell`} metric="inter_cycle_dwell_s_per_move" values={metric} /><MetricCard title={`${condition} effective rate`} metric="effective_moves_per_hour" values={rate} /></div>
    <section className="result-strip"><Status label="Completed runs" value={count(summary.study.completed_runs)} tone="good" /><Status label="Moves per replication" value={count(summary.study.moves_per_replication)} /><Status label="Pair count" value={count(metric.pairs)} /><Status label="Bundle integrity" value={integrity.summary.verified ? 'Verified' : integrity.summary.reason} tone={integrity.summary.verified ? 'good' : 'neutral'} /></section>
    <section className="callout"><h2>Interpretation</h2><p>{summary.mechanism.nominal.explanation}</p><p>{summary.mechanism.nominal.limitations}</p></section>
  </section>;
}

function TraceControls({ trace, playhead, setPlayhead, playing, setPlaying, speed, setSpeed, moves }) {
  const selectedMove = moves.findIndex((move) => playhead >= move.svc_start && playhead <= move.svc_end);
  const moveIndex = Math.max(0, selectedMove);
  const jump = (index) => setPlayhead(moves[Math.min(moves.length - 1, Math.max(0, index))].svc_start);
  return <section className="transport" aria-label="Simulation controls">
    <div className="transport-main"><button className="icon-button" onClick={() => jump(moveIndex - 1)} aria-label="Previous move"><ChevronLeft size={18} /></button><button className="primary-button" onClick={() => setPlaying(!playing)}>{playing ? <CirclePause size={18} /> : <CirclePlay size={18} />}{playing ? 'Pause' : 'Play'}</button><button className="icon-button" onClick={() => jump(moveIndex + 1)} aria-label="Next move"><ChevronRight size={18} /></button><button className="icon-button" onClick={() => setPlayhead(0)} aria-label="Restart trace"><RotateCcw size={17} /></button><span className="clock"><Clock3 size={16} />{clock(playhead)} / {clock(trace.horizon_s)}</span></div>
    <input aria-label="Simulation time" type="range" min="0" max={trace.horizon_s} step="0.1" value={playhead} onChange={(event) => setPlayhead(Number(event.target.value))} />
    <div className="speed-buttons">{speeds.map((item) => <button key={item.label} className={item.value === speed ? 'active' : ''} onClick={() => setSpeed(item.value)}>{item.label}</button>)}</div>
  </section>;
}

function SceneLoader() {
  return <div className="scene-loading">Loading trace-backed terminal geometry…</div>;
}

function Replication({ trace, condition, seed, policy, setPolicy, playhead, setPlayhead, playing, setPlaying, speed, setSpeed }) {
  const moves = trace.policies[policy].moves;
  const dwell = cumulativeDwell(moves, playhead);
  const run = traceRun(trace, policy);
  return <section className="route-page viewer-page">
    <div className="page-heading compact"><span className="eyebrow">Replication playback</span><h1>{condition} condition, seed {seed}</h1><p>Vehicle state, crane state, and event markers are evaluated directly from recorded simulation timestamps.</p></div>
    <div className="policy-switch"><button className={policy === 'R0_REACTIVE' ? 'active' : ''} onClick={() => setPolicy('R0_REACTIVE')}>Reactive baseline</button><button className={policy === 'R1_ZERO_WAIT' ? 'active' : ''} onClick={() => setPolicy('R1_ZERO_WAIT')}>ZERO-WAIT staging</button></div>
    <div className="scene-and-stats"><Suspense fallback={<SceneLoader />}><ReplicationScene trace={trace} policy={policy} playhead={playhead} /></Suspense><aside className="scene-stats"><Status label="Recorded final dwell" value={secondsPerMove(run.inter_cycle_dwell_s_per_move)} /><Status label="Dwell to current time" value={seconds(dwell.total)} tone="warn" /><Status label="Completed transitions" value={count(dwell.transitions)} /><Status label="Fallback moves" value={count(fallbackMoves(trace).length)} tone={policy === 'R1_ZERO_WAIT' ? 'warn' : 'neutral'} /></aside></div>
    <p className="illustrative-note">Illustrative terminal geometry only. Vehicle and crane states are driven by the recorded synthetic event timestamps; no distance, speed, sensor, or terminal telemetry is displayed.</p>
    <TraceControls trace={trace} playhead={playhead} setPlayhead={setPlayhead} playing={playing} setPlaying={setPlaying} speed={speed} setSpeed={setSpeed} moves={moves} />
    <DwellStrip moves={moves} />
  </section>;
}

function DwellStrip({ moves }) {
  const max = Math.max(...moves.map((move) => move.dwell));
  return <section className="dwell-strip"><div className="strip-header"><h2>Inter-cycle dwell by move</h2><span>Each bar is a recorded simulated transition.</span></div><div className="bars">{moves.filter((move) => move.in_dwell).map((move) => <span key={move.n} className={move.flags.includes('fallback') ? 'fallback' : ''} style={{ height: `${Math.max(4, (move.dwell / max) * 100)}%` }} title={`Move ${move.n}: ${seconds(move.dwell)}`} />)}</div></section>;
}

function Compare({ trace, condition, seed, playhead, setPlayhead, playing, setPlaying, speed, setSpeed }) {
  const r0 = trace.policies.R0_REACTIVE.moves;
  const r1 = trace.policies.R1_ZERO_WAIT.moves;
  const r0Dwell = cumulativeDwell(r0, playhead);
  const r1Dwell = cumulativeDwell(r1, playhead);
  return <section className="route-page compare-page"><div className="page-heading compact"><span className="eyebrow">Common-random-number paired comparison</span><h1>{condition} condition, seed {seed}, one shared clock</h1><p>Both policies use the same task IDs and exogenous service draws for this paired replication.</p></div><div className="compare-scenes"><section><h2>Reactive baseline</h2><Suspense fallback={<SceneLoader />}><ReplicationScene trace={trace} policy="R0_REACTIVE" playhead={playhead} compact /></Suspense><Status label="Dwell to current time" value={seconds(r0Dwell.total)} tone="warn" /></section><section><h2>ZERO-WAIT staging</h2><Suspense fallback={<SceneLoader />}><ReplicationScene trace={trace} policy="R1_ZERO_WAIT" playhead={playhead} compact /></Suspense><Status label="Dwell to current time" value={seconds(r1Dwell.total)} tone="good" /></section></div><TraceControls trace={trace} playhead={playhead} setPlayhead={setPlayhead} playing={playing} setPlaying={setPlaying} speed={speed} setSpeed={setSpeed} moves={r1} /><PairedDwell trace={trace} /></section>;
}

function PairedDwell({ trace }) {
  const pairs = trace.policies.R1_ZERO_WAIT.moves.map((move, index) => ({ ...pairedMoves(trace, index), index })).filter((pair) => pair.r0?.in_dwell);
  const maximum = Math.max(...pairs.flatMap((pair) => [pair.r0.dwell, pair.r1.dwell]));
  return <section className="paired-dwell"><div className="strip-header"><h2>Divergence strip</h2><span>Fallback flags return the presentation path to reactive timing.</span></div><div className="paired-bars">{pairs.map((pair) => <div key={pair.index} className={pair.r1.flags.includes('fallback') ? 'fallback' : ''}><i style={{ height: `${(pair.r0.dwell / maximum) * 100}%` }} /><b style={{ height: `${(pair.r1.dwell / maximum) * 100}%` }} /></div>)}</div></section>;
}

function Mechanism({ summary }) {
  const [fallback, setFallback] = useState(false);
  const mechanism = summary.mechanism.nominal;
  const r1 = fallback ? mechanism.r1_fallback : mechanism.r1_staged;
  const r0Total = mechanism.r0.presentation_s + mechanism.r0.final_handoff_s;
  const scale = 100 / Math.max(r0Total, r1.dwell_s);
  return <section className="route-page mechanism-page"><div className="page-heading"><span className="eyebrow">Verified mechanism</span><h1>The difference is a timing relocation, not a faster physical handoff.</h1><p>{mechanism.explanation}</p></div><div className="mechanism-toggle"><span>R1 case</span><button className={!fallback ? 'active' : ''} onClick={() => setFallback(false)}>Staged</button><button className={fallback ? 'active' : ''} onClick={() => setFallback(true)}>Fallback</button></div><section className="mechanism-timelines"><MechanismTrack title="Reactive" parts={[['Presentation', mechanism.r0.presentation_s, 'presentation'], ['Final handoff', mechanism.r0.final_handoff_s, 'handoff']]} total={mechanism.r0.dwell_s} scale={scale} /><MechanismTrack title={fallback ? 'Staging policy fallback' : 'Staging policy'} parts={fallback ? [['Presentation', mechanism.r0.presentation_s, 'presentation'], ['Final handoff', mechanism.r0.final_handoff_s, 'handoff']] : [['Final handoff', r1.dwell_s, 'handoff']]} total={r1.dwell_s} scale={scale} /><div className="parallel-note">{fallback ? 'Stage reservation failed; presentation returns to the critical path.' : 'Presentation completes before crane demand and is outside the dwell interval.'}</div></section><div className="metric-grid"><MetricCard title="Nominal dwell" metric="inter_cycle_dwell_s_per_move" values={summary.conditions.nominal.metrics.inter_cycle_dwell_s_per_move} /><MetricCard title="Staged vehicle holding" metric="staged_vehicle_holding_s" values={summary.conditions.nominal.metrics.staged_vehicle_holding_s} /></div><section className="callout"><h2>Model limitation</h2><p>{mechanism.limitations}</p></section></section>;
}

function MechanismTrack({ title, parts, total, scale }) {
  return <article className="mechanism-track"><h2>{title}</h2><div className="track-blocks">{parts.map(([label, value, className]) => <div key={label} className={className} style={{ width: `${value * scale}%` }}><span>{label}</span><b>{seconds(value)}</b></div>)}</div><p>Recorded dwell: <strong>{seconds(total)}</strong></p></article>;
}

function Analytics({ summary, runs, condition, setCondition }) {
  const selectedRuns = runs.filter((run) => run.condition === condition);
  const metric = selectedMetric(summary, condition, 'effective_moves_per_hour');
  const maxDwell = Math.max(...selectedRuns.map((run) => run.inter_cycle_dwell_s_per_move));
  return <section className="route-page analytics-page"><div className="page-heading"><span className="eyebrow">All paired synthetic replications</span><h1>Result variation, events, and the stage-holding trade-off.</h1><p>Each point below is one recorded simulation run. Aggregates retain their exported bootstrap intervals.</p></div><div className="condition-tabs">{Object.keys(summary.conditions).map((item) => <button key={item} className={item === condition ? 'active' : ''} onClick={() => setCondition(item)}>{item}</button>)}</div><div className="metric-grid"><MetricCard title={`${condition} effective rate`} metric="effective_moves_per_hour" values={metric} /><MetricCard title={`${condition} staged holding`} metric="staged_vehicle_holding_s" values={selectedMetric(summary, condition, 'staged_vehicle_holding_s')} /></div><section className="chart-panel"><div className="strip-header"><h2>Per-run dwell distribution</h2><span>{count(selectedRuns.length)} completed paired-arm runs</span></div><div className="run-dots">{selectedRuns.map((run, index) => <span key={`${run.seed}-${run.policy}`} className={run.policy === 'R1_ZERO_WAIT' ? 'r1' : 'r0'} style={{ '--index': index + 1, bottom: `${(run.inter_cycle_dwell_s_per_move / maxDwell) * 100}%` }} title={`${run.policy}, seed ${run.seed}: ${secondsPerMove(run.inter_cycle_dwell_s_per_move)}`} />)}</div></section><section className="data-table"><h2>Event and holding diagnostics</h2><table><thead><tr><th>Seed</th><th>Policy</th><th>Fallbacks</th><th>Stage misses</th><th>Blocked recovery</th><th>Holding</th></tr></thead><tbody>{selectedRuns.map((run) => <tr key={`${run.seed}-${run.policy}`}><td>{run.seed}</td><td>{run.policy}</td><td>{count(run.fallbacks)}</td><td>{count(run.stage_misses)}</td><td>{count(run.blocked_task_recoveries)}</td><td>{seconds(run.staged_vehicle_holding_s)}</td></tr>)}</tbody></table></section></section>;
}

function Method({ summary, manifest, integrity }) {
  const study = summary?.study;
  return <section className="route-page method-page"><div className="page-heading"><span className="eyebrow">Method and provenance</span><h1>One offline synthetic discrete-event study, rendered without browser-side recomputation.</h1><p>{summary?.boundary?.statement ?? 'Quantitative data is unavailable because the required artifact label could not be validated.'}</p></div>{study && <><div className="method-grid"><Status label="STS cranes" value={count(study.resources.sts_cranes)} /><Status label="Internal transfer vehicles" value={count(study.resources.internal_transfer_vehicles)} /><Status label="Stage positions" value={count(study.resources.physical_pre_stage_positions)} /><Status label="Evaluation interval" value={seconds(study.controller.evaluation_interval_s)} /></div><section className="method-columns"><article><h2>Experimental design</h2><p>{count(study.replications_per_condition)} paired replications per condition; {count(study.moves_per_replication)} import moves per replication; reactive and staging policies share external random inputs within a condition and seed.</p><p>The dwell metric covers {count(study.dwell_denominator)} inter-cycle transitions per completed run.</p></article><article><h2>Boundary</h2><ul>{summary.boundary.permitted_descriptions.map((item) => <li key={item}>{item}</li>)}</ul></article><article><h2>Bundle provenance</h2><p>Study ID: <code>{summary.study_id}</code></p><p>Bundle timestamp: <code>{summary.generated_at}</code></p><p>Summary integrity: {integrity?.summary?.verified ? 'verified' : integrity?.summary?.reason}</p><p>Trace inventory: {manifest?.traces?.length ?? 'unavailable'}</p></article></section></>}</section>;
}

function ErrorState({ error }) {
  const message = error instanceof BundleMissingError ? 'The artifact bundle is missing.' : error instanceof BundleSchemaError ? 'The artifact bundle does not meet the required schema.' : error instanceof BundleHashError ? 'The artifact integrity check failed.' : error?.message ?? 'The artifact bundle could not be loaded.';
  return <section className="route-page error-state"><Info size={28} /><h1>Quantitative views are blocked.</h1><p>{message}</p><p>Open the Method route for the claim boundary and expected provenance requirements.</p></section>;
}

export default function App() {
  const [route, navigate] = useRoute();
  const bundle = useBundle();
  const [condition, setCondition] = useState('nominal');
  const [seed, setSeed] = useState(1);
  const [policy, setPolicy] = useState('R1_ZERO_WAIT');
  const [playhead, setPlayhead] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(60);
  const traceRequired = ['replication', 'compare'].includes(route) && Boolean(bundle.summary && bundle.manifest);
  const traceState = useTrace(condition, seed, traceRequired);
  const trace = traceState.trace;

  const seeds = useMemo(() => bundle.manifest ? availableSeeds(bundle.manifest, condition) : [1], [bundle.manifest, condition]);
  useEffect(() => { if (!seeds.includes(seed)) setSeed(seeds[0]); }, [seeds, seed]);
  useEffect(() => { setPlayhead(0); setPlaying(false); }, [condition, seed]);
  useEffect(() => {
    if (!playing || !trace) return undefined;
    let frame;
    let previous;
    const loop = (timestamp) => {
      if (previous === undefined) previous = timestamp;
      const delta = Math.min(120, timestamp - previous) / 1000;
      previous = timestamp;
      setPlayhead((value) => {
        const next = value + delta * speed;
        if (next >= trace.horizon_s) { setPlaying(false); return trace.horizon_s; }
        return next;
      });
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [playing, speed, trace]);

  const hasQuantitativeData = Boolean(bundle.summary && bundle.manifest && bundle.runs && !bundle.error);
  const needTrace = ['replication', 'compare'].includes(route);
  let page = <Method summary={bundle.summary} manifest={bundle.manifest} integrity={bundle.integrity} />;
  if (hasQuantitativeData && route === 'overview') page = <Overview summary={bundle.summary} condition={condition} setCondition={setCondition} integrity={bundle.integrity} />;
  if (hasQuantitativeData && route === 'mechanism') page = <Mechanism summary={bundle.summary} />;
  if (hasQuantitativeData && route === 'analytics') page = <Analytics summary={bundle.summary} runs={bundle.runs} condition={condition} setCondition={setCondition} />;
  if (hasQuantitativeData && needTrace && traceState.loading) page = <section className="route-page"><SceneLoader /></section>;
  if (hasQuantitativeData && needTrace && traceState.error) page = <ErrorState error={traceState.error} />;
  if (hasQuantitativeData && route === 'replication' && trace) page = <Replication trace={trace} condition={condition} seed={seed} policy={policy} setPolicy={setPolicy} playhead={playhead} setPlayhead={setPlayhead} playing={playing} setPlaying={setPlaying} speed={speed} setSpeed={setSpeed} />;
  if (hasQuantitativeData && route === 'compare' && trace) page = <Compare trace={trace} condition={condition} seed={seed} playhead={playhead} setPlayhead={setPlayhead} playing={playing} setPlaying={setPlaying} speed={speed} setSpeed={setSpeed} />;
  if (bundle.error && route !== 'method') page = <ErrorState error={bundle.error} />;

  return <main className="app-shell"><BoundaryBanner boundary={bundle.summary?.boundary} /><header className="app-header"><a className="brand" href="#/overview"><span>ZW</span><div><strong>ZERO-WAIT DES</strong><small>Research artifact viewer</small></div></a><nav>{routes.map((item) => <button key={item} className={route === item ? 'active' : ''} onClick={() => navigate(item)}>{routeLabels[item]}</button>)}</nav><div className="trace-selectors"><select aria-label="Condition" value={condition} onChange={(event) => setCondition(event.target.value)}>{bundle.summary && Object.keys(bundle.summary.conditions).map((item) => <option key={item} value={item}>{item}</option>)}</select><select aria-label="Trace seed" value={seed} onChange={(event) => setSeed(Number(event.target.value))}>{seeds.map((item) => <option key={item} value={item}>Seed {item}</option>)}</select></div></header>{bundle.loading ? <section className="route-page"><SceneLoader /></section> : page}</main>;
}
