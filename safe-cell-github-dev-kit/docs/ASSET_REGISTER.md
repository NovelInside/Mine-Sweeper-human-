# Asset provenance

| Files used in the game | Source | Usage information | Integration |
|---|---|---|---|
| Existing v0.2 procedural visuals and audio | Existing game implementation | See project code and license | World map, later fields, UI and synthesized cues |
| `assets/backgrounds/01_border_panorama.png` | Project-supplied ART-01 pack | Generated for this project, no separate PNG license specified | First field and closeup horizon |
| `assets/terrain/{soil,grass,weeds,mud,sandbags,crater}.png` | Same ART-01 pack | Same as above | Ground, assembly area and discovered hazard |
| `assets/characters/{prisoner,escort}_{idle,walk}_north.png` | Same ART-01 pack | Same as above | Rear views with transparent backgrounds, separate idle and six-frame walk sheets |

The project supplied the original ChatGPT-generated concept sheets under `references/`. ART-01 documents extraction, cropping and alpha normalization with Python/Pillow. ART-02 uses the supplied PNGs directly. The standalone build embeds those same images. The north-facing sheets are used throughout the first field, including lateral travel and return. [ART-01 specification](../ART-01.md)
