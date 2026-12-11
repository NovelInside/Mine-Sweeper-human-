# Mine Sweeper — Capital scene release asset

Add `assets/rework/backgrounds/03_capital.png` and update `assets/rework/scenes-extension.json`. Preserve the existing stage 2 entry and image; do not remove the approved stage 1 scene or characters. This package contains no external audio.

Stage 3 is 8x8. The independent 1536x1024 full landscape has no UI, people or grid. Use the existing scene catalog, projection and 3:2 layout. Candidate NW/NE/SE/SW corners: (0.33,0.30), (0.67,0.30), (0.84,0.77), (0.16,0.77); assembly y=0.86. Visually verify and adjust if necessary so grid, hit test, actor foot anchors, effects and foreground queue share the same projection. The northern destination is the avenue toward the inland administrative building. Do not add a second horizon, stretched side panels or baked grid. Maintain current rules and character animations.

Source: ChatGPT ImageGen, generated for this project on 2026-12-12 KST. The grid preview is a static Python/Pillow overlay, not a game screenshot. Actual browser integration and visual approval remain pending. Rebuild standalone and run the existing required checks.
