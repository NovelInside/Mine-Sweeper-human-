# AUD-02 audio draft

Original procedural sound assets generated for SAFE CELL using `generate_audio.py` (NumPy, SciPy, FFmpeg Vorbis encoder). No recordings, music samples, or third-party compositions were used. Record the actual source in docs/ASSET_REGISTER.md; retain this script for reproducibility. The draft needs creator listening approval; no human listening review or in-game integration test was performed during asset generation.

| File | Role | Duration | Loop |
|---|---|---:|---|
| world_music.ogg | Sparse low modal campaign score | 48 s | yes |
| field_music.ogg | Quiet low drone | 36 s | yes |
| world_wind.ogg | Low wind | 24 s | yes |
| field_wind.ogg | Uneasy wind and low rumble | 30 s | yes |
| step.ogg | Soft dirt/grit footstep | 0.38 s | no |
| safe.ogg | Restrained confirmation tick | 0.24 s | no |

All files are 44.1 kHz Ogg Vorbis. Music and ambience are stereo; one-shot effects are mono. Loops are synthesized periodically. Actual HTMLAudioElement loop behavior and playback levels need browser/listening verification. Avoid reward-like casualty sounds. Preserve the existing silence during loss, mute-on-first-visit behavior, channel sliders and fallback behavior.

## Integration
Merge `assets/audio/` into the existing project. The provided tracks.js fills the six slots observed in the main branch after PR #5. Compare against the latest file before applying; preserve any intervening changes. Keep this document and generator under the project root. Run the standalone build and required unit/browser checks. Verify all six audio paths in the regular and offline builds, check for media errors, and verify loss silence. Do not mark listening review complete without creator approval.
