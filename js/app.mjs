// Poison Pick: the page. Setup, secret picks (with hand-the-phone covers), turns, the computer, online rooms,
// results, odds, settings. The online room is the shared kit js/online.js (loaded only when someone opens
// Online or comes back to a room); the online game itself is js/game.mjs.
import { CFG, newMatch, newRound, setPoison, samePoison, repick, canPick, pick, endRound, botPoison, botPick, starterLoses } from "./poison.mjs";
import { THEMES, themeById, makePile, drawItem, gridFor } from "./treats.mjs";
import { game, poisonOdds } from "./game.mjs";
import { backButton, panels, askHTML } from "./back.mjs";

const FX = window.FX;
const ONLINE_URL = "./online.js?v=8cf0e991";   // node _online/tools/stamp.mjs
const $ = (sel, root = document) => root.querySelector(sel);
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const BUILD = (document.querySelector("script[data-version]") || { dataset: {} }).dataset.version || "0";
const pct = (x) => (x * 100).toFixed(1) + "%";

// ------------------------------------------------------------------ storage (always try/catch)
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } },
  del(k) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } },
};
const SET_DEF = { mode: "two", names: ["", ""], win: CFG.win, buzz: true, netName: "" };
const settings = Object.assign({}, SET_DEF, store.get("poison:settings", {}));
if (!["two", "cpu", "net"].includes(settings.mode)) settings.mode = "two";
if (!CFG.wins.includes(settings.win)) settings.win = CFG.win;
if (!Array.isArray(settings.names)) settings.names = ["", ""];
const saveSettings = () => store.set("poison:settings", settings);
const buzz = (p) => { if (settings.buzz && navigator.vibrate) try { navigator.vibrate(p); } catch (e) { /* not supported */ } };

if (FX && FX.define) {
  FX.define("crunch", (k) => {
    for (let i = 0; i < 3; i++) k.noise({ f: k.rnd(1800, 2600), f2: k.rnd(700, 1100), q: 1.2, dur: 0.07, vol: 0.45, at: i * 0.075 + k.rnd(0, 0.02) });
  }, "moves");
  FX.define("poison", (k) => {
    k.tone({ f: 520, f2: 130, dur: 0.7, type: "sawtooth", vol: 0.22 });
    k.tone({ f: 523, f2: 125, dur: 0.7, type: "triangle", vol: 0.3, at: 0.02 });
    for (let i = 0; i < 5; i++) { const f = k.rnd(300, 700); k.tone({ f, f2: f * 1.8, dur: 0.06, vol: 0.12, at: 0.35 + i * 0.09 }); }
  }, "moves");
  // the held breath before a bite: two heartbeats
  FX.define("heart", (k) => {
    for (const at of [0, 0.16, 0.5, 0.66]) k.tone({ f: 70, f2: 48, dur: 0.11, type: "sine", vol: 0.5, at });
  }, "moves");
}
const BITE_MS = 850;                 // the suspense between "Eat it" and knowing

// ------------------------------------------------------------------ game holder
// G: { gid, mode, names, m (match), r (round), pile, phase: secret | turns | result | over,
//      order (who picks secretly first, second), sp (how many secret picks are in), cover, sel, last }
// Online: G is rebuilt from the room's snapshot (mode "net", me = my seat); NET holds the kit's room.
let G = null, tab = "play", gen = 0, peeking = false;
const isCpu = (i) => !!G && G.mode === "cpu" && i === 1;
const other = (i) => 1 - i;
const nameOf = (i) => G.names[i];
// the seat this screen belongs to: you vs the computer (left), your seat online, nobody on a passed phone
const meSeat = () => (!G ? -1 : G.mode === "cpu" ? 0 : G.mode === "net" ? G.me : -1);
const isNet = () => !!G && G.mode === "net";
function saveGame() { if (G && G.mode !== "net") store.set("poison:game", { ...G, sel: null, busy: false, cpuBusy: false }); }
const record = () => Object.assign({ w: 0, l: 0 }, store.get("poison:record", {}));

const randN = () => CFG.minN + Math.floor(Math.random() * (CFG.maxN - CFG.minN + 1));
function startGame() {
  gen++;
  const cpu = settings.mode === "cpu";
  const names = cpu ? ["You", "Computer"] : [0, 1].map((i) => (settings.names[i] || "").trim() || "Player " + (i + 1));
  G = { gid: Date.now(), mode: settings.mode, names, m: newMatch(settings.win), pileNo: 0 };
  dealRound(); renderPlay();
}
function quitGame() { gen++; G = null; store.del("poison:game"); closeSheet(); setTab("play"); }

// a new pile, secret picks to make
function dealPile(n) {
  const prev = G.pile && G.pile.theme;
  G.pile = makePile(n, prev); G.pileNo++;
  G.sp = 0; G.sel = null;
  G.order = [G.m.starter, other(G.m.starter)];
  if (G.mode === "cpu") { setPoison(G.r, 1, botPoison(n)); G.order = [0]; }
  G.cover = G.mode === "two";
}
function dealRound() {
  const n = randN();
  G.r = newRound(G.m, n); G.phase = "secret"; G.last = null;
  dealPile(n);
  saveGame();
}
const pickerNow = () => G.order[G.sp];

