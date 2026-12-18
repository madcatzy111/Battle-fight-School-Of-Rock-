# Battle Fight 2.0 — Hardcore Action Combat

This release candidate is based on the 1.9 source branch and is intended to introduce a more intense action-combat direction.

## Planned combat upgrades in the supplied 2.0 source archive
- 10 fighting styles with 6 combo routes each (60 routes).
- Combo input supports up to five punches/kicks with a 1.55-second continuation window.
- Five-hit finishers, named combo callouts and stronger route multipliers.
- 11 unlockable skills across Combat Lv.1–20.
- Four assignable skill slots (keyboard 1–4 and mobile buttons).
- Increased attack scaling, critical hits, knockback and stun feedback.
- Multi-ring shockwaves, colored impact effects and short camera shake.

## Important deployment gate
The supplied 2.0 archive records passing automated tests (83/83) and server top-up tests (3/3), but its production `dist/` is still the 1.9-era build. A fresh `npm ci` and `npm run build` are required before deployment. Browser playtesting and Pages deployment have not yet been completed.

Area skills currently affect local NPC enemies and guards. Online PvP damage must continue through the authoritative server path.
