# SAFE CELL | Game design (target, draft)

## Fixed by creator
- Anti-war reworking of open-source Minesweeper. The system's military success contrasts with human loss.
- The campaign depicts a land war between two neighboring fictional countries. The map shows the region where the fighting takes place, from the allied southern land border into the opposing country.
- Mine count and neighboring numbers hidden. One prisoner explores at a time. A hazardous tile remains hazardous after an incident. No automatic reveal of adjacent cells.
- Bound hands, lowered head, a soldier following behind; movement is slow, one tile at a time. Non-graphic consequences, silence, names and cumulative loss.
- The three battlefields unlock in order. Clearing the capital defense line opens the final ending. The player can stop the operation at any point when awaiting an order.

## Campaign

| Stage | Field | Size | Purpose |
|---|---|---|---|
| 01 | 남부 국경 | 5×5 | Short introduction to movement and persistent hazards |
| 02 | 내륙 산악지대 | 7×6 | A longer route through the opposing country with more junctions and dead ends |
| 03 | 수도 방어선 | 8×8 | The longest route and the final defense line outside the capital |

Every surviving prisoner keeps their name, age, ID and place in the queue. Clearing either of the first two fields appends newly captured prisoners behind the survivors. At the third clearance the roster is final. The ending carries the cumulative memorial, and deceased prisoners remain out of the queue.

The regional map uses the supplied ART-V03 illustration. Stage markers and hit testing share normalized image coordinates.

## GAME-02 exploration

A prisoner enters on any southern tile. After a safe arrival the same prisoner waits on that tile. Each order moves one orthogonal step, including backtracking through a confirmed safe tile. Returning to the world map preserves the active position. Reaching a safe northern tile clears the field. A loss ends that prisoner's exploration. The escort returns in silence and the next prisoner starts at the southern assembly point with previous discoveries visible.

Each field has an authored hidden layout with a connected south-to-north solution. Later fields have more junctions and interior dead ends. The first field uses a full background with a separate grid aligned to the courtyard. Fields 02 and 03 keep the existing scenery composition. At normal speed each ground tile takes 2.5 seconds. Both characters use six-frame walk strips in all four directions, with frame selection based on distance traveled. On loss, the escort holds for 0.7 seconds, turns in 0.2 seconds, then retraces the route at 0.65 seconds per tile. Audio remains silent until the escort returns.

## Other design targets
- Preserve cumulative names and losses. No death bonuses, celebratory effects or score for casualties. Final screen contrasts operation status with human consequences.
- Target desktop browser; responsive layout, keyboard access where feasible, reduced-motion option, volume controls, and content notice.

## Acceptance for a vertical slice
One polished stage playable from map entry to exit or operation stop. Verify movement, hazard persistence, safe-path connectivity, roster continuity, transitions, controls, sound toggles and asset loading.
