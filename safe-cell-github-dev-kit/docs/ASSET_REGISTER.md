# Asset provenance

| Files used in the game | Source | Usage information | Integration |
|---|---|---|---|
| Existing v0.2 procedural visuals and audio | Existing game implementation | See project code and license | World map, later fields, UI and synthesized cues |
| `assets/backgrounds/01_border_panorama.png` | Project-supplied ART-01 pack | Generated for this project, no separate PNG license specified | First field and closeup horizon |
| `assets/terrain/{soil,grass,weeds,mud,sandbags,crater}.png` | Same ART-01 pack | Same as above | Ground, assembly area and discovered hazard |
| `assets/characters/{prisoner,escort}_{idle,walk}_north.png` | Same ART-01 pack | Same as above | Rear views with transparent backgrounds, separate idle and six-frame walk sheets |
| `assets/audio/{world_music,field_music}.ogg` | Original SAFE CELL procedural synthesis in `generate_audio.py` | Ogg Vorbis, stereo, 44.1 kHz, 48 s and 36 s | World map and battlefield music loops |
| `assets/audio/{world_wind,field_wind}.ogg` | Same AUD-02 generator | Ogg Vorbis, stereo, 44.1 kHz, 24 s and 30 s | World map and battlefield ambience loops |
| `assets/audio/{step,safe}.ogg` | Same AUD-02 generator | Ogg Vorbis, mono, 44.1 kHz, 0.38 s and 0.24 s | Single-play footstep and safe-tile cues |

The project supplied the original ChatGPT-generated concept sheets under `references/`. ART-01 documents extraction, cropping and alpha normalization with Python/Pillow. ART-02 uses the supplied PNGs directly. The standalone build embeds those same images. The north-facing sheets are used throughout the first field, including lateral travel and return. [ART-01 specification](../ART-01.md)

The project supplied the six AUD-02 tracks with their source script. The script synthesizes audio with NumPy and SciPy and encodes it with FFmpeg. The tracks use no external recordings, samples, or compositions. The standalone build embeds the same Ogg files. Creator listening review is pending. [AUD-02 source notes](../AUD-02.md)
