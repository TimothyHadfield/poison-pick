// Rules of Poison Pick. Run: npm test (node --test).
import test from "node:test";
import assert from "node:assert/strict";
import { CFG, newMatch, newRound, setPoison, samePoison, ready, repick, canPick, legal, pick, endRound, botPoison, botPick, starterLoses } from "../js/poison.mjs";

// seeded random numbers so a failure can be replayed
function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// a round of a real pile size with both secret picks made
function roundWith(m, n, p0, p1) { const r = newRound(m, n); setPoison(r, 0, p0); setPoison(r, 1, p1); return r; }
// play a round out at random; returns the round
function playOut(m, n, rnd) {
  const r = roundWith(m, n, botPoison(n, rnd), botPoison(n, rnd));
  while (samePoison(r)) { repick(r); setPoison(r, 0, botPoison(n, rnd)); setPoison(r, 1, botPoison(n, rnd)); }
  while (!r.over) assert.ok(pick(r, r.turn, botPick(r, r.turn, rnd)));
  return r;
}

test("your own poison is locked for you", () => {
  const m = newMatch(), r = roundWith(m, 16, 5, 9);        // player 0 chose 5 (poison for player 1), player 1 chose 9
  assert.equal(r.turn, 0);
  assert.equal(canPick(r, 0, 5), false);
  assert.equal(pick(r, 0, 5), null);
  assert.equal(r.eaten.length, 0, "a refused pick eats nothing");
  assert.equal(r.turn, 0, "a refused pick keeps the turn");
  assert.ok(!legal(r, 0).includes(5));
  assert.equal(legal(r, 0).length, 15);
  assert.equal(pick(r, 0, 2), "safe");
  assert.equal(canPick(r, 1, 9), false, "player 1's own choice is locked for player 1");
  assert.equal(canPick(r, 1, 5), true, "but player 0's choice is open to player 1");
});

test("picking the poison meant for you loses the round and gives the other player the point", () => {
  const m = newMatch(), r = roundWith(m, 12, 3, 7);
  assert.equal(pick(r, 0, 1), "safe");
  assert.equal(pick(r, 1, 3), "poison", "player 1 eats player 0's choice");
  assert.equal(r.over, true);
  assert.equal(r.loser, 1);
  assert.equal(endRound(m, r), 0);
  assert.deepEqual(m.points, [1, 0]);
  const r2 = roundWith(m, 20, 0, 19);                      // round 2: player 1 starts
  assert.equal(r2.turn, 1);
  assert.equal(pick(r2, 1, 4), "safe");
  assert.equal(pick(r2, 0, 19), "poison", "player 0 eats player 1's choice");
  assert.equal(endRound(m, r2), 1);
  assert.deepEqual(m.points, [1, 1]);
});

test("turns: only the player to move, nothing twice, nothing after the round ends", () => {
  const m = newMatch(), r = roundWith(m, 14, 0, 1);
  assert.equal(pick(r, 1, 6), null, "not your turn");
  assert.equal(pick(r, 0, 6), "safe");
  assert.equal(r.turn, 1);
  assert.equal(pick(r, 1, 6), null, "already eaten");
  assert.equal(pick(r, 1, 14), null, "not in the pile");
  assert.equal(pick(r, 1, 7), "safe");
  assert.equal(pick(r, 0, 1), "poison");
  assert.equal(pick(r, 1, 8), null, "round is over");
  assert.equal(setPoison(r, 0, 3), false, "no new secret pick after the round");
});

test("no eating before both secret picks are in", () => {
  const m = newMatch(), r = newRound(m, 12);
  assert.equal(ready(r), false);
  assert.equal(pick(r, 0, 4), null);
  setPoison(r, 0, 2);
  assert.equal(ready(r), false);
  assert.equal(pick(r, 0, 4), null);
  setPoison(r, 1, 11);
  assert.equal(ready(r), true);
  assert.equal(pick(r, 0, 4), "safe");
  assert.equal(setPoison(r, 1, 4), false, "picks can't change once eating has started");
});

