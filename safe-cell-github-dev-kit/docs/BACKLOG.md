# Backlog

Status: DEV-01, MAP-01 and ART-02 merged. CI-01 adds PR tests and conditional auto-merge instructions.

| ID | Task | Acceptance | Dependency |
|---|---|---|---|
| CI-01 | Run unit and browser tests on PRs to main | Both Actions checks pass before enabling auto-merge on a conflict-free PR; creator approves major design or core rule changes | DEV-01 |
| DEV-01 | Refactor baseline into separate modules | Same existing playable flow; relative URLs; tests pass; no art changes | none |
| ART-01 | Approve one visual target and character sheet | Owner approval, consistent view, scale, palette | none |
| MAP-01 | Data-driven fictional maze boards and validation | One 12×10 field; connected route; hidden hazards; persistent hazard; tests | CI-01 | Run unit and browser tests on PRs to main | Both Actions checks pass before enabling auto-merge on a conflict-free PR; creator approves major design or core rule changes | DEV-01 |
| DEV-01 |
| ART-02 | Integrate one field and sprites | Transparent sprites, stable pivots, readable silhouettes, screenshot | DEV-01, ART-01 |
| ANIM-01 | Tile-step walking and consequence pacing | Smooth frame sequence, no teleportation, input locked while moving | ART-02, MAP-01 |
| AUD-01 | Audio playback module and controls | Separate levels, loop/mute, no overlapping duplicate cues | CI-01 | Run unit and browser tests on PRs to main | Both Actions checks pass before enabling auto-merge on a conflict-free PR; creator approves major design or core rule changes | DEV-01 |
| DEV-01 |
| AUD-02 | Original/licensed sound and music assets | Listening review, sources recorded, no missing asset errors | AUD-01 |
| SLICE-01 | Polish first battlefield | End-to-end playtest and creator approval | MAP-01, ANIM-01, AUD-02 |
| CAMP-01 | Expand remaining stages and world map | Each map validated and playtested; progression and final ending | SLICE-01 |
| QA-01 | Release testing and documentation | Test actual public Pages URL, desktop compatibility, credits, product description, actual development record | CAMP-01 |
