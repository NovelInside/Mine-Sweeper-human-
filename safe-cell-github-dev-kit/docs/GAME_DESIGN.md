# SAFE CELL | Game design (target, draft)

## Fixed by creator
- Anti-war reworking of open-source Minesweeper. The system's military success contrasts with human loss.
- Fields in campaign order are 5×5, 7×6, 8×8, 10×9 and 12×10; friendly side south, opposing side north.
- Mine count and neighboring numbers hidden. One prisoner explores at a time. A hazardous tile remains hazardous after an incident. No automatic reveal of adjacent cells.
- Bound hands, lowered head, a soldier following behind; movement is slow, one tile at a time. Non-graphic consequences, silence, names and cumulative loss.
- Campaign world map, sequential battlefields, additional prisoners after each completed field, ending at the fictional enemy capital. Preserve option to stop the operation.

## GAME-02 exploration

A prisoner enters on any southern tile. After a safe arrival the same prisoner waits on that tile. Each order moves one orthogonal step, including backtracking through a confirmed safe tile. Returning to the world map preserves the active position. Reaching a safe northern tile clears the field. A loss ends that prisoner's exploration. The escort returns in silence and the next prisoner starts at the southern assembly point with previous discoveries visible.

Each field has an authored hidden layout with a connected south-to-north solution. Later fields have more junctions and interior dead ends. The renderer keeps a common ground scale and places scenery outside the grid. At normal speed each ground tile takes 2.5 seconds. The six north-facing poses follow distance traveled.

## Other design targets
- Five proposed fictional themes: abandoned farmland, ruined village, forest, pass, capital outskirts. Exact map layouts, number of stages, starting prisoners, pacing and reward counts are provisional.
- Preserve cumulative names and losses. No death bonuses, celebratory effects or score for casualties. Final screen contrasts operation status with human consequences.
- Target desktop browser; responsive layout, keyboard access where feasible, reduced-motion option, volume controls, and content notice.

## Acceptance for a vertical slice
One polished stage playable from map entry to exit or operation stop. Movement, hazard persistence, safe-path connectivity, losses, transition, controls, sound toggles and asset loading tested. Other stages added after approval.
