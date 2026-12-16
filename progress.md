# Poison Pick: progress

## START HERE
Built 2026-12-16 by one builder from the manager's brief (`Code Projects/manager-data/briefs/poison-pick-brief-2026-12-16.md`). **Live, build 2** (Settings shows "Build 2"); code commit `359f465`.

- Live: https://timothyhadfield.github.io/poison-pick/ (repo TimothyHadfield/poison-pick, Pages from main / root)
- Tim's intent: `direction.md`. Second of the "mini games" kind (social-media trend games made digital), after Bottle Pour.
- Look and structure copied from `Board and Card Games/Bottle_Pour` (itself from Yacht): same colours, tabs Play / Odds / Settings, buttons, sheets, kits.

## What is built
- **Piles**: 12-20 treats a round (random), one of 6 themes drawn in SVG (`js/treats.mjs`): candies, cupcakes, donuts, cookies, gummy bears, macarons. Each theme has 36-96 variants (colour, sprinkles/dots/drizzle/stripes, filling, a bite, a missing ear); a pile never repeats a variant. A new theme (never the same as last round) and a new scatter each round.
- **Rules** (`js/poison.mjs`): each player secretly picks the poison for the other; turns eating one each; eat the one picked against you = lose the round, other player +1. Your own pick is locked for you. Same pick for both = new pile, both pick again. Starter alternates every round. First to 3 (Settings: 3 / 5 / 7).
- **One phone, passed (2 players)**: a cover screen before each secret pick ("Hand the phone to Ana / Ben: don't look", then "Ana: I'm ready"), and one more before eating starts ("Both poisons are in"). While eating, the shared screen marks nothing. A **Hold: yours** button shows the mover's own pick (a lock badge) only while held. Tapping your own pick and pressing Eat is refused with "That's your own poison: pick another." (this tells the other player, so it's the forgetful player's own loss).
- **Vs computer**: it picks your poison at random and eats at random from what it may eat (never its own pick); it never sees your pick. Your own pick is always shown locked (dimmed + lock badge) and can't be tapped. You always sit on the left.
- **Round end**: "Poisoned!" big message, the eaten poison glows purple with a skull, both picks show a skull in the picker's colour, custom `poison` sound + vibration; game end: win/lose celebration and a Results sheet (who went first, how many eaten, who got the point).
- Odds tab: exact chance the first eater is poisoned for piles 12-20 with random play (even n: n / (2(n-1)), odd n: 50%), checked by 40,000 random rounds in the tests. Settings: first to, vibration, `_fx` sound kit, rules, all games, quit, build stamp. PWA kit (offline, update pill, auto-update when no game runs). Game saved in localStorage (`poison:game`, `poison:settings`); a reload mid-secret-pick goes back to the cover.

## Checks run (all 2026-12-16)
- `npm test`: 9 pass. `node tools/mutation-check.mjs`: 15 of 15 rule breaks caught (own pick not locked, wrong poison kills, poison doesn't end the round, point to the loser, turn doesn't pass, re-eat, same pick allowed, re-pick keeps picks, first to 2/4, starter doesn't alternate, round starts with player 0, points after the game, odds off by one, computer eats its own).
- `node tools/pwa-check.mjs` (WebKit 393): 18/18, build 1.
- phone-view (WebKit iPhone 15 393x659, iPhone 15 landscape, 1440x900) against a local server: setup, cover, secret pick with selection, refused own-pick toast, turns, peek (lock shows only while held), same-pick re-pick (new pile, cover back), result after reload, a whole game vs computer to "over" (4-5 rounds, starters 0,1,0,1,0, no own pick ever tappable, results sheet), Odds, Settings. No console errors, no sideways overflow, no page scroll on the game screen.

## NOT verified
- A real iPhone: the feel of tapping small treats on a 20-treat pile, the hold-to-peek with a real thumb, sounds.
- Real two-person play (is one cover per secret pick enough; do people forget their own pick).
- Home-screen install.

## Decisions waiting for Tim (defaults are in place)
1. Name "Poison Pick" (repo `poison-pick`).
2. One phone: own pick revealed only by holding "Hold: yours"; a mis-tap on your own pick is refused out loud.
3. Pile size random 12-20 each round; 6 themes; first to 3 with 5 and 7 in Settings.
4. Computer: one level, fully random (no levels to measure).
5. Icon (green candy with a skull, purple bubbles) and the purple "Poisoned!" colour.

## Cut / to add
- Online with a friend: `_online`'s README had no "Find players" yet when this was built. Add when the kit has it.
- `_profile` game log (optional).

## Standing instructions
- Kit files are unchanged copies (list in CLAUDE.md).
- Bump `data-version` and the `?v=` tags in `index.html` on every deploy that changes files.

## Traps
- The parent folder is not a repo: run git only inside `Poison_Pick` (or its worktree).
- `.it` buttons are built once per pile (`buildPile`) and then only get classes (`updatePile`). An eaten treat gets `.eaten` (animation) live, `.gone` when rebuilt; the fatal treat must stay visible after a reload.
- `FX.init` already plays a click for every button: don't add another on treat taps.
- `PWA.safeToReload` is true only with no game or a finished game.

## Rejected
- (none yet)