test("the same poison for both means both pick again", () => {
  const m = newMatch(), r = roundWith(m, 15, 6, 6);
  assert.equal(samePoison(r), true);
  assert.equal(ready(r), false);
  assert.equal(pick(r, 0, 1), null, "no eating with the same poison");
  assert.equal(repick(r, 18), true);
  assert.deepEqual(r.poison, [-1, -1]);
  assert.equal(r.n, 18, "a new pile");
  assert.equal(r.repicks, 1);
  setPoison(r, 0, 6); setPoison(r, 1, 17);
  assert.equal(ready(r), true);
  assert.equal(repick(r), false, "different picks are kept");
  assert.deepEqual(r.poison, [6, 17]);
});

test("first to 3 wins by default; first to 5 when set", () => {
  assert.equal(CFG.win, 3);
  const m = newMatch();
  const lose = (loser) => { const r = roundWith(m, 12, 0, 1); r.turn = loser; pick(r, loser, loser === 0 ? 1 : 0); assert.equal(r.loser, loser); return endRound(m, r); };
  lose(1); lose(0); lose(1);
  assert.deepEqual(m.points, [2, 1]);
  assert.equal(m.over, false);
  lose(1);
  assert.equal(m.over, true);
  assert.equal(m.winner, 0);
  assert.equal(m.hist.length, 4);
  assert.equal(lose(0), -1, "no points after the game is over");
  assert.deepEqual(m.points, [3, 1]);
  const m5 = newMatch(5);
  for (let k = 0; k < 4; k++) { const r = roundWith(m5, 12, 0, 1); r.turn = 0; pick(r, 0, 1); endRound(m5, r); }
  assert.deepEqual(m5.points, [0, 4]);
  assert.equal(m5.over, false);
  const r = roundWith(m5, 12, 0, 1); r.turn = 0; pick(r, 0, 1); endRound(m5, r);
  assert.equal(m5.over, true);
  assert.equal(m5.winner, 1);
});

test("who goes first alternates every round", () => {
  const m = newMatch(7), rnd = rng(7), starts = [];
  for (let k = 0; k < 6; k++) { const r = playOut(m, 12 + k, rnd); starts.push(r.eaten.length % 2 ? r.loser : 1 - r.loser); endRound(m, r); assert.equal(m.hist[k].starter, k % 2); }
  assert.deepEqual(starts, [0, 1, 0, 1, 0, 1]);
  assert.equal(m.starter, 0);
  assert.equal(newRound(m, 12).turn, m.starter);
});

test("every round ends with the poison meant for the loser, and the computer only eats what it may", () => {
  const rnd = rng(42);
  for (let g = 0; g < 400; g++) {
    const n = CFG.minN + (g % (CFG.maxN - CFG.minN + 1)), m = newMatch();
    const r = playOut(m, n, rnd);
    assert.equal(r.eaten.at(-1), r.poison[1 - r.loser]);
    assert.ok(r.eaten.length <= n - 1, "at least one object (the loser's own choice) is never eaten");
    assert.equal(new Set(r.eaten).size, r.eaten.length);
    r.eaten.forEach((id, k) => { const who = (r.eaten.length - 1 - k) % 2 === 0 ? r.loser : 1 - r.loser; assert.notEqual(id, r.poison[who], "nobody ate their own choice"); });
  }
});

test("exact odds: who goes first, checked by hand and by 40,000 random rounds", () => {
  // by hand: 3 objects (1 harmless): the starter loses 1/2; 4 objects: 1/3 + 2/3 * 1/2 = 2/3
  assert.equal(starterLoses(2), 1);
  assert.equal(starterLoses(3), 0.5);
  assert.ok(Math.abs(starterLoses(4) - 2 / 3) < 1e-12);
  // even piles: n / (2(n-1)); odd piles: exactly a half
  assert.ok(Math.abs(starterLoses(12) - 12 / 22) < 1e-12);
  assert.ok(Math.abs(starterLoses(20) - 20 / 38) < 1e-12);
  assert.ok(Math.abs(starterLoses(13) - 0.5) < 1e-12);
  const rnd = rng(9);
  for (const n of [12, 13]) {
    let lost = 0; const N = 20000;
    for (let k = 0; k < N; k++) { const m = newMatch(); if (playOut(m, n, rnd).loser === m.starter) lost++; }
    assert.ok(Math.abs(lost / N - starterLoses(n)) < 0.012, `n=${n}: simulated ${lost / N} vs exact ${starterLoses(n)}`);
  }
});
