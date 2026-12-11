# Asset provenance

| Files used in the game | Source | Usage information | Integration |
|---|---|---|---|
| Existing v0.2 procedural visuals | Existing game implementation | See project code and license | UI and procedural rendering fallback |
| `assets/terrain/crater.png` | Project-supplied ART-01 pack | Generated for this project, no separate PNG license specified | Discovered hazard overlay across all fields |
| `assets/v03/world/operation_region.png` | Project-supplied ART-V03 pack. Original ChatGPT-generated regional illustration | Project illustration, 1536×1024 PNG | Operation map in original aspect ratio with three code-drawn stage markers |
| `assets/v03/effects/{blast,smoke,dust}.png` | Same ART-V03 pack | Horizontal strips with 8, 6 and 4 frames | Brief ground-aligned impact, smoke and footstep dust |
| `assets/rework/backgrounds/01_border.png` | Project-supplied ART-REWORK pack, original ChatGPT ImageGen scene | 1536×1024 full illustration | Complete first-field scene with a separate grid and exit marker |
| `assets/rework/backgrounds/02_mountain.png` | Project-supplied ART-FINAL pack, original ChatGPT ImageGen scene | 1536×1024 full scene | Inland mountain field with a separate 7×6 grid and pass marker |
| `assets/rework/backgrounds/03_capital.png` | Creator-supplied ART-CAPITAL scene generated with ChatGPT ImageGen for Mine Sweeper | Original 1536×1024 image, no grid or actors baked in | Full capital avenue with manifest-projected 8×8 grid, actors and effects |
| `assets/rework/characters/{prisoner,escort}_{idle,walk}_{north,south,east,west}.png` | Same ART-REWORK pack, extracted and normalized with Pillow, NumPy and SciPy | 64×96 RGBA poses and six-frame strips, pivot (32,90) | All active and waiting figures in the three fields, including the returning escort |
| `assets/audio/{world_music,field_music,ending_music}.ogg` | Creator upload. The files identify Suno in their metadata and name the tracks The Weight of Silence, Footsteps in the Void and The Last Note Fades, respectively | Ogg Vorbis. Creator confirmed permission for public redistribution in this project and its downloadable HTML | Map and field loops, non-looping ending |
| `assets/audio/{wind,step,cloth,explosion,fear,gunshot}.ogg` | Creator upload. No provider identified in file metadata | Ogg Vorbis. Creator confirmed permission for public redistribution in this project and its downloadable HTML | Map and field ambience, footsteps, movement cue, loss cues and fallback when the explosion file fails |

The nine published audio files match the creator upload byte for byte. The source scripts and previous synthesis files remain available for development history. The built-in catalog only references the creator's nine files. [Audio upload](https://github.com/NovelInside/Mine-Sweeper-human-/commit/2a56bf622d98eb24339d9fd6fc2f1a27f736d52b) · [Previous audio notes](../AUD-02.md)

The project supplied the original ChatGPT-generated concept sheets under `references/`. ART-01 documents extraction, cropping and alpha normalization with Python/Pillow. The crater tile marks discovered hazards across the campaign. [ART-01 specification](../ART-01.md)

The ART-V03 files came from the creator-supplied pack. Its concept sheet uses original generated artwork without third-party art. The hesitation and kneeling poses remain in the pack for later work. [ART-V03 specification](../ART-V03.md)

The ART-REWORK scene and character source sheet were generated for this project. Front and rear gait poses include programmatic leg-reach edits. The build embeds the same used art in the offline HTML. [ART-REWORK specification](../ART-REWORK.md)

The mountain image was generated for Mine Sweeper and supplied with the projection extension. Original local audition files are kept outside the distribution. [ART-FINAL specification](../ART-FINAL.md)


## Release terms and scope

The upstream Minesweeper code carries Ania Kubow’s 2020 MIT notice. The Pages artifact includes the license, and the single-file game embeds it. [Upstream source](https://github.com/kubowania/minesweeper) · [License](../LICENSE)

The creator supplied the generated illustrations for use in this game. The art packs specify provenance but grant no separate blanket license for extraction or redistribution. The creator confirmed public redistribution rights for the nine files supplied in the upload. Separate rights may apply to reuse outside the game. The upstream MIT notice applies to the upstream software. [Audio release constraints](../ART-FINAL.md)

All three fields use their independent full scenes. The former composite panoramas, side panels, interim sprites, reference sheets and review captures remain as development history outside the Pages artifact and standalone payload. The capital grid, hover/click coordinates, foot pivots and effects share the scene projection. [Capital art notes](../ART-CAPITAL.md) · [Browser capture](screenshots/release-01/03-capital-defenses.png)
