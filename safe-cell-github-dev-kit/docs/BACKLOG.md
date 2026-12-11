# Backlog

Release candidate: the three-field campaign, full scenes, narrative and built-in audio are integrated. Rows below record the acceptance criteria at each milestone. RELEASE-01 is merged. The creator audio follow-up supplies the nine tracks for the downloadable build. Public Pages setup and verification are pending.

| ID | Task | Acceptance | Dependency |
|---|---|---|---|
| CI-01 | Run unit and browser tests on PRs to main | Both Actions checks pass before enabling auto-merge on a conflict-free PR; creator approves major design or core rule changes | DEV-01 |
| DEV-01 | Refactor baseline into separate modules | Same existing playable flow; relative URLs; tests pass; no art changes | none |
| ART-01 | Approve one visual target and character sheet | Owner approval, consistent view, scale, palette | none |
| MAP-01 | Data-driven fictional maze boards and validation | One 12×10 field; connected route; hidden hazards; persistent hazard; tests | DEV-01 |
| ART-02 | Integrate one field and sprites | Transparent sprites, stable pivots, readable silhouettes, screenshot | DEV-01, ART-01 |
| ANIM-01 | Tile-step walking and consequence pacing | Smooth frame sequence, no teleportation, input locked while moving | ART-02, MAP-01 |
| AUD-01 | Audio playback module and controls | Separate levels, loop/mute, no overlapping duplicate cues | DEV-01 |
| AUD-02 | Original/licensed sound and music assets | Listening review, sources recorded, no missing asset errors | AUD-01 |
| GAME-02 | Continuous exploration and a three-stage land campaign | 5×5 southern border, 7×6 inland mountains and 8×8 capital defense line. Verify increasing maze complexity, survivor continuity, final memorial and both builds. Creator play review pending | MAP-01, ANIM-01, AUD-02 |
| SLICE-01 | Polish first battlefield | End-to-end playtest and creator approval | MAP-01, ANIM-01, AUD-02 |
| CAMP-01 | Integrate the creator-provided regional map image | Show the land corridor and border between the two fictional countries. Verify stage markers and navigation | GAME-02, SLICE-01 |
| ASSET-03 | Integrate ART-V03 in the three-stage campaign | Operation map and three field captures, four directional poses, north walk cycle, timed escort return and ground effects. Creator play review pending | CAMP-01, GAME-02, ART-02 |
| ART-REWORK | First-field full scene and unified character sprites | Verify aligned 5×5 grid, four six-frame walks for both roles, and timed escort return. First-field review precedes later background replacements | ASSET-03 |
| NARRATIVE-01 | Mine Sweeper title, short briefing, rare hesitation and three campaign endings | Check title return, optional interruption, roster counts and memorial in both builds. Creator play review pending | ART-REWORK, GAME-02 |
| PRESENTATION-FINAL | Mountain full scene, scene audio and local Ogg audition | Check the 7×6 projection, start gesture, sound cues and silence, one-shot ending, and local-only playback in both builds. Creator review pending | ART-REWORK, NARRATIVE-01, AUD-02 |
| RELEASE-01 | Capital full scene, final credits and distributable game | 8×8 grid, clicks, feet and impact on the capital avenue; both builds play the campaign with original audio. Pages artifact tested under the project path | PRESENTATION-FINAL, ART-CAPITAL |
| QA-01 | Release testing and publication | Local Chromium and unit checks complete. After creator approval and merge, publish the tested artifact and verify the live Pages URL | RELEASE-01 |
| RELEASE-01 audio follow-up | Replace temporary audio with the nine creator uploads | Confirm redistribution rights, check automatic audio and the offline build, preserve mixer and loss silence | RELEASE-01 |
