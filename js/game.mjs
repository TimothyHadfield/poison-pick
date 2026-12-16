// Poison Pick online: the game in the shape the shared online kit wants (js/online.js = _online/online.js).
// The rules are poison.mjs (the same ones the one-phone and vs-computer games use).
//
// Two seats, each on their own phone. Both pick their secret poison at the same time (each pick stays in
// that player's private doc); same pick = a new pile and both pick again. Then turns, as on one phone.
// After a poisoning either player taps Next round; after the last point either taps Play again.
// A seat the kit hands to a computer (its person was away) plays at random, like the vs-computer game,
// and never presses Next / Play again for the people ("pass" = it waits for them).
import { CFG, newMatch, newRound, setPoison, samePoison, repick, pick, endRound, legal } from "./poison.mjs";
import { makePile } from "./treats.mjs";

const clean = (s, n) => String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, n);
const randN = (rng) => CFG.minN + Math.floor(rng() * (CFG.maxN - CFG.minN + 1));

function deal(s, rng, n = randN(rng)) {
  s.pile = makePile(n, s.pile && s.pile.theme, rng); s.pileNo++;
  return n;
}
function newRoundIn(s, rng) {
  const n = deal(s, rng);
  s.r = newRound(s.m, n); s.phase = "secret"; s.last = null; s.bite = null; s.skip = [];
}

export const game = {
  id: "poison-pick", minSeats: 2, maxSeats: 2,

  // options: { win: points to win (3, 5 or 7) }
  setup(n, options, rng, seats) {
    const o = options || {}, win = CFG.wins.includes(o.win) ? o.win : CFG.win;
    const s = { v: 1, names: [0, 1].map((i) => clean(seats && seats[i] && seats[i].name, 12) || "Player " + (i + 1)),
      m: newMatch(win), r: null, pile: null, pileNo: 0, phase: "secret", last: null, bite: null, skip: [], same: 0, gameNo: 1 };
    newRoundIn(s, rng);
    return s;
  },

  toAct(s) {
    if (s.phase === "secret") return [0, 1].filter((i) => s.r.poison[i] < 0);
    if (s.phase === "turns") return [s.r.turn];
    return [0, 1].filter((i) => !s.skip.includes(i));            // result / over: either may go on
  },

  apply(s, seat, a, rng) {
    if (!a || !game.toAct(s).includes(seat)) throw new Error("Not your turn.");
    if (a.t === "poison" && s.phase === "secret") {
      if (!setPoison(s.r, seat, a.id)) throw new Error("Pick one in the pile.");
      if (s.r.poison[0] >= 0 && s.r.poison[1] >= 0) {
        if (samePoison(s.r)) { const n = randN(rng); repick(s.r, n); deal(s, rng, n); s.same++; }
        else s.phase = "turns";
      }
      return s;
    }
    if (a.t === "eat" && s.phase === "turns") {
      const res = pick(s.r, seat, a.id);
      if (!res) throw new Error("You can't eat that one.");
      s.bite = { seat, id: a.id, k: s.r.eaten.length, res };
      if (res === "poison") {
        const w = endRound(s.m, s.r);
        s.last = { loser: seat, w, id: a.id };
        s.phase = s.m.over ? "over" : "result";
      }
      return s;
    }
    if (a.t === "next" && s.phase === "result") { newRoundIn(s, rng); return s; }
    if (a.t === "again" && s.phase === "over") {
      s.m = newMatch(s.m.win); s.gameNo++; newRoundIn(s, rng);
      return s;
    }
    if (a.t === "pass" && (s.phase === "result" || s.phase === "over")) { s.skip.push(seat); return s; }
    throw new Error("That move isn't allowed now.");
  },

  // what both phones may see: never a poison before the round is over (only whether each is in)
  publicView(s) {
    const r = s.r, done = s.phase === "result" || s.phase === "over";
    return { names: s.names, m: s.m, n: r.n, pile: s.pile, pileNo: s.pileNo, phase: s.phase, eaten: r.eaten, turn: r.turn,
      picked: r.poison.map((p) => p >= 0), poison: done ? r.poison : null, last: s.last, bite: s.bite, same: s.same, gameNo: s.gameNo };
  },

  // only this seat's own poison for the round in progress
  privateView(s, seat) {
    const p = s.r.poison[seat];
    return (s.phase === "secret" || s.phase === "turns") && p >= 0 ? { mine: p } : {};
  },

  // a computer in an away player's seat: random, fair (it knows only its own pick), like the vs-computer game
  bot(ctx, seat, rng) {
    const p = ctx.pub;
    if (p.phase === "secret") return { t: "poison", id: Math.floor(rng() * p.n) };
    if (p.phase === "turns") {
      const mine = ctx.mine && ctx.mine.mine, ids = [];
      for (let id = 0; id < p.n; id++) if (!p.eaten.includes(id) && id !== mine) ids.push(id);
      return { t: "eat", id: ids[Math.floor(rng() * ids.length)] };
    }
    return { t: "pass" };
  },

  isOver() { return false; },   // after the last point the table stays open for Play again
};

// the chance the player to move eats their poison with a random pick: 1 in (what they may eat)
export const poisonOdds = (r, i) => { const k = legal(r, i).length; return k ? 1 / k : 0; };
