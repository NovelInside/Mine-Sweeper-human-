# Audio guide

- SFX: soft footsteps (several variations), cloth movement, wind, low ambient rumble, muted incident sound, short transition/command UI sounds. No celebratory casualty cues.
- Music: original sparse ambient score, restrained low sustained tones, minimal melodic fragments, separate world-map and field loops if time permits. Allow silence during and after loss. No existing copyrighted recordings or melodies without permission.
- Browser: start after user interaction, separate master/music/SFX controls, mute, loop without obvious seams, prevent overlapping duplicate sounds. Use relative asset URLs and graceful missing-file fallback.
- Production: use programmatically synthesized original sound as placeholder, or import original/licensed audio files from a separate production workflow. Preferred web formats OGG/MP3 with WAV source where useful; confirm browser support and actual licenses. Final files require listening review. Maintain provenance register.

## AUD-01 playback

The header mute button and the three channel sliders apply immediately. The browser stores preferences under `safe-cell.audio.v1`. The first visit starts muted. Playback waits for a user gesture. Campaign state is still held in memory.

To supply a track, place a licensed OGG, MP3, WAV or M4A file under `assets/audio/` and set its relative filename in `assets/audio/tracks.js`. The `world` and `field` entries each have a looping `music` and `ambience` slot. Shared paths keep playing across a scene change. The `effects` entries are one-shots; an active cue of the same kind is not started twice. Empty loop slots stay silent. The existing synthesized step and safe cues also serve as fallback if their configured audio files cannot play. All channels fall silent on a loss until the escort returns. Add the source and rights to ASSET_REGISTER.md and run `npm run build:standalone` to embed the files for offline use.

AUD-02 supplies music and wind for both scenes, plus footstep and safe-tile cues. The Chromium smoke test checks actual looping music and wind and both one-shots in the module and offline standalone builds. Creator listening review is pending. [Asset provenance](ASSET_REGISTER.md)
