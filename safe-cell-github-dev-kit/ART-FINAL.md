# Mine Sweeper / ART-FINAL (partial: mountain scene)

This additive pack contains one original ImageGen landscape, not a complete game or a replacement character set. The capital scene is NOT supplied. No audio is included. Do not add any mockup as a scene.

- `assets/rework/backgrounds/02_mountain.png`: 1536x1024 unmodified full scene; no grid, UI or people.
- `assets/rework/scenes-extension.json`: stage 2 candidate projection and assembly coordinates; verify visually in the game. No changes to hazard layouts or game rules.

Reuse the existing `fieldProjection` scene handling from ART-REWORK. Select scene data by campaign stage, retaining the existing first scene unchanged. Stage 2 is 7x6. Render the image once at its native 3:2 ratio, with renderer-owned grid, hit testing, actor foot pivots, ground effects and assembly positions sharing the same coordinates. Show the north exit at the pass and no duplicated horizon or stretched edge crops. Keep the approved character catalog for every direction and stage. Stage 3 remains on its existing background until a full-size independent scene is available. Preserve existing rules, roster, animations and audio. Rebuild standalone and run tests; verify both formats and resized viewports. Do not auto-merge before visual approval. The build pipeline must include the new manifest and image.

Provenance: generated with ChatGPT ImageGen for Mine Sweeper, 2026-12-12 (KST); preview grid added separately using Pillow. Not integrated or browser-tested yet.

## Audio release constraint
The creator's Suno Basic tracks are for personal noncommercial use; public redistribution of the raw assets is not confirmed. Keep external audio outside the public repository and public standalone build pending permission. If implementing optional local testing, load files using a user-initiated local file picker and in-memory object URLs, without uploading, caching or committing the files. Existing original procedural AUD-02 assets remain the public default. Confirm actual effect generator and license before distribution. Sources: https://suno.com/terms ; https://help.suno.com/en/articles/9601601 ; https://elevenlabs.io/terms-of-use .
