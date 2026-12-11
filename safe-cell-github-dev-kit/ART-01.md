# ART-01 | Draft asset pack

AI-generated concept references and extracted draft PNG assets. Fixed camera from south, north at top; prisoner ahead, escort behind; back view and restrained hands visible.

## Integration
- Copy assets/ into safe-cell-github-dev-kit/assets/; keep references separately.
- Character sheet: 6 columns, 64x96 px per frame, foot pivot (32,90). Only north-facing frames. Idle separate. Preview at nearest-neighbor scaling.
- Terrain swatches: 64x64 px. Select visual textures independently of hidden hazard data. Only show crater or danger marks after discovery.
- Background strips are decorative horizon artwork, not full-size field backgrounds. Render grid and field geometry separately.
- Preserve existing game logic and campaign. Do not bake hidden route into background.

## Limitations
Cropped from AI-generated contact sheets, not individually rendered sprites. Edge masks, pose continuity, tile seams and left/right/south facing frames require refinement. No audio included. No in-game integration or testing yet. The concept map has labels, so use it as reference, not an interactive map.

## Provenance
Original generated concept sheets included under references/. Created with ChatGPT image generation; extracted/cropped and alpha-normalized with Python/Pillow. Record these facts in ASSET_REGISTER.md.
