# Poison Pick: chat log

## 2026-12-16: first build (builder from the manager's brief)
- Started the site: handoff files and direction; repo + Pages.
- Built rules (`js/poison.mjs`), treats and piles (`js/treats.mjs`), page (`js/app.mjs`), tests (9) and mutation check (15/15); kits copied from `_fx` and `_pwa`; look copied from Bottle Pour.
- Found by screenshots: the macaron shells floated apart from the filling (fixed), the toast covered the action button (moved to the top), the poisoned treat vanished after a reload (fixed in build 2), badges clipped at the table edge (treats now clamped inside).
- Online skipped: `_online` README has no "Find players" yet.
- Live builds 1 and 2 pushed; PWA check 18/18; phone-view at 393, landscape and 1440.

## 2026-12-16: polish pass + online (builder, minigames-polish brief)
- Played it headless; review in `docs/review-2026-12-16.md` (the bite had no suspense; no sense of rising danger; no online).
- Build 3: online (kit + Find players + 2-digit codes, `js/game.mjs`), bite suspense, 1-in-N on Eat, home line, record vs computer. Tests 15, mutation 23/23, pwa 18/18, two-browser on real Firestore.
- Bug found by the two-browser run: online `canPick` was always false because the other pick was unknown (-1 = not ready); fixed with a stand-in id past the pile.

## 2026-12-16: in person + remote pass, build 4 (builder, brief `manager-data/briefs/minigames-inperson-remote-brief-2026-12-16.md`)
- Tim: "make each one supported so that you can play in person well and easily, but also a remot option". Online already needs no talking. Home restructured to the wording shared by all 8 mini games: big "Online: your own phones" button, then "Together: one phone" over 2 players / Vs computer. Live f425fb2.

## 2026-12-30: new-user fixes, build 5 (builder, manager's brief)
- Asked: the 22 px "First to" buttons, Back left the site. Both fixed; `js/back.mjs` and `tests/back-ui.mjs` are the same files in all 8 mini games.

## 2027-01-01: shared kits, build 12 (builder rollout-C)
- online e980ca45, fx 1.0.4; Back calls off a join in progress, no message after leaving one.
