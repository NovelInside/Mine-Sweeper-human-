# Asset provenance

| Files used in the game | Source | Usage information | Integration |
|---|---|---|---|
| Existing v0.2 procedural visuals and audio | Existing game implementation | See project code and license | Fallback terrain and position markers, UI and synthesized cues |
| `assets/terrain/{soil,grass,weeds,mud,sandbags,crater}.png` | Project-supplied ART-01 pack | Generated for this project, no separate PNG license specified | Ground, assembly area and discovered hazard |
| `assets/v03/world/operation_region.png` | Project-supplied ART-V03 pack. Original ChatGPT-generated regional illustration | Draft art, 1536×1024 PNG | Operation map in original aspect ratio with three code-drawn stage markers |
| `assets/v03/backgrounds/05_capital_{horizon,left,right}.png` | Project-supplied ART-V03 concept sheet, cropped with Pillow and NumPy | Draft scenery crops | Horizons and clipped scenery outside the playable grid of field 03 |
| `assets/v03/effects/{blast,smoke,dust}.png` | Same ART-V03 pack | Horizontal strips with 8, 6 and 4 frames | Brief ground-aligned impact, smoke and footstep dust |
| `assets/rework/backgrounds/01_border.png` | Project-supplied ART-REWORK pack, original ChatGPT ImageGen scene | 1536×1024 draft illustration | Complete first-field scene with a separate grid and exit marker |
| `assets/rework/backgrounds/02_mountain.png` | Project-supplied ART-FINAL pack, original ChatGPT ImageGen scene | 1536×1024 full scene | Inland mountain field with a separate 7×6 grid and pass marker |
| `assets/rework/characters/{prisoner,escort}_{idle,walk}_{north,south,east,west}.png` | Same ART-REWORK pack, extracted and normalized with Pillow, NumPy and SciPy | Draft 64×96 RGBA poses and six-frame strips, pivot (32,90) | All active and waiting figures in the three fields, including the returning escort |
| `assets/audio/{world_music,field_music}.ogg` | Original SAFE CELL procedural synthesis in `generate_audio.py` | Ogg Vorbis, stereo, 44.1 kHz, 48 s and 36 s | World map and battlefield music loops |
| `assets/audio/{world_wind,field_wind}.ogg` | Same AUD-02 generator | Ogg Vorbis, stereo, 44.1 kHz, 24 s and 30 s | World map and battlefield ambience loops |
| `assets/audio/{step,safe}.ogg` | Same AUD-02 generator | Ogg Vorbis, mono, 44.1 kHz, 0.38 s and 0.24 s | Single-play footstep and safe-tile cues |
| `assets/audio/{ending_music,explosion,fear}.ogg` | Original procedural synthesis in `scripts/generate-presentation-audio.py` | Ogg Vorbis, mono, 22.05 kHz. Original tones for the ending, subdued impact and synthesized breath | Non-looping ending and the two cues before loss silence |


The project supplied the original ChatGPT-generated concept sheets under `references/`. ART-01 documents extraction, cropping and alpha normalization with Python/Pillow. Field 03 still reuses the ground tiles. The crater tile marks discovered hazards across the campaign. [ART-01 specification](../ART-01.md)

The project supplied the six AUD-02 tracks with their source script. The script synthesizes audio with NumPy and SciPy and encodes it with FFmpeg. The tracks use no external recordings, samples, or compositions. The standalone build embeds the same Ogg files. Creator listening review is pending. [AUD-02 source notes](../AUD-02.md)

The ART-V03 files came from the creator-supplied pack. Its concept sheet uses original generated artwork without third-party art. The hesitation and kneeling poses remain in the pack for later work. [ART-V03 specification](../ART-V03.md)

The ART-REWORK scene and character source sheet were generated for this project. Front and rear gait poses include programmatic leg-reach edits. The build embeds the same used art in the offline HTML. Visual acceptance is pending creator review. [ART-REWORK specification](../ART-REWORK.md)

The mountain image was generated for Mine Sweeper and supplied with the projection extension. Original local audition files are kept outside the distribution. [ART-FINAL specification](../ART-FINAL.md)
