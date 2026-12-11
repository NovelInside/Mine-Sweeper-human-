# SAFE CELL | Game design (target, draft)

## Fixed by creator
- Anti-war reworking of open-source Minesweeper. The system's military success contrasts with human loss.
- 12 columns × 10 rows per battlefield; friendly side south, opposing side north.
- Mine count and neighboring numbers hidden. One prisoner explores at a time. A hazardous tile remains hazardous after an incident. No automatic reveal of adjacent cells.
- Bound hands, lowered head, a soldier following behind; movement is slow, one tile at a time. Non-graphic consequences, silence, names and cumulative loss.
- Campaign world map, sequential battlefields, additional prisoners after each completed field, ending at the fictional enemy capital. Preserve option to stop the operation.

## Proposed, awaiting creator approval
- Each field is a designed maze of hidden fictional hazard cells with connected safe corridors, turns and dead ends. Start by making one carefully paced stage rather than generating five untested maps. Use a deterministic reachability check from the allowed start to an exit. Map density and resource counts must be tuned through playtests, not real-world military references.
- Use map data (width, height, entry cells, exit cells, abstract hazard grid, theme, prisoner allocation, text, asset IDs). Validate size, entry/exit, and reachability; hide the answer in the player interface. No real military modeling.
- Five proposed fictional themes: abandoned farmland, ruined village, forest, pass, capital outskirts. Exact map layouts, number of stages, starting prisoners, pacing and reward counts are provisional.
- Preserve cumulative names and losses. No death bonuses, celebratory effects or score for casualties. Final screen contrasts operation status with human consequences.
- Target desktop browser; responsive layout, keyboard access where feasible, reduced-motion option, volume controls, and content notice.

## Acceptance for a vertical slice
One polished stage playable from map entry to exit or operation stop. Movement, hazard persistence, safe-path connectivity, losses, transition, controls, sound toggles and asset loading tested. Other stages added after approval.
