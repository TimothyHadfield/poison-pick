// Poison Pick: round and match rules, the computer, and the exact odds. Pure: shared by the page and node tests.
//
// A round: a pile of n objects (ids 0..n-1). poison[i] = the object player i chose, which is the poison
// FOR THE OTHER player. Players take turns eating one object. Player i may not eat poison[i] (their own
// choice: locked for them). Eating poison[1 - i] (the one chosen against you) loses the round.
// The round always ends: the poison meant for you can never be eaten by the other player (it's theirs,
// locked), so it stays in the pile until you eat it.

export const CFG = { win: 3, wins: [3, 5, 7], minN: 12, maxN: 20 };

export function newMatch(win = CFG.win) {
  return { v: 1, win, points: [0, 0], round: 1, starter: 0, over: false, winner: -1, hist: [] };
}
export function newRound(m, n) {
  return { n, poison: [-1, -1], eaten: [], turn: m.starter, over: false, loser: -1, repicks: 0 };
}

// secret pick. Returns false for a bad id or a finished round.
export function setPoison(r, i, id) {
  if (r.over || !(id >= 0 && id < r.n) || r.eaten.length) return false;
  r.poison[i] = id;
  return true;
}
export const samePoison = (r) => r.poison[0] >= 0 && r.poison[0] === r.poison[1];
// both picked and different: the turns can start
export const ready = (r) => r.poison[0] >= 0 && r.poison[1] >= 0 && !samePoison(r);
// both chose the same object: clear both picks (the page also deals a new pile of n objects)
export function repick(r, n = r.n) {
  if (!samePoison(r)) return false;
  r.poison = [-1, -1]; r.n = n; r.repicks++;
  return true;
}

export function canPick(r, i, id) {
  return !r.over && ready(r) && r.turn === i && id >= 0 && id < r.n && !r.eaten.includes(id) && r.poison[i] !== id;
}
export function legal(r, i) {
  const out = [];
  for (let id = 0; id < r.n; id++) if (canPick(r, i, id)) out.push(id);
  return out;
}
// eat one object. Returns "poison" (you lose the round), "safe", or null (not allowed).
export function pick(r, i, id) {
  if (!canPick(r, i, id)) return null;
  r.eaten.push(id);
  if (id === r.poison[1 - i]) { r.over = true; r.loser = i; return "poison"; }
  r.turn = 1 - i;
  return "safe";
}

// score a finished round: the other player gets the point; the starter alternates. Returns the winner.
export function endRound(m, r) {
  if (!r.over || m.over) return -1;
  const w = 1 - r.loser;
  m.points[w]++;
  m.hist.push({ w, n: r.n, eaten: r.eaten.length, starter: m.starter });
  m.starter = 1 - m.starter;
  m.round++;
  if (m.points[w] >= m.win) { m.over = true; m.winner = w; }
  return w;
}

// ------------------------------------------------------------------ the computer (fair: random, no peeking)
export const botPoison = (n, rnd = Math.random) => Math.floor(rnd() * n);
export function botPick(r, i, rnd = Math.random) {
  const ids = legal(r, i);
  return ids.length ? ids[Math.floor(rnd() * ids.length)] : -1;
}

// ------------------------------------------------------------------ exact odds
// Both players pick at random among what they may eat. With k harmless objects left, the player to move
// may eat k + 1 objects (the harmless ones and the poison meant for them; their own is locked):
//   lose(0) = 1;  lose(k) = 1/(k+1) + k/(k+1) * (1 - lose(k-1))
// Returns the chance that the player who goes first eats their poison, for a pile of n objects.
export function starterLoses(n) {
  let f = 1;
  for (let k = 1; k <= n - 2; k++) f = 1 / (k + 1) + (k / (k + 1)) * (1 - f);
  return f;
}