// ------------------------------------------------------------------ actions
function confirmPoison() {
  if (!G || G.phase !== "secret" || G.cover || G.sel == null) return;
  if (isNet()) {
    const id = G.sel; G.r.poison[G.me] = id; G.sel = null;
    FX && FX.play("place"); buzz(20); renderGame();
    netAct({ t: "poison", id });
    return;
  }
  const i = pickerNow();
  setPoison(G.r, i, G.sel);
  G.sel = null; G.sp++;
  FX && FX.play("place"); buzz(20);
  if (G.sp < G.order.length) { G.cover = true; saveGame(); return renderGame(); }
  if (samePoison(G.r)) {
    const n = randN(); repick(G.r, n); dealPile(n);
    toast(G.mode === "cpu" ? "Same one the computer picked! New pile: pick again." : "You both picked the same one! New pile: pick again.");
    saveGame(); return renderGame();
  }
  G.phase = "turns"; G.cover = G.mode === "two";
  saveGame(); renderGame();
}
// Eat: the treat is lifted and held up for a moment (a heartbeat) before anyone knows. Then a crunch, or poison.
function eat(i, id) {
  if (!G || G.phase !== "turns" || G.cover || G.busy) return;
  const r = G.r;
  if (G.mode === "two" && r.turn === i && r.poison[i] === id) { toast("That's your own poison: pick another."); FX && FX.play("miss"); return; }
  if (isNet()) {
    if (r.turn !== G.me || !canPick(r, i, id)) return;
    G.busy = true; G.sel = null; NET.tapAt = performance.now();
    renderGame(); biteStart(id);
    netAct({ t: "eat", id });
    return;
  }
  if (!canPick(r, i, id)) return;
  G.busy = true; G.sel = null;
  renderGame(); biteStart(id);
  const my = gen;
  setTimeout(() => { if (my !== gen || !G) return; G.busy = false; resolveEat(i, id); }, BITE_MS);
}
function biteStart(id) {
  G.biteId = id;
  const el = $(`.it[data-id="${id}"]`); if (el) el.classList.add("biting");
  FX && FX.play("heart"); buzz(12);
}
function resolveEat(i, id) {
  const r = G.r, res = pick(r, i, id);
  if (!res) { renderGame(); return; }
  if (res === "poison") {
    const w = endRound(G.m, r);
    G.last = { loser: i, w, id };
    G.phase = G.m.over ? "over" : "result";
    if (G.m.over && G.mode === "cpu") { const rec = record(); rec[G.m.winner === 0 ? "w" : "l"]++; store.set("poison:record", rec); }
  }
  saveGame(); renderGame();
  afterBite(res, id);
}
// what everyone sees and hears once a bite is known (local and online)
function afterBite(res, id) {
  const el = $(`.it[data-id="${id}"]`);
  if (res === "safe") {
    FX && FX.play("crunch", { pitch: 0.9 + Math.random() * 0.2 }); buzz(15);
    safePop(el);
    return;
  }
  FX && FX.play("poison"); buzz([60, 50, 120]);
  bigMsg("Poisoned!", "bad");
  const table = $(".table"); if (FX && table) { FX.flash && FX.flash(table, "rgba(178,102,255,.45)"); }
  if (el && FX && FX.shake) FX.shake(el);
  const my = gen;
  setTimeout(() => { if (my === gen) bigMsg(""); }, 1300);
  if (G.m.over) setTimeout(() => {
    if (my !== gen || !G || !G.m.over) return;
    const me = meSeat(), iWon = me >= 0 ? G.m.winner === me : true;
    FX && FX.play(iWon ? "win" : "lose"); FX && FX.celebrate && FX.celebrate({ kind: iWon ? "win" : "lose" });
    openResults();
  }, 1500);
}
// a small green "Safe" that floats up from where the treat was
function safePop(el) {
  const table = $(".table"); if (!table || !el) return;
  const t = table.getBoundingClientRect(), b = el.getBoundingClientRect();
  const p = document.createElement("span"); p.className = "safe-pop"; p.textContent = "Safe";
  p.style.left = (b.left - t.left + b.width / 2) + "px"; p.style.top = (b.top - t.top + b.height / 2) + "px";
  table.appendChild(p); setTimeout(() => p.remove(), 900);
}
// the computer's turn: a short think, it lifts one, then eats it
function maybeCpu() {
  if (!G || G.phase !== "turns" || G.cover || !isCpu(G.r.turn) || G.cpuBusy || G.busy) return;
  const my = gen, r = G.r; G.cpuBusy = true;
  setTimeout(() => {
    if (my !== gen || !G || G.r !== r) return;
    G.sel = botPick(r, 1); renderGame();
    setTimeout(() => { if (my !== gen || !G || G.r !== r) return; G.cpuBusy = false; const id = G.sel; eat(1, id); }, 650);
  }, 600 + Math.random() * 500);
}
function nextRound() {
  if (!G || G.phase !== "result") return;
  gen++; G.cpuBusy = false;
  dealRound(); renderGame();
}

