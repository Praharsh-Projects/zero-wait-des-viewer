# Phase 04: Replay Projection

The replication scene was deliberately implemented as a pure display adapter over a selected trace playhead.

- Rendering the same trace, policy, and playhead produces the same scene state.
- Every abstract vehicle has continuous, non-overlapping display coverage from zero to the recorded horizon.
- The crane state is exclusive: servicing, dwell, or initial idle.
- The view distinguishes reactive presentation, staging, final handoff, loaded travel, yard queue/service, and empty return only where the source trace provides those event boundaries.
- A fallback flag identifies return to the reactive presentation path. It is not an assertion that every paired full-dwell value is numerically identical, because a policy can have selected a different eligible vehicle before the fallback.
- The displayed terminal layout has no terminal coordinate, distance, speed, or sensor meaning.
