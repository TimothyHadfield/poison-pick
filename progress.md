# Poison Pick: progress

## START HERE
**Live now: build 12 (2027-01-01), the current shared kits** (online e980ca45, fx 1.0.4). Back calls off a join that is still waiting for the host, and leaving it says nothing. Checks: `manager-data/briefs/kit-rollout-2026-12-31.md`.
**Build 5 (2026-12-30), fixes from a new-user test.** Older build notes follow.
- **"First to" buttons in Settings** were 22 px wide on a phone, now 44 (`.seg button[data-win]` only: a rule for every `.seg` button squeezed "Normal" in the sound kit's Effects speed).
- **Back button** (`js/back.mjs`, the same file in all 8 mini games): the phone's Back closes what is open one layer at a time (rules, Settings, the Online form) and asks "Quit this game?" / "Leave the room?" instead of leaving the site. `wireBack()` in app.mjs lists the layers: a new panel needs a line there.
- Letter tails (g, p, y) on the small button lines are no longer cut.
- Checks: new `tests/back-ui.mjs` 42 (fails on build 4), `npm test`, mutation. Not run: the real-Firestore test; Back in a live room on two real phones.
- **Tim's calls (plainest built):** the two questions' wording.

Built 2026-12-16 by one builder from the manager's brief (`Code Projects/manager-data/briefs/poison-pick-brief-2026-12-16.md`). **Build 4** (Settings shows "Build 4"): shared home wording (below). Build 3: polish pass + online (brief `manager-data/briefs/minigames-polish-brief-2026-12-16.md`; review in `docs/review-2026-12-16.md`).

## Build 4 (2026-12-16, in person + remote pass) — LIVE, commit `f425fb2`
- Brief `manager-data/briefs/minigames-inperson-remote-brief-2026-12-16.md`. Home now matches the other 7 mini games: a big warm **"Online: your own phones"** button (note "apart or in the same room") on top, then the label **"Together: one phone"** over the seg **2 players / Vs computer** (the 3-way seg lost its "Online" part), names, Play. Online form gets a Back button (returns to the last one-phone mode, `settings.back`). Rules sheet says the same two names.
- Remote checked: online already needs nothing said out loud (secret picks and eating on each phone), so no game change. One phone keeps its covers (needed for secret picks).
- Checks build 4: `npm test` 15/15; phone-view 393 (home, online form) and 1440 desktop: no console errors, no overflow, no scroll; LIVE `tests/two-browsers.mjs` all ok (14).

## Build 3 (2026-12-16, polish pass)
- **Online** (shared `_online` kit, gameId `poison-pick`, online.js stamp `9e5f984d`, copied unchanged): Play → **Online** → name, **Make a room** (2-digit code, first to = your Settings value), **Find players** (kit button + live list), code box + Join. Lobby: big code, who's in, Start (host, needs 2 people), Leave. Each phone picks its poison at the same time and sees only its own pick (locked, like vs computer); no covers. Next round / Play again from either phone; Leave in the over screen and Settings. `js/game.mjs` = the kit shape (secret picks in `privateView`, poisons public only after the round). A seat the kit hands to a computer (person away 60 s) plays at random and never presses Next/Play again ("pass"). Reload puts you back in the room (`resume`).
- **The bite**: Eat (any mode, also the computer's and the other phone's bites) lifts and wobbles the treat for 0.85 s with a heartbeat sound, then crunch + a green "Safe" that floats up, or the poison.
- **"1 in N is poison"** on the Eat button once a treat is tapped (`poisonOdds` = 1 / what the mover may eat).
- Home line under the title; **record vs the computer** ("record 2–1") on the Play button (`poison:record`).

- Live: https://timothyhadfield.github.io/poison-pick/ (repo TimothyHadfield/poison-pick, Pages from main / root)
- Tim's intent: `direction.md`. Second of the "mini games" kind (social-media trend games made digital), after Bottle Pour.
- Look and structure copied from `Board and Card Games/Bottle_Pour` (itself from Yacht): same colours, tabs Play / Odds / Settings, buttons, sheets, kits.

## What is built
- **Piles**: 12-20 treats a round (random), one of 6 themes drawn in SVG (`js/treats.mjs`): candies, cupcakes, donuts, cookies, gummy bears, macarons. Each theme has 36-96 variants (colour, sprinkles/dots/drizzle/stripes, filling, a bite, a missing ear); a pile never repeats a variant. A new theme (never the same as last round) and a new scatter each round.
- **Rules** (`js/poison.mjs`): each player secretly picks the poison for the other; turns eating one each; eat the one picked against you = lose the round, other player +1. Your own pick is locked for you. Same pick for both = new pile, both pick again. Starter alternates every round. First to 3 (Settings: 3 / 5 / 7).
- **One phone, passed (2 players)**: a cover screen before each secret pick ("Hand the phone to Ana / Ben: don't look", then "Ana: I'm ready"), and one more before eating starts ("Both poisons are in"). While eating, the shared screen marks nothing. A **Hold: yours** button shows the mover's own pick (a lock badge) only while held. Tapping your own pick and pressing Eat is refused with "That's your own poison: pick another." (this tells the other player, so it's the forgetful player's own loss).
- **Vs computer**: it picks your poison at random and eats at random from what it may eat (never its own pick); it never sees your pick. Your own pick is always shown locked (dimmed + lock badge) and can't be tapped. You always sit on the left.
- **Round end**: "Poisoned!" big message, the eaten poison glows purple with a skull, both picks show a skull in the picker's colour, custom `poison` sound + vibration; game end: win/lose celebration and a Results sheet (who went first, how many eaten, who got the point).
- **2026-12-30: shared `online.js` a77165e1** (build 7), copied unchanged. Nothing to see here: its fix is for finished games, and `isOver()` never says yes in this game (Play again stays open).
- **2026-12-30: game-pwa kit 1.5.0** (build 6): the "New version" check no longer fires on a deploy that didn't happen. A newer server date is only a hint now; the live files must really differ (`js/pwa.js`, `sw.js`, `tools/pwa-check.mjs` copied unchanged).
- Odds tab: exact chance the first eater is poisoned for piles 12-20 with random play (even n: n / (2(n-1)), odd n: 50%), checked by 40,000 random rounds in the tests. Settings: first to, vibration, `_fx` sound kit, rules, all games, quit, build stamp. PWA kit (offline, update pill, auto-update when no game runs). Game saved in localStorage (`poison:game`, `poison:settings`); a reload mid-secret-pick goes back to the cover.

## Checks run (all 2026-12-16)
- Build 3: `npm test` 15 pass (6 new in `tests/game.test.mjs`: simultaneous secret picks + secrecy, same pick → new pile, poisoning/next round, 200 random online games to first-to 3/5/7 + Play again + JSON-safe + no leaks, away-computer never presses on, the 1-in-N odds). `node tools/mutation-check.mjs` 23/23 (8 new breaks in game.mjs, each failing a test). `pwa-check` 18/18. `node tests/two-browsers.mjs <url>` (two WebKit phones on the REAL Firestore, throwaway room, both leave at the end): 2-digit code, Find players lists the room and one tap joins, same pick → new pile on both, each phone holds only its own pick, 1-in-N shown, a whole game to 3 with the same score on both, Play again on both, no sideways scroll, no page errors. Headless play at 393 and 1440 (bite, odds, home, online form, lobby) looked at.
- `npm test`: 9 pass. `node tools/mutation-check.mjs`: 15 of 15 rule breaks caught (own pick not locked, wrong poison kills, poison doesn't end the round, point to the loser, turn doesn't pass, re-eat, same pick allowed, re-pick keeps picks, first to 2/4, starter doesn't alternate, round starts with player 0, points after the game, odds off by one, computer eats its own).
- `node tools/pwa-check.mjs` (WebKit 393): 18/18, build 1.
- phone-view (WebKit iPhone 15 393x659, iPhone 15 landscape, 1440x900) against a local server: setup, cover, secret pick with selection, refused own-pick toast, turns, peek (lock shows only while held), same-pick re-pick (new pile, cover back), result after reload, a whole game vs computer to "over" (4-5 rounds, starters 0,1,0,1,0, no own pick ever tappable, results sheet), Odds, Settings. No console errors, no sideways overflow, no page scroll on the game screen.

## NOT verified
- Build 3: online on real iPhones; a player leaving mid-game (the away-computer path is only unit-tested); host hand-over; the heartbeat sound on a phone speaker; online quota per game not measured with the kit's cost tool (about 1 write per pick/bite, small).
- A real iPhone: the feel of tapping small treats on a 20-treat pile, the hold-to-peek with a real thumb, sounds.
- Real two-person play (is one cover per secret pick enough; do people forget their own pick).
- Home-screen install.

## Decisions waiting for Tim (defaults are in place)
1. Name "Poison Pick" (repo `poison-pick`).
2. One phone: own pick revealed only by holding "Hold: yours"; a mis-tap on your own pick is refused out loud.
3. Pile size random 12-20 each round; 6 themes; first to 3 with 5 and 7 in Settings.
4. Computer: one level, fully random (no levels to measure).
5. Icon (green candy with a skull, purple bubbles) and the purple "Poisoned!" colour.
6. (build 3) Bite suspense 0.85 s with a heartbeat; "1 in N is poison" on the Eat button; the home line wording; record vs computer on the Play button.
7. (build 3) Online: Start needs 2 people (no computer fill-in); first-to comes from the host's Settings; the away-computer plays at random after the kit's default 60 s.

## Cut / to add
- `_profile` game log (optional).

## Standing instructions
- Kit files are unchanged copies (list in CLAUDE.md).
- Bump `data-version` and the `?v=` tags in `index.html` on every deploy that changes files.

## Traps
- The parent folder is not a repo: run git only inside `Poison_Pick` (or its worktree).
- `.it` buttons are built once per pile (`buildPile`) and then only get classes (`updatePile`). An eaten treat gets `.eaten` (animation) live, `.gone` when rebuilt; the fatal treat must stay visible after a reload.
- `FX.init` already plays a click for every button: don't add another on treat taps.
- `PWA.safeToReload` is true only with no game or a finished game (and not in a room).
- Online `G` is rebuilt from each snapshot (`netToG`); the other player's secret pick is a stand-in id `n` (matches no treat) so `ready`/`canPick`/`legal` work unchanged. Never put the real one there.
- `tests/two-browsers.mjs` writes to the REAL shared Firestore (a throwaway room, left at the end). Don't loop it.
- `tools/mutation-check.mjs` copes with CRLF checkouts (a break text with `\n` is retried as `\r\n`).

## Rejected
- (none yet)