// ------------------------------------------------------------------ online (the shared kit)
const NET = { room: null, loading: null, snap: null, busy: false, joining: false, msg: "", biteKey: "", biting: false, tapAt: 0, same: 0 };
const netOn = () => !!(NET.snap && ["lobby", "joining", "playing", "finished"].includes(NET.snap.status));
const netPlaying = (s = NET.snap) => !!(s && (s.status === "playing" || s.status === "finished") && s.pub);
function loadNet() {
  if (NET.room) return Promise.resolve(NET.room);
  if (!NET.loading) NET.loading = import(ONLINE_URL).then((m) => {
    const r = m.createOnline({ game, gameId: "poison-pick", botDelayMs: 900 });
    r.on("change", onSnap);
    r.on("error", (m2) => toast(typeof m2 === "string" ? m2 : (m2 && m2.message) || "Online error"));
    NET.room = r; return r;
  }).catch((e) => { NET.loading = null; throw e; });
  return NET.loading;
}
// the table as this phone sees it, in the same shape as the local game
function netToG(s) {
  const p = s.pub, me = s.mySeat;
  const r = { n: p.n, poison: p.poison ? p.poison.slice() : [-1, -1], eaten: p.eaten.slice(), turn: p.turn, over: !!p.poison, loser: p.last ? p.last.loser : -1, repicks: 0 };
  if (!p.poison) {
    if (me >= 0 && s.mine && s.mine.mine != null) r.poison[me] = s.mine.mine;
    // the other pick is secret: a stand-in that matches no treat, so the shared rules (ready, canPick) still work
    if (me >= 0 && p.picked[other(me)]) r.poison[other(me)] = p.n;
  }
  const keep = G && G.mode === "net" && G.pileNo === p.pileNo && G.phase === p.phase && !p.eaten.includes(G.sel) ? G.sel : null;
  return { gid: "net:" + s.code + ":" + p.gameNo, mode: "net", me, code: s.code, names: p.names, m: p.m, r, pile: p.pile, pileNo: p.pileNo,
    phase: p.phase, last: p.last, cover: false, sel: keep, order: [me], sp: 0, busy: false, biteId: -1 };
}
function onSnap(s) {
  NET.snap = s;
  if (["none", "closed", "left"].includes(s.status)) {
    if (isNet()) { gen++; G = null; }
    NET.snap = null;
    if (s.status === "closed") toast("The room was closed.");
    return rerender();
  }
  if (!netPlaying(s)) { if (isNet()) { gen++; G = null; } return rerender(); }
  if (NET.biting) return;                                     // the bite in progress shows the newest table when it ends
  const p = s.pub, b = p.bite, key = b ? p.pileNo + ":" + b.k : "";
  const fresh = !isNet() || G.code !== s.code;
  if (p.same > NET.same && !fresh) toast("You both picked the same one! New pile: pick again.");
  NET.same = p.same;
  if (!b || key === NET.biteKey || fresh) {                   // nothing new eaten (or we just arrived)
    NET.biteKey = key; G = netToG(s); return rerender();
  }
  // somebody ate one: hold it up for a moment, then show what it was
  NET.biteKey = key; NET.biting = true;
  const mine = isNet() && G.busy && G.biteId === b.id;
  if (!mine) { G.busy = true; G.sel = null; if (tab === "play") renderGame(); biteStart(b.id); }
  const wait = mine ? Math.max(120, BITE_MS - (performance.now() - NET.tapAt)) : BITE_MS, my = gen;
  setTimeout(() => {
    NET.biting = false;
    if (my !== gen || !netPlaying()) return rerender();
    const q = NET.snap.pub; NET.biteKey = q.bite ? q.pileNo + ":" + q.bite.k : "";
    G = netToG(NET.snap); rerender();
    if (tab === "play") afterBite(b.res, b.id);
  }, wait);
}
function rerender() { if (tab === "play") renderPlay(); else if (tab === "settings") renderSettings(); }
async function netGo(kind) {
  if (NET.busy) return;
  const name = (($("#netName") || {}).value || "").trim().slice(0, 12) || "Player";
  settings.netName = name; saveSettings();
  const code = (($("#netCode") || {}).value || "").replace(/[\s-]/g, "").toUpperCase();
  if (kind === "join" && !/^([0-9]{2}|[A-Z0-9]{4,8})$/.test(code)) { NET.msg = "Type the room code."; renderSetup(); return; }
  NET.busy = true; NET.joining = kind === "join"; NET.msg = ""; renderSetup();
  let r;
  try {
    const o = await loadNet();
    r = kind === "create" ? await o.createRoom({ name, seats: ["human", "empty"], options: { win: settings.win } })
      : !NET.joining ? { ok: false, left: true } : await o.joinRoom(code, name);   // called off while the kit was loading
  } catch (e) { r = { ok: false, message: "Online play couldn't load. Check your internet and try again." }; }
  NET.busy = NET.joining = false;
  if (!r.ok && !r.left) NET.msg = r.message || "That didn't work. Try again.";   // left = went away before the host answered
  rerender();
}
// "Find players" (shared kit): lists rooms waiting for a player; a tap types the code and presses Join.
let findWired = false;
function wireFind() {
  if (findWired) return;
  findWired = true;
  import(ONLINE_URL).then((m) => m.findPlayers({ online: loadNet, code: "#netCode", join: '[data-act="netjoin"]', create: '[data-act="netcreate"]' }))
    .catch(() => { findWired = false; });
}
async function netAct(a) {
  if (!NET.room) return;
  const r = await NET.room.act(a);
  if (!r.ok) {
    if (r.message && !r.stale) toast(r.message);
    if (isNet() && NET.snap && netPlaying()) { G = netToG(NET.snap); rerender(); }   // undo what this phone showed early
  }
}
function netLeave() {
  if (NET.joining) NET.busy = NET.joining = false;   // the form can be used again at once
  const r = NET.room; NET.snap = null; NET.biteKey = ""; NET.same = 0;
  if (isNet()) { gen++; G = null; }
  if (r) r.leave();
  closeSheet(); setTab("play");
}

