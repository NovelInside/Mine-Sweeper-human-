# Art guide (proposed; no new artwork generated)

Direction: original muted 2D illustrated pixel art, fixed three-quarter overhead camera, desaturated earth/olive/gray, readable silhouettes, restrained lighting. Avoid glossy UI and reward-like explosion effects. Approve one visual style sheet before generating a full asset set.

| Asset | Suggested source size | Requirements |
|---|---|---|
| World map | 1600×1000 | Original fictional geography; no labels baked in; nodes are code UI |
| Field background | 1600×1000 | Fixed camera, no characters, grid overlay handled in renderer |
| Terrain tiles | 64×64 or matched perspective tile | Repeatable, consistent lighting, safe/hazard visually indistinguishable until discovered |
| Prisoner and escort sprites | 64×96 per frame, draft | Same scale, transparent, consistent pivot, separate characters; idle/walk north/south/east/west; 4–6 frames per walk direction initially |
| Effects | 128×128 per frame, draft | Dust, smoke, subtle non-graphic aftermath |
| UI icons | SVG or PNG | Single visual language; no real insignia |

Sizes and camera are tentative; settle after one mockup and sprite test. Asset generation is separate from implementation. Use a reference sheet for consistent characters; crop, normalize pivots and inspect frame continuity before import. Document actual source, license and generation/edit process in ASSET_REGISTER.md. Do not generate all maps/animations before visual approval.
