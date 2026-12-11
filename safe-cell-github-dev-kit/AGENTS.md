# SAFE CELL - AI development instructions

## Source of truth
- Read docs/GAME_DESIGN.md, docs/ART_GUIDE.md, docs/AUDIO_GUIDE.md and docs/BACKLOG.md as relevant. The current v0.2 files are a working baseline, not the target architecture.
- Keep upstream/ and LICENSE intact. Preserve and document actual reused upstream logic and attribution. Update the Korean product description and development log only for verified changes.
- This is a fictional anti-war game. Avoid real nations, real military procedures, graphic gore, kill rewards, or treating deaths as achievements.

## Workflow
- Fetch the latest `origin/main` and start a feature branch from it. Inspect the current code and tests. Preserve existing behavior outside the requested change.
- Obtain the creator’s approval before implementing a major design change or a change to core game rules. Record the approved scope in the PR.
- Maintain the separation of core state/rules, campaign data, renderer, animation, UI, and audio. Retain the browser-playable baseline behavior unless the issue explicitly changes it. Prefer static ES modules and relative paths compatible with GitHub Pages. No new dependencies without a stated reason.
- Keep game rules independent of artwork and audio. Keep asset references in a manifest. Use data-driven map files, not per-map UI code. Preserve save compatibility or document migrations.
- Update `docs/BACKLOG.md` and `개발과정.md` with the task status and verified changes.
- Run `npm test` in this directory. Rebuild `standalone.html` and run `tests/browser_smoke.py` and `tests/browser_art.py` against both `index.html` and `standalone.html` on a local static server. Use deterministic boards for rule tests and inspect screenshots for visual changes.
- Open a PR to `main`. Wait for the GitHub Actions workflow `Game tests` to report success for both `Unit tests` and `Browser tests` on the current PR revision, together with any other required checks.
- Once the tests pass, confirm the PR is mergeable and any required creator approval covers the change. Enable GitHub auto-merge for that tested revision (for example, `gh pr merge --auto --merge --match-head-commit <tested-head-sha> <pr>`). Keep the PR open if checks fail, are missing or pending, or there is a merge conflict. After a fix or conflict resolution, run the checks on the updated revision before enabling auto-merge. Respect repository protections.
- In chat, give a concise summary of changes and actual test results with the PR link. Keep full source and diffs in the PR.
- Do not expose secrets or include unlicensed third-party assets. Keep provenance in docs/ASSET_REGISTER.md. Do not claim placeholder or planned assets are finished.