// ------------------------------------------------------------------ the pile
function buildPile() {
  const pile = $(".pile"); if (!pile) return;
  const P = G.pile;
  pile.dataset.no = G.pileNo;
  const fatal = G.last ? G.last.id : -1;
  pile.innerHTML = P.items.map((it, k) => `<button class="it${G.r.eaten.includes(k) && k !== fatal ? " gone" : ""}" data-id="${k}" style="--rot:${it.rot}deg" aria-label="${esc(themeById(P.theme).one)} ${k + 1}">${drawItem(P.theme, it.v, G.pileNo + "_" + k)}<span class="badge"></span></button>`).join("");
  layoutPile();
}
function layoutPile() {
  const pile = $(".pile"); if (!pile || !G || !G.pile) return;
  const W = pile.clientWidth, H = pile.clientHeight; if (!W || !H) return;
  const P = G.pile, n = P.items.length, g = gridFor(n, W, H);
  const lastRow = n - (g.rows - 1) * g.cols;                 // a short last row is centred
  const ox = (W - g.cols * g.cell) / 2, oy = (H - g.rows * g.cell) / 2, size = g.cell * 1.02;
  pile.querySelectorAll(".it").forEach((b) => {
    const it = P.items[+b.dataset.id], row = Math.floor(it.slot / g.cols), col = it.slot % g.cols;
    const shift = row === g.rows - 1 ? (g.cols - lastRow) / 2 : 0;
    const m = size * 0.56, clamp = (v, hi) => Math.max(m, Math.min(hi - m, v));     // keep the treat (and its badge) inside the table
    const x = clamp(ox + (col + shift + 0.5 + it.dx) * g.cell, W), y = clamp(oy + (row + 0.5 + it.dy) * g.cell, H);
    b.style.width = b.style.height = size.toFixed(1) + "px";
    b.style.left = (x - size / 2).toFixed(1) + "px"; b.style.top = (y - size / 2).toFixed(1) + "px";
  });
}
const SKULL = `<svg viewBox="0 0 24 24"><path d="M12 3a8 8 0 0 0-8 8c0 2.7 1.3 4.6 3 5.6V20h3v-2h4v2h3v-3.4c1.7-1 3-2.9 3-5.6a8 8 0 0 0-8-8z" fill="currentColor"/><circle cx="9" cy="11.5" r="2" fill="#1a1e2b"/><circle cx="15" cy="11.5" r="2" fill="#1a1e2b"/></svg>`;
const LOCK = `<svg viewBox="0 0 24 24"><rect x="5" y="10" width="14" height="11" rx="2" fill="currentColor"/><path d="M8 10V7a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="2.4"/></svg>`;
function updatePile() {
  const pile = $(".pile"); if (!pile) return;
  if (pile.dataset.no !== String(G.pileNo)) buildPile();
  const r = G.r, done = G.phase === "result" || G.phase === "over";
  // whose own poison this screen may show: yours (vs computer, online); the mover's while they hold Peek
  const me = meSeat();
  const mine = me >= 0 ? (r.poison[me] >= 0 && !G.cover ? me : -1) : (peeking && G.phase === "turns" && !G.cover ? r.turn : -1);
  pile.querySelectorAll(".it").forEach((b) => {
    const id = +b.dataset.id, eaten = r.eaten.includes(id), fatal = done && G.last && G.last.id === id;
    if (eaten && !fatal && !b.classList.contains("gone")) b.classList.add("eaten");
    b.classList.toggle("biting", !!G.busy && G.biteId === id && !eaten);
    b.classList.toggle("fatal", !!fatal);
    b.classList.toggle("sel", G.sel === id);
    b.dataset.who = G.sel === id ? selWho() : "";
    let badge = "", who = -1;
    if (done && r.poison.includes(id)) { badge = SKULL; who = r.poison.indexOf(id); }
    else if (mine >= 0 && r.poison[mine] === id) { badge = LOCK; who = mine; }
    b.classList.toggle("locked", badge === LOCK);
    b.classList.toggle("marked", !!badge);
    const bd = b.querySelector(".badge"); bd.innerHTML = badge; bd.dataset.who = who;
    b.disabled = !tappable(id);
  });
}
const selWho = () => (G.phase === "secret" ? pickerNow() : G.r.turn);
function tappable(id) {
  if (!G || G.cover || G.busy) return false;
  const r = G.r, me = meSeat();
  if (isNet()) {
    if (G.phase === "secret") return me >= 0 && r.poison[me] < 0;
    if (G.phase !== "turns" || r.turn !== me) return false;
  }
  if (G.phase === "secret") return !isCpu(pickerNow());
  if (G.phase !== "turns" || isCpu(r.turn)) return false;
  if (r.eaten.includes(id)) return false;
  if (me >= 0 && r.poison[me] === id) return false;    // your own, shown locked
  return true;
}

