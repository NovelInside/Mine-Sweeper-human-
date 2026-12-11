# Mine Sweeper | Game design

## Fixed by creator
- Anti-war reworking of open-source Minesweeper. The system's military success contrasts with human loss.
- The campaign depicts a land war between two neighboring fictional countries. The map shows the region where the fighting takes place, from the allied southern land border into the opposing country.
- Mine count and neighboring numbers hidden. One prisoner explores at a time. A hazardous tile remains hazardous after an incident. No automatic reveal of adjacent cells.
- Bound hands, lowered head, a soldier following behind; movement is slow, one tile at a time. Non-graphic consequences, silence, names and cumulative loss.
- The three battlefields unlock in order. Clearing the capital defense line opens the final ending. The player can stop the operation even during movement. When the confirmation opens, movement pauses until the player cancels or ends the campaign.

## NARRATIVE-01

The title is **Mine Sweeper** with the subtitle **A CAMPAIGN OF SILENCE**. The title screen uses the approved first-field background and character sprites with typeset HTML text. The short briefing describes a land war between neighboring fictional countries, the prisoners' forced participation and the option to stop. Players advance to the map as soon as they choose.

The first command always starts normally. On later accepted commands, a prisoner may hesitate for 650 ms before moving. The effect is independent of the destination and occurs at most once per field, with at least seven commands between occurrences. The mixer falls silent during the pause and resumes when movement starts.

Success, failure and withdrawal have distinct ending text. All three display the campaign roster total, survivors, losses and the memorial with names, ages and fields. The player can return to the title or view the recorded campaign map.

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

Each field has an authored hidden layout with a connected south-to-north solution. Later fields have more junctions and interior dead ends. All three fields use full backgrounds. Their grids are projected onto the border courtyard, mountain pass and capital avenue using the same coordinates as pointer input, feet and ground effects. At normal speed each ground tile takes 2.5 seconds. Both characters use six-frame walk strips in all four directions, with frame selection based on distance traveled. On loss, the escort holds for 0.7 seconds, turns in 0.2 seconds, then retraces the route at 0.65 seconds per tile. A subdued impact and short breath play first. The following silence lasts until the escort returns. Ending music plays once.

## Other design targets
- Preserve cumulative names and losses. No death bonuses, celebratory effects or score for casualties. Final screen contrasts operation status with human consequences.
- Target desktop browser; responsive layout, keyboard access where feasible, reduced-motion option, volume controls, and content notice.

## Acceptance for a vertical slice
One polished stage playable from map entry to exit or operation stop. Verify movement, hazard persistence, safe-path connectivity, roster continuity, transitions, controls, sound toggles and asset loading.
