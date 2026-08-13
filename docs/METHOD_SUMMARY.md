# Method Summary

## Study identity

- Study ID: `ZERO_WAIT_DES_V2_SYNTHETIC_2026_08_13`
- Artifact label: `SYNTHETIC_OFFLINE_NOT_CHESSCON`
- Design: offline, stochastic, uncalibrated discrete-event simulation

## Modelled system

One STS crane serves 120 import moves with five one-container internal transfer vehicles, one yard-service point, and one physical pre-stage position. Each condition has 30 paired seeds. Both arms use the same deterministic, materialized exogenous random inputs for a given condition and seed. This produces 180 completed runs: three conditions times 30 seeds times two policies.

`R0_REACTIVE` presents a vehicle after demand. `R1_ZERO_WAIT` considers readiness every five seconds and reserves at most one stage position at the final grid tick from 10 to less than 15 seconds before the nominal crane forecast. It selects the lowest predicted-ETA eligible vehicle. When reservation is infeasible, the move uses the reactive presentation path. In disruption, the horizon can recover an unblocked task among the next three candidates.

## Conditions

| Condition | Registered setting |
| --- | --- |
| Nominal | Baseline synthetic transport and yard distributions. |
| Congestion | Transport and yard means multiplied by 1.25; deviation from their prior mean multiplied by 1.5. |
| Disruption | Congestion plus post-selection vehicle-delay probability 0.10 and task-block probability 0.05. |

## Metric conventions

The primary metric is mean inter-cycle dwell over moves 2 to 120: the next STS service start minus the preceding STS service completion, summed and divided by 119. Dwell improvement is reported as `R0 - R1`, so a positive difference means less simulated R1 dwell. Effective rate is reported as `R1 - R0`, so a positive difference means a higher simulated R1 rate.

Bootstrap intervals are stored paired 95 percent percentile intervals over the 30 synthetic seed-level differences. They do not support a terminal-performance claim.

## Limitations

The model has one abstract stage reservation, no road-lane conflicts, no upstream queue storage, no cancellation costs, and no spatial conflicts beyond that stage position. It is not calibrated to a terminal. Future native CHESSCON validation remains required.