// ------------------------------------------------------------------ the table
function phaseText() {
  const r = G.r, nm = G.names, cpu = G.mode === "cpu";
  if (isNet()) {
    const me = G.me, op = other(me);
    if (G.phase === "secret") return r.poison[me] < 0 ? `Pick ${nm[op]}'s poison` : `Waiting for ${nm[op]}…`;
    if (G.phase === "turns") return G.busy ? "Biting…" : r.turn === me ? "Your turn: eat one" : `${nm[op]} is picking…`;
    if (G.phase === "over") return G.m.winner === me ? "You win!" : nm[G.m.winner] + " wins";
    return G.last ? (G.last.loser === me ? "You ate the poison!" : `${nm[G.last.loser]} ate the poison!`) : "";
  }
  if (G.phase === "secret") {
    const i = pickerNow();
    if (G.cover) return "Secret pick";
    return cpu ? "Pick the computer's poison" : `${nm[i]}: pick ${nm[other(i)]}'s poison`;
  }
  if (G.phase === "turns") {
    if (G.cover) return "Poisons picked";
    if (cpu) return r.turn === 0 ? "Your turn: eat one" : "Computer is picking…";
    return `${nm[r.turn]}'s turn: eat one`;
  }
  const L = G.last;
  if (G.phase === "over") return G.m.winner === 0 && cpu ? "You win!" : (cpu ? "The computer wins" : nm[G.m.winner] + " wins!");
  if (!L) return "";
  return cpu ? (L.loser === 0 ? "You ate the poison!" : "The computer ate the poison!") : `${nm[L.loser]} ate the poison!`;
}
function coverHTML() {
  if (!G.cover) return "";
  const nm = G.names;
  if (G.phase === "secret") {
    const i = pickerNow();
    return `<div class="cover"><svg class="eye" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 3l18 18M10.6 6.1A10 10 0 0 1 12 6c5 0 9 6 9 6a17 17 0 0 1-2.6 3.2M6.6 7.6C4.3 9.2 3 12 3 12s4 6 9 6c1.6 0 3-.4 4.3-1.1"/><path d="M9.9 10a3 3 0 0 0 4.1 4.1"/></svg>
      <b>Hand the phone to ${esc(nm[i])}</b><span>${esc(nm[other(i)])}: don't look</span></div>`;
  }
  return `<div class="cover"><b>Both poisons are in</b><span>Put the phone between you. ${esc(nm[G.r.turn])} eats first.</span></div>`;
}
function scoreHTML() {
  const m = G.m, r = G.r, live = G.phase === "turns" && !G.cover;
  return [0, 1].map((i) => `<div class="pl p${i}${live && r.turn === i ? " turn" : ""}${(G.phase === "result" || G.phase === "over") && G.last && G.last.w === i ? " won" : ""}">
    <span class="nm">${esc(nameOf(i))}</span><span class="pips" aria-label="${m.points[i]} points">${Array.from({ length: m.win }, (_, k) => `<i class="${k < m.points[i] ? "on" : ""}"></i>`).join("")}</span></div>`).join("");
}
// "1 in 7 is poison": what the mover risks with this bite if they had no idea which one it is
const oddsTxt = () => { const p = poisonOdds(G.r, G.r.turn); return p ? `1 in ${Math.round(1 / p)} is poison` : ""; };
function actionsHTML() {
  const r = G.r, nm = G.names, cpu = G.mode === "cpu";
  if (isNet()) {
    const me = G.me, op = other(me);
    if (G.phase === "secret") {
      if (r.poison[me] >= 0) return `<div class="wait">Waiting for ${esc(nm[op])} to pick…</div>`;
      return `<button class="btn big warm" data-act="poison" ${G.sel == null ? "disabled" : ""}>Poison this one<span class="sub">${G.sel == null ? "tap one in the pile" : "for " + esc(nm[op])}</span></button>`;
    }
    if (G.phase === "turns") {
      if (G.busy) return `<div class="wait">Biting…</div>`;
      if (r.turn !== me) return `<div class="wait">${esc(nm[op])} is picking…</div>`;
      return `<button class="btn big warm" data-act="eat" ${G.sel == null ? "disabled" : ""}>Eat it<span class="sub">${G.sel == null ? "tap one in the pile" : oddsTxt()}</span></button>`;
    }
    if (G.phase === "result") return `<button class="btn big warm" data-act="next">Next round<span class="sub">${G.m.starter === me ? "you go" : esc(nm[G.m.starter]) + " goes"} first</span></button>`;
    return `<button class="btn big" data-act="netleave">Leave</button><button class="btn big warm" data-act="again">Play again</button>`;
  }
  if (G.phase === "secret") {
    const i = pickerNow();
    if (G.cover) return `<button class="btn big warm" data-act="uncover">${esc(nm[i])}: I'm ready<span class="sub">only ${esc(nm[i])} looks</span></button>`;
    return `<button class="btn big warm" data-act="poison" ${G.sel == null ? "disabled" : ""}>Poison this one<span class="sub">${G.sel == null ? "tap one in the pile" : "for " + esc(cpu ? "the computer" : nm[other(i)])}</span></button>`;
  }
  if (G.phase === "turns") {
    if (G.cover) return `<button class="btn big warm" data-act="uncover">Start eating<span class="sub">${esc(nm[r.turn])} first</span></button>`;
    if (isCpu(r.turn)) return `<div class="wait">The computer is picking…</div>`;
    const peek = cpu ? "" : `<button class="btn peek" data-act="peek" aria-label="Hold to see your own poison"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg><span>Hold: yours</span></button>`;
    if (G.busy) return `${peek}<div class="wait">Biting…</div>`;
    return `${peek}<button class="btn big warm" data-act="eat" ${G.sel == null ? "disabled" : ""}>Eat it<span class="sub">${G.sel == null ? "tap one in the pile" : oddsTxt()}</span></button>`;
  }
  if (G.phase === "result") return `<button class="btn big warm" data-act="next">Next round<span class="sub">${esc(nm[G.m.starter])} ${cpu && G.m.starter === 0 ? "go" : "goes"} first</span></button>`;
  return `<button class="btn big" data-act="results">Results</button><button class="btn big warm" data-act="again">New game</button>`;
}
function renderGame() {
  const v = $("#v-play"); if (!G) return renderSetup();
  if (!$(".game", v) || $(".game", v).dataset.gid !== String(G.gid)) {
    v.innerHTML = `<div class="game" data-gid="${G.gid}">
      <div class="topbar"><a class="hub" href="../" aria-label="All games"><img src="icon.svg" alt=""></a><span class="rnd">Round<b></b></span><span class="phase"></span><button class="q" data-act="rules" aria-label="Rules">?</button></div>
      <div class="score"></div>
      <div class="table"><div class="pile"></div><div class="cov"></div><div class="big-msg" id="bigMsg"></div></div>
      <div class="actions"></div>
    </div>`;
  }
  $(".rnd b", v).textContent = G.phase === "result" || G.phase === "over" ? G.m.hist.length : G.m.round;
  $(".phase", v).textContent = phaseText();
  $(".score", v).innerHTML = scoreHTML();
  $(".cov", v).innerHTML = coverHTML();
  $(".table", v).classList.toggle("covered", !!G.cover);
  $(".actions", v).innerHTML = actionsHTML();
  updatePile();
  maybeCpu();
}
function bigMsg(t, cls) { const b = $("#bigMsg"); if (b) b.innerHTML = t ? `<span class="${cls || ""}">${esc(t)}</span>` : ""; }
let toastT = 0;
function toast(t) {
  let el = $(".toast"); if (!el) { el = document.createElement("div"); el.className = "toast"; el.setAttribute("role", "status"); document.body.appendChild(el); }
  el.textContent = t; el.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { el.hidden = true; }, 2600);
}

