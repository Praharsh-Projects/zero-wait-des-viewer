# Element Classification

The following register constrains what each viewer element may communicate.

| Element | Classification | Rule |
| --- | --- | --- |
| Paired dwell, completion, rate, holding, fallback, stage-miss, and blocked-recovery metrics | data-backed | Read from `summary.json` with its stored difference definition and bootstrap interval. |
| Condition labels, policies, seed identifiers, resource counts, five-second evaluation, stage reservation, and candidate horizon | data-backed | Read from exported metadata or run/trace records. |
| Per-run diagnostics, move dwell bars, fallback markers, controller tick markers, and paired divergence | data-backed | Read from `runs.json` or a lazy trace. |
| Shared-clock replay time and derived display state | data-backed | Pure function of a selected trace timestamp; it derives no new result. |
| Crane, stage, yard, and vehicle geometry | illustrative | Context-only layout. It encodes no spatial measurement or terminal map. |
| Vehicle colours and labels | illustrative | Distinguish the five abstract resources only. |
| External-feed panels, control signals, camera/sensor panels, safety states, operator actions, feedback records, container/chassis checks, and a field vehicle-slot claim | removed | Not represented by the verified study and therefore excluded. |

The viewer must remain a research artifact for the listed offline synthetic DES outputs only. The existing PEMA storyboard is a separate visual concept demonstration and is not a source of data for this viewer.
