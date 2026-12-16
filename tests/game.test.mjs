// Online game (js/game.mjs, the shape the _online kit wants). Run: npm test.
import test from "node:test";
import assert from "node:assert/strict";
import { game, poisonOdds } from "../js/game.mjs";
import { CFG, newMatch, newRound, setPoison } from "../js/poison.mjs";

function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const seats = [{ kind: "human", name: "Ana" }, { kind: "human", name: "Ben" }];
const copy = (s) => JSON.parse(JSON.stringify(s));
const act = (s, seat, a, r) => game.apply(copy(s), seat, a, r);

test("both pick at the same time; nobody else's pick is ever in what they can see", () => {
  const R = rng(1); let s = game.setup(2, { win: 3 }, R, seats);
  assert.deepEqual(game.toAct(s), [0, 1], "both pick at once");
  assert.ok(s.pile.items.length >= CFG.minN && s.pile.items.length <= CFG.maxN);
  s = act(s, 0, { t: "poison", id: 4 }, R);
  assert.deepEqual(game.toAct(s), [1]);
  const pub = JSON.stringify(game.publicView(s)), ben = JSON.stringify(game.privateView(s, 1));
  assert.equal(game.publicView(s).poison, null, "no poison on the table");
  assert.deepEqual(game.publicView(s).picked, [true, false]);
  assert.ok(!/"mine"/.test(pub) && ben === "{}", "Ana's pick is in no one else's view");
  assert.deepEqual(game.privateView(s, 0), { mine: 4 });
  s = act(s, 1, { t: "poison", id: 9 }, R);
  assert.equal(s.phase, "turns");
  assert.deepEqual(game.privateView(s, 1), { mine: 9 });
  assert.equal(game.publicView(s).poison, null, "still hidden while eating");
  assert.throws(() => act(s, 1 - s.r.turn, { t: "eat", id: 0 }, R), /Not your turn/);
  const t = s.r.turn;
  assert.throws(() => act(s, t, { t: "eat", id: t === 0 ? 4 : 9 }, R), /can't eat/, "your own pick is locked");
});

test("same pick for both: a new pile, both pick again", () => {
  const R = rng(2); let s = game.setup(2, {}, R, seats);
  const pile0 = JSON.stringify(s.pile);
  s = act(s, 0, { t: "poison", id: 3 }, R); s = act(s, 1, { t: "poison", id: 3 }, R);
  assert.equal(s.phase, "secret");
  assert.deepEqual(s.r.poison, [-1, -1]);
  assert.equal(s.same, 1);
  assert.notEqual(JSON.stringify(s.pile), pile0, "new pile");
  assert.equal(s.r.n, s.pile.items.length);
  assert.deepEqual(game.toAct(s), [0, 1]);
});

test("a poisoning scores, shows both picks, and either player starts the next round", () => {
  const R = rng(3); let s = game.setup(2, { win: 3 }, R, seats);
  s = act(s, 0, { t: "poison", id: 1 }, R); s = act(s, 1, { t: "poison", id: 2 }, R);
  const t = s.r.turn;                               // starter eats the poison meant for them
  s = act(s, t, { t: "eat", id: t === 0 ? 2 : 1 }, R);
  assert.equal(s.phase, "result");
  assert.equal(s.m.points[1 - t], 1);
  assert.deepEqual(game.publicView(s).poison, [1, 2], "both picks shown after the round");
  assert.deepEqual(s.bite, { seat: t, id: t === 0 ? 2 : 1, k: 1, res: "poison" });
  assert.deepEqual(game.toAct(s), [0, 1]);
  const s2 = act(s, 1, { t: "next" }, R);
  assert.equal(s2.phase, "secret"); assert.equal(s2.r.turn, 1 - t, "starter alternates"); assert.equal(s2.bite, null);
  assert.throws(() => act(s2, 0, { t: "next" }, R));
});

test("random online games end at the set points, then Play again; JSON-safe; secrets never leak", () => {
  const R = rng(4);
  for (let g = 0; g < 200; g++) {
    const win = CFG.wins[g % 3];
    let s = game.setup(2, { win }, R, seats), steps = 0;
    while (s.phase !== "over") {
      assert.ok(++steps < 5000, "no stuck game");
      const who = game.toAct(s);
      assert.ok(who.length > 0, "someone can always move");
      const seat = who[Math.floor(R() * who.length)];
      const pub = game.publicView(s);
      if (s.phase === "secret" || s.phase === "turns") {
        const theirs = game.privateView(s, 1 - seat);
        assert.ok(pub.poison === null && !("poison" in pub.m) && JSON.stringify(pub.m).indexOf("mine") < 0, "no pick on the table");
        assert.deepEqual(Object.keys(theirs), s.r.poison[1 - seat] >= 0 ? ["mine"] : []);
        if (theirs.mine != null) assert.equal(theirs.mine, s.r.poison[1 - seat], "the other phone holds only its own pick");
      }
      const a = s.phase === "result" ? { t: "next" } : game.bot({ pub, mine: game.privateView(s, seat) }, seat, R);
      s = act(s, seat, a, R);
    }
    assert.equal(Math.max(...s.m.points), win);
    assert.equal(s.m.points[s.m.winner], win);
    assert.deepEqual(copy(s), s);
    const s2 = act(s, 0, { t: "again", g: s.gameNo }, R);
    assert.deepEqual(s2.m.points, [0, 0]); assert.equal(s2.m.win, win); assert.equal(s2.phase, "secret");
    assert.throws(() => act(s2, 1, { t: "again", g: s.gameNo }, R), "a second Play again tap does nothing");
  }
});

test("a computer in an away seat never presses on for the people", () => {
  const R = rng(5); let s = game.setup(2, {}, R, seats);
  s = act(s, 0, { t: "poison", id: 0 }, R); s = act(s, 1, { t: "poison", id: 1 }, R);
  const t = s.r.turn; s = act(s, t, { t: "eat", id: t === 0 ? 1 : 0 }, R);
  const a = game.bot({ pub: game.publicView(s), mine: {} }, 1, R);
  assert.deepEqual(a, { t: "pass" });
  s = act(s, 1, a, R);
  assert.deepEqual(game.toAct(s), [0], "only the person can start the next round");
});

test("the chance shown on Eat: 1 in what the mover may eat", () => {
  const r = newRound(newMatch(), 12); setPoison(r, 0, 3); setPoison(r, 1, 5);
  assert.equal(poisonOdds(r, 0), 1 / 11, "12 treats minus your own");
  r.eaten.push(7, 8);
  assert.equal(poisonOdds(r, 0), 1 / 9);
});