// ------------------------------------------------------------------ setup screen
function renderSetup() {
  const v = $("#v-play"), mode = settings.mode, cpu = mode === "cpu";
  const s = NET.snap, inRoom = s && (s.status === "lobby" || s.status === "joining");
  let body;
  if (inRoom) body = lobbyHTML(s);
  else if (mode === "net") body = netFormHTML();
  else {
    const rec = record(), recTxt = cpu && rec.w + rec.l ? ` · record ${rec.w}–${rec.l}` : "";
    body = `${cpu ? "" : `<div class="names">${[0, 1].map((i) => `<input class="txt" data-name="${i}" maxlength="12" placeholder="Player ${i + 1}" value="${esc(settings.names[i] || "")}" aria-label="Name of player ${i + 1}">`).join("")}</div>`}
    <div class="starts"><button class="btn big warm" data-act="play">Play<span class="sub">first to ${settings.win} · ${cpu ? "you go first" + recTxt : "one phone, passed"}</span></button></div>`;
  }
  v.innerHTML = `<div class="setup">
    <div class="hero"><a class="hub" href="../" aria-label="All games"><img src="icon.svg" alt=""></a><img src="icon.svg" alt=""><h1>Poison Pick</h1></div>
    <p class="tagline">Poison a treat for your rival. Don't eat the one they poisoned for you.</p>
    ${inRoom || mode === "net" ? "" : `<button class="btn big warm" data-mode="net">Online: your own phones<span class="sub">apart or in the same room</span></button>
    <div class="lbl-row"><span class="label">Together: one phone</span><button class="q" data-act="rules" aria-label="Rules">?</button></div>
    <div class="seg"><button data-mode="two" aria-pressed="${mode === "two"}">2 players</button><button data-mode="cpu" aria-pressed="${cpu}">Vs computer</button></div>`}
    ${body}
    ${!inRoom && mode === "net" ? `<button class="btn small ghost" data-mode="${settings.back === "cpu" ? "cpu" : "two"}">Back</button>` : ""}
    <div class="links"><button class="btn small ghost" data-act="rules">Rules</button><a class="btn small ghost" href="../">All games</a></div>
  </div>`;
  if ($("#netCode")) wireFind();
}
function netFormHTML() {
  const nm = settings.netName || "";
  return `<input type="text" class="txt" id="netName" maxlength="12" placeholder="Your name" autocomplete="nickname" value="${esc(nm)}" aria-label="Your name">
    <button class="btn big warm" data-act="netcreate" ${NET.busy ? "disabled" : ""}>Make a room<span class="sub">first to ${settings.win} · each on your own phone</span></button>
    <div class="row"><input type="text" class="txt grow" id="netCode" maxlength="5" placeholder="Room code" inputmode="numeric" autocomplete="off" spellcheck="false" aria-label="Room code">
    <button class="btn primary" data-act="netjoin" ${NET.busy ? "disabled" : ""}>Join</button></div>
    ${NET.busy ? `<p class="muted small center">Connecting…</p>` : ""}
    ${NET.msg ? `<p class="bad small center">${esc(NET.msg)}</p>` : ""}`;
}
function lobbyHTML(s) {
  if (s.status === "joining") return `<p class="muted center">${s.askingHost ? "Waiting for the host to let you in…" : "Joining " + esc(s.code) + "…"}</p><button class="btn" data-act="netleave">Cancel</button>`;
  const ppl = s.seats.map((q, i) => ({ q, i })).filter((x) => x.q.kind === "human"), n = ppl.length, win = (s.options || {}).win || CFG.win;
  return `<div class="label center">Room code</div><div class="net-code" id="netCodeShow">${esc(s.code)}</div>
    <p class="muted small center">Your friend opens Poison Pick, taps Online and types the code.</p>
    <div class="lbl-row"><span class="label">In the room · ${n} of 2</span></div>
    <div class="net-people">${ppl.map((x) => `<span class="pchip${x.i === s.mySeat ? " me" : ""}"><i></i><span>${esc(x.q.name)}${x.q.isHost ? " · host" : ""}</span></span>`).join("")}</div>
    ${s.isHost ? `<button class="btn big warm" data-act="netstart" ${n >= 2 ? "" : "disabled"}>Start<span class="sub">${n >= 2 ? "first to " + win : "waiting for 1 more"}</span></button>` : `<p class="muted center">Waiting for the host to start · first to ${win}</p>`}
    <button class="btn small ghost" data-act="netleave">Leave</button>`;
}
function renderPlay() { if (G) renderGame(); else renderSetup(); }

