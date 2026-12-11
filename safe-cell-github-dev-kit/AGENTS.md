# SAFE CELL - AI development instructions

## Source of truth
- Read docs/GAME_DESIGN.md, docs/ART_GUIDE.md, docs/AUDIO_GUIDE.md and docs/BACKLOG.md as relevant. The current v0.2 files are a working baseline, not the target architecture.
- Keep upstream/ and LICENSE intact. Preserve and document actual reused upstream logic and attribution. Update the Korean product description and development log only for verified changes.
- This is a fictional anti-war game. Avoid real nations, real military procedures, graphic gore, kill rewards, or treating deaths as achievements.

## Workflow
- One issue / one coherent change. Inspect current files and tests before editing. Modify only relevant files; no blanket regeneration or unrelated refactor.
- First separate the baseline into core state/rules, campaign data, renderer, animation, UI, and audio. Retain the browser-playable baseline behavior unless the issue explicitly changes it. Prefer static ES modules and relative paths compatible with GitHub Pages. No new dependencies without a stated reason.
- Keep game rules independent of artwork and audio. Keep asset references in a manifest. Use data-driven map files, not per-map UI code. Preserve save compatibility or document migrations.
- Test each change. For rules, test with deterministic fictional boards; for UI, use browser smoke tests and inspect screenshots if available. Report commands/results honestly. Never claim a test was run if it was not.
- Do not publish changes to main without owner review. Use a feature branch / PR when supported. Record changed files, behavior, tests, remaining limitations, and decisions in the PR. Keep response concise; do not paste entire source code unless asked.
- Do not expose secrets or include unlicensed third-party assets. Keep provenance in docs/ASSET_REGISTER.md. Do not claim placeholder or planned assets are finished.
