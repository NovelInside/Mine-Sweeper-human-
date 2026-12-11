# Asset provenance

| Files used in the game | Source | Usage information | Integration |
|---|---|---|---|
| Existing v0.2 procedural visuals and audio | Existing game implementation | See project code and license | Fallback terrain and figures, UI and synthesized cues |
| `assets/terrain/{soil,grass,weeds,mud,sandbags,crater}.png` | Project-supplied ART-01 pack | Generated for this project, no separate PNG license specified | Ground, assembly area and discovered hazard |
| `assets/characters/{prisoner,escort}_walk_north.png` | Same ART-01 pack | Same as above | Six-frame northbound walk for both characters |
| `assets/v03/world/operation_region.png` | Project-supplied ART-V03 pack. Original ChatGPT-generated regional illustration | Draft art, 1536×1024 PNG | Operation map in original aspect ratio with three code-drawn stage markers |
| `assets/v03/backgrounds/{01_border,04_ridge,05_capital}_{horizon,left,right}.png` | Project-supplied ART-V03 concept sheet, cropped with Pillow and NumPy | Draft scenery crops | Three horizons and clipped overlays outside the playable grids |
| `assets/v03/characters/{prisoner,escort}_idle_{north,south,east,west}.png` | Same ART-V03 pack | Draft 64×96 RGBA poses, pivot (32,90) | Four facings at rest and during turns. East, west and south movement use these static poses |
| `assets/v03/effects/{blast,smoke,dust}.png` | Same ART-V03 pack | Horizontal strips with 8, 6 and 4 frames | Brief ground-aligned impact, smoke and footstep dust |
| `assets/audio/{world_music,field_music}.ogg` | Original SAFE CELL procedural synthesis in `generate_audio.py` | Ogg Vorbis, stereo, 44.1 kHz, 48 s and 36 s | World map and battlefield music loops |
| `assets/audio/{world_wind,field_wind}.ogg` | Same AUD-02 generator | Ogg Vorbis, stereo, 44.1 kHz, 24 s and 30 s | World map and battlefield ambience loops |
| `assets/audio/{step,safe}.ogg` | Same AUD-02 generator | Ogg Vorbis, mono, 44.1 kHz, 0.38 s and 0.24 s | Single-play footstep and safe-tile cues |

The project supplied the original ChatGPT-generated concept sheets under `references/`. ART-01 documents extraction, cropping and alpha normalization with Python/Pillow. ASSET-03 reuses the ground tiles and northbound walk strips. The standalone build embeds the same playable ART-V03 and ART-01 assets. [ART-01 specification](../ART-01.md)

The project supplied the six AUD-02 tracks with their source script. The script synthesizes audio with NumPy and SciPy and encodes it with FFmpeg. The tracks use no external recordings, samples, or compositions. The standalone build embeds the same Ogg files. Creator listening review is pending. [AUD-02 source notes](../AUD-02.md)

The ART-V03 files came from the creator-supplied pack. Its concept sheet uses original generated artwork without third-party art. The hesitation and kneeling poses remain in the pack for later work. [ART-V03 specification](../ART-V03.md)