// ------------------------------------------------------------------ results, odds, settings
function openResults() {
  if (!G) return;
  const m = G.m, nm = G.names, cpu = G.mode === "cpu";
  const title = cpu ? (m.winner === 0 ? "You win!" : "The computer wins") : isNet() ? (m.winner === G.me ? "You win!" : nm[m.winner] + " wins") : nm[m.winner] + " wins!";
  const rows = m.hist.map((h, k) => `<tr><td>${k + 1}</td><td>${esc(nm[h.starter])}</td><td>${h.eaten} of ${h.n}</td><td><b class="${h.w ? "pb" : "pa"}">${esc(nm[h.w])}</b></td></tr>`).join("");
  openSheet(`<div class="row"><h3 class="grow">${esc(title)}</h3><button class="btn small" data-act="close">Close</button></div>
    <div class="final"><span class="a">${m.points[0]}</span><span class="d">–</span><span class="b">${m.points[1]}</span></div>
    <table class="nums"><thead><tr><th>Round</th><th>First</th><th>Eaten</th><th>Point</th></tr></thead><tbody>${rows}</tbody></table>
    <div class="row"><button class="btn grow" data-act="close">See the pile</button><button class="btn warm grow" data-act="again">${isNet() ? "Play again" : "New game"}</button></div>`);
}
function renderOdds() {
  const ns = []; for (let n = CFG.minN; n <= CFG.maxN; n++) ns.push(n);
  $("#v-odds").innerHTML = `<div class="page">
    <div class="odds-grid">
    <div class="panel"><span class="label">Going first · random picks</span>
      <table class="nums"><thead><tr><th>Pile</th><th>First eater is poisoned</th></tr></thead><tbody>
      ${ns.map((n) => `<tr><td>${n} ${n % 2 ? "(odd)" : "(even)"}</td><td><b>${pct(starterLoses(n))}</b></td></tr>`).join("")}
      </tbody></table>
      <span class="muted small">Exact, when both pick at random from what they may eat. Even piles favour going second, odd piles are a coin flip. Who goes first swaps every round; the pile is ${CFG.minN}–${CFG.maxN}, at random.</span></div>
    <div class="panel"><span class="label">The computer</span>
      <p>It picks your poison at random, and eats at random from what it may eat. It never sees your poison.</p>
      <span class="muted small">So against it, every round is the coin flip in the table: remembering where your own poison is matters, the rest is luck.</span>
      <span class="label">The piles</span>
      <p>${THEMES.map((t) => esc(t.many)).join(", ")}. A new kind and a new scatter every round.</p></div>
    </div>
  </div>`;
}
function renderSettings() {
  $("#v-settings").innerHTML = `<div class="page settings">
    <span class="label">Play</span>
    <div class="set-row"><span class="grow">First to <button class="q" data-pop="Points to win a game. Changes start with the next game." aria-label="What is this?">?</button></span>
      <div class="seg">${CFG.wins.map((w) => `<button data-win="${w}" aria-pressed="${settings.win === w}">${w}</button>`).join("")}</div></div>
    <div class="set-row"><span class="grow">Vibration <button class="q" data-pop="A short buzz on a bite and on the poison, on phones that allow it. iPhones don't let web pages vibrate." aria-label="What is this?">?</button></span><label class="switch"><input type="checkbox" id="setBuzz" ${settings.buzz ? "checked" : ""}><span></span></label></div>
    <span class="label">Sound and motion</span><div id="fxset"></div>
    <span class="label">More</span>
    <div class="row wrap"><button class="btn small" data-act="rules">Rules</button><a class="btn small" href="../">All games</a></div>
    ${netOn() ? `<button class="btn danger" data-act="netleave">Leave the room</button>` : G && !G.m.over ? `<button class="btn danger" data-act="quit">Quit this game</button>` : ""}
    <span class="muted small">Build ${esc(BUILD)}</span>
  </div>`;
  if (FX && FX.renderSettings) FX.renderSettings($("#fxset"));
}

// ------------------------------------------------------------------ sheets, pop-ups
function openSheet(html) {
  closeSheet();
  const b = document.createElement("div"); b.className = "sheet-back"; b.innerHTML = `<div class="bsheet" role="dialog" aria-modal="true">${html}</div>`;
  b.addEventListener("click", (e) => { if (e.target === b) closeSheet(); });
  document.body.appendChild(b);
}
function closeSheet() { const b = $(".sheet-back"); if (b) b.remove(); }
let popEl = null;
function closePop() { if (popEl) { popEl.remove(); popEl = null; } }
function openPop(btn, text) {
  closePop();
  popEl = document.createElement("div"); popEl.className = "pop"; popEl.textContent = text; document.body.appendChild(popEl);
  const r = btn.getBoundingClientRect(), w = popEl.offsetWidth, hh = popEl.offsetHeight;
  popEl.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + "px";
  popEl.style.top = (r.bottom + hh + 12 > innerHeight ? Math.max(8, r.top - hh - 8) : r.bottom + 8) + "px";
}
function openRules() {
  openSheet(`<div class="row"><h3 class="grow">How to play</h3><button class="btn small" data-act="close">Close</button></div>
    <p>A pile of ${CFG.minN}–${CFG.maxN} treats that look almost the same.</p>
    <ul><li><b>Secret pick:</b> each player picks one treat as the poison for the other. On one phone, the other player looks away.</li>
    <li>Then take turns eating one treat each.</li>
    <li><b>Eat the poison picked for you and you lose the round:</b> the other player gets a point.</li>
    <li>You can't eat your own pick. Remember where it is! (Hold <b>yours</b> to check while the other player looks away.)</li>
    <li>Same pick for both: a new pile, pick again. Who eats first swaps every round.</li>
    <li><b>First to ${settings.win} points wins</b> (change it in Settings).</li></ul>
    <p><b>Online: your own phones.</b> One player makes a room, the other joins with Find players or its 2-digit code. Each picks on their own phone, so it works apart too. <b>Together: one phone.</b> Pass it between you, or play the computer.</p>`);
}

