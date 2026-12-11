# Audio guide

## Playback

Campaign Start activates playback on first use. The browser remembers explicit mute choices and the music, ambience and effect levels under `safe-cell.audio.v1`. The mixer reports user-gesture rejection, network and decode errors, the affected source, and the actual channel state. Retry uses a new user gesture. An unreadable local file falls back to the corresponding built-in audio.

The world and battlefield music and ambience loop. The ending cue plays once. Footsteps follow the prisoner's gait contacts. The impact and short breath cue precede silence through the escort's return. Field music and ambience resume when the escort returns.

## Local audition

Select one or more Ogg files in **음량 설정 → 로컬 음원 불러오기**. The picker recognizes the following filenames.

| File | Playback |
|---|---|
| `world_music.ogg`, `field_music.ogg`, `ending_music.ogg` | Map, field and ending music |
| `wind.ogg` | Map and field ambience |
| `step.ogg`, `cloth.ogg` | Foot contact and an optional movement-start cloth cue |
| `explosion.ogg`, `fear.ogg`, `gunshot.ogg` | Impact, short breath or fear cue, and alternate impact when no local explosion file plays |

Files use in-memory object URLs for the current tab. **내장 음원으로** clears the selection, and closing or reloading the document also clears it. The public module and single-file build use only the project's original procedural sounds. Only add distributable audio to the built-in catalog, record its source and rights, and rebuild the standalone. [Asset provenance](ASSET_REGISTER.md)
