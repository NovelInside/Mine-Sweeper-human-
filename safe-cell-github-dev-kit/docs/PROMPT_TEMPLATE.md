# Codex task template

Read AGENTS.md and the relevant docs. Work on the current repository, not a new project.

- Task ID:
- Goal (one observable outcome):
- Current problem (screenshot / steps / file if known):
- Requested change:
- Keep unchanged:
- Acceptance test:

Make only relevant changes. Run applicable tests and report actual results, changed files, assumptions and remaining issues. Do not merge into main automatically. No need to paste complete code in chat.

## First task
DEV-01: inspect the existing v0.2 baseline, then separate core game state/rules, campaign and map data, renderer/animation, audio and UI into coherent modules. Preserve baseline behavior, upstream attribution and relative paths. Add deterministic rule tests and a browser smoke test if the environment supports it. Do not redesign graphics, change balance, add levels or replace assets in this task. Report exact tests executed and known limitations. Open a reviewable PR when supported.