// ------------------------------------------------------------------ tabs + events
function setTab(t) {
  tab = t; closePop(); peeking = false;
  document.querySelectorAll("#tabs [data-tab]").forEach((b) => b.classList.toggle("on", b.dataset.tab === t));
  document.querySelectorAll(".view").forEach((v) => v.classList.toggle("on", v.id === "v-" + t));
  if (t === "play") renderPlay(); else if (t === "odds") renderOdds(); else renderSettings();
}
// Peek: hold to see your own poison (two players on one phone)
function setPeek(on) { if (peeking === on) return; peeking = on; const b = $("[data-act=peek]"); if (b) b.classList.toggle("on", on); if (G) updatePile(); }
document.addEventListener("pointerdown", (e) => { const b = e.target.closest("[data-act=peek]"); if (b) { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ } setPeek(true); } });
const unpeek = () => setPeek(false);
document.addEventListener("pointerup", unpeek);
document.addEventListener("pointercancel", unpeek);
document.addEventListener("contextmenu", (e) => { if (e.target.closest(".peek, .it")) e.preventDefault(); });
document.addEventListener("visibilitychange", () => { if (document.hidden) unpeek(); });
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") { closePop(); closeSheet(); }
  if (e.key === "Enter" && e.target.id === "netCode") { e.preventDefault(); netGo("join"); }
});
document.addEventListener("click", (e) => {
  const q = e.target.closest("[data-pop]");
  if (q) { e.stopPropagation(); if (popEl && popEl._for === q) { closePop(); return; } openPop(q, q.dataset.pop); popEl._for = q; return; }
  closePop();
  const tb = e.target.closest("#tabs [data-tab]"); if (tb) { setTab(tb.dataset.tab); return; }
  const md = e.target.closest("[data-mode]"); if (md) { if (NET.joining) netLeave(); if (md.dataset.mode === "net" && settings.mode !== "net") settings.back = settings.mode; settings.mode = md.dataset.mode; saveSettings(); renderSetup(); return; }
  const wn = e.target.closest("[data-win]"); if (wn) { settings.win = +wn.dataset.win; saveSettings(); renderSettings(); return; }
  const it = e.target.closest(".it"); if (it && G && !it.disabled) {
    const id = +it.dataset.id;
    G.sel = G.sel === id ? null : id;
    $(".actions").innerHTML = actionsHTML(); updatePile();
    return;
  }
  const b = e.target.closest("[data-act]"); if (!b || b.disabled) return;
  const a = b.dataset.act;
  if (a === "rules") openRules();
  else if (a === "close") closeSheet();
  else if (a === "play") startGame();
  else if (a === "uncover") { G.cover = false; G.sel = null; saveGame(); renderGame(); }
  else if (a === "poison") confirmPoison();
  else if (a === "eat") { if (G && G.sel != null) eat(G.r.turn, G.sel); }
  else if (a === "next") { if (isNet()) { if (G.phase === "result") { b.disabled = true; netAct({ t: "next" }); } } else nextRound(); }
  else if (a === "results") openResults();
  else if (a === "again") { closeSheet(); if (isNet()) { b.disabled = true; netAct({ t: "again" }); return; } gen++; G = null; store.del("poison:game"); renderSetup(); }
  else if (a === "quit") quitGame();
  else if (a === "netcreate") netGo("create");
  else if (a === "netjoin") netGo("join");
  else if (a === "netleave") netLeave();
  else if (a === "netstart") { if (NET.room) NET.room.start().then((r) => { if (!r.ok) toast(r.message); }); }
});
document.addEventListener("input", (e) => { const n = e.target.closest("[data-name]"); if (n) { settings.names[+n.dataset.name] = n.value.slice(0, 12); saveSettings(); } });
document.addEventListener("change", (e) => { if (e.target.id === "setBuzz") { settings.buzz = e.target.checked; saveSettings(); if (settings.buzz) buzz(30); } });
let rzT = 0;
addEventListener("resize", () => { clearTimeout(rzT); rzT = setTimeout(layoutPile, 60); });

// ------------------------------------------------------------------ the phone's Back button
function askLeave() {
  if (NET.joining) netLeave();                       // Back while joining: call it off
  else if (netOn()) openSheet(askHTML("Leave the room?", "Leave", "netleave"));
  else if (G.m.over) quitGame();
  else openSheet(askHTML("Quit this game?", "Quit", "quit"));
}
function wireBack() {
  backButton([
    ...panels({ closeSheet, tab: () => tab, setTab }),
    [() => G || netOn() || NET.joining, askLeave],
    [() => !G && !netOn() && settings.mode === "net", () => $(".setup > [data-mode]").click()],
  ]);
}

// ------------------------------------------------------------------ boot
function boot() {
  if (FX) FX.init({ game: "poison-pick", accent: "#f0b354" });
  const saved = store.get("poison:game", null);
  if (saved && saved.m && saved.m.v === 1 && saved.r && saved.pile && Array.isArray(saved.names)) {
    G = saved; G.sel = null; G.cpuBusy = false;
    if (G.mode === "two" && G.phase === "secret") G.cover = true;    // a reload never shows a half-made secret pick
  } else store.del("poison:game");
  setTab("play"); wireBack();
  // back into the room after a reload (loads the kit only if this browser was in one)
  try { if (localStorage.getItem("online.poison-pick")) loadNet().then((o) => o.resume()).catch(() => {}); } catch (e) { /* no storage */ }
  if (window.PWA) PWA.safeToReload = () => !netOn() && (!G || G.m.over) && !$(".sheet-back") && !(document.activeElement && document.activeElement.closest && document.activeElement.closest("input"));
  window.PoisonApp = { get G() { return G; }, get snap() { return NET.snap; }, settings, eat, canPick };
}
boot();
