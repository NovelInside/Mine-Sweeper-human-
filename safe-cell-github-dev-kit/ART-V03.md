# SAFE CELL v0.3 — Regional campaign art revision

This package supersedes the earlier five-stage ART-V03 pack. Do not use the former continent/peninsula image or its five nodes. Copy `assets/v03/` into the project `assets/` directory and keep this file at project root. No external audio is included.

## Regional map
`assets/v03/world/operation_region.png` is an original generated 1536x1024 regional illustration. The lower green territory is allied, the upper brown territory is the opposing fictional state, and the pale boundary is a shared land frontier. Both territories extend beyond the frame. The capital is the inland city in the upper-central area. No landing, sea crossing or global map is implied. Preserve aspect ratio; use a shared normalized image coordinate system for all interactive overlays and hit testing. `manifest.json` has three proposed node centers, to be visually verified. Add labels in code, not in the image. Keep the capital inside the opposing territory. Nodes and progress must derive from the existing three-stage campaign.

## Battlefields
Three stages: 01 southern border 5x5 (`01_border`), 02 inland mountain region 7x6 (`04_ridge`), 03 capital defense line 8x8 (`05_capital`). The existing filenames retain their original art IDs intentionally; use `backgroundPrefix` rather than guessing by stage number. Each has horizon/left/right decorative low-resolution crops from a generated concept sheet, NOT complete field backgrounds. Avoid stretching, visible baked grid fragments, or misleading hazard cues. Fill side space with existing terrain and scenery, not additional playable tiles. Keep the renderer-owned interactive grid and current character display size. Validate screenshot alignment and foot pivots.

## Characters and effects
Four-direction idle poses only, 64x96 RGBA, pivot (32,90). Keep the existing ART-01 six-frame north walk strips. Other directions do not have finished walking cycles; do not claim they do. Hesitation and kneel poses are drafts and are not instructions to implement events. Front hand placement may be inconsistent; inspect before using. Smoke 6x128x128, dust 4x64x64, blast 8x128x128 in horizontal strips. Effects should be brief, non-graphic and non-celebratory. Preserve loss silence. No changes to campaign rules, roster continuity, speed, difficulty or audio are authorized by this asset pack.

## Provenance and status
Original ChatGPT image-generated regional illustration; other art retained from the previously generated ART-V03 concept sheet, extracted/cropped and alpha-normalized with Pillow/NumPy. No third-party art copied. This pack is draft art; no new directional walk animation or complete field backgrounds. Update ASSET_REGISTER.md with exact usage. No integration or browser verification has been done for this revision. Free-plan external audio stays local until public redistribution permission is verified.
