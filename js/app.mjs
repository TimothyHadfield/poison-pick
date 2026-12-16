// Poison Pick: the page. Setup, secret picks (with hand-the-phone covers), turns, the computer, results, odds, settings.
import { CFG, newMatch, newRound, setPoison, samePoison, repick, canPick, pick, endRound, botPoison, botPick, starterLoses } from "./poison.mjs";
import { THEMES, themeById, makePile, drawItem, gridFor } from "./treats.mjs";

const FX = window.FX;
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
const SET_DEF = { mode: "two", names: ["", ""], win: CFG.win, buzz: true };
const settings = Object.assign({}, SET_DEF, store.get("poison:settings", {}));
if (!["two", "cpu"].includes(settings.mode)) settings.mode = "two";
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
}

// ------------------------------------------------------------------ game holder
// G: { gid, mode, names, m (match), r (round), pile, phase: secret | turns | result | over,
//      order (who picks secretly first, second), sp (how many secret picks are in), cover, sel, last }
let G = null, tab = "play", gen = 0, peeking = false;
const isCpu = (i) => !!G && G.mode === "cpu" && i === 1;
const other = (i) => 1 - i;
const nameOf = (i) => G.names[i];
function saveGame() { if (G) store.set("poison:game", { ...G, sel: null }); }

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
function eat(i, id) {
  if (!G || G.phase !== "turns" || G.cover) return;
  const r = G.r;
  if (G.mode === "two" && r.turn === i && r.poison[i] === id) { toast("That's your own poison: pick another."); FX && FX.play("miss"); return; }
  const res = pick(r, i, id);
  if (!res) return;
  G.sel = null;
  const el = $(`.it[data-id="${id}"]`);
  if (res === "safe") {
    FX && FX.play("crunch", { pitch: 0.9 + Math.random() * 0.2 }); buzz(15);
    saveGame(); renderGame();
    return;
  }
  // poisoned
  const w = endRound(G.m, r);
  G.last = { loser: i, w, id };
  G.phase = G.m.over ? "over" : "result";
  saveGame(); renderGame();
  FX && FX.play("poison"); buzz([60, 50, 120]);
  bigMsg("Poisoned!", "bad");
  const table = $(".table"); if (FX && table) { FX.flash && FX.flash(table, "rgba(178,102,255,.45)"); }
  if (el && FX && FX.shake) FX.shake($(`.it[data-id="${id}"]`) || el);
  const my = gen;
  setTimeout(() => { if (my === gen) bigMsg(""); }, 1300);
  if (G.m.over) setTimeout(() => {
    if (my !== gen || !G || !G.m.over) return;
    const iWon = G.mode === "cpu" ? G.m.winner === 0 : true;
    FX && FX.play(iWon ? "win" : "lose"); FX && FX.celebrate && FX.celebrate({ kind: iWon ? "win" : "lose" });
    openResults();
  }, 1500);
}
// the computer's turn: a short think, it lifts one, then eats it
function maybeCpu() {
  if (!G || G.phase !== "turns" || G.cover || !isCpu(G.r.turn) || G.cpuBusy) return;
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
  // whose own poison this screen may show: the human's in vs-computer; the mover's while they hold Peek
  const mine = G.mode === "cpu" ? (r.poison[0] >= 0 && !G.cover ? 0 : -1) : (peeking && G.phase === "turns" && !G.cover ? r.turn : -1);
  pile.querySelectorAll(".it").forEach((b) => {
    const id = +b.dataset.id, eaten = r.eaten.includes(id), fatal = done && G.last && G.last.id === id;
    if (eaten && !fatal && !b.classList.contains("gone")) b.classList.add("eaten");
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
  if (!G || G.cover) return false;
  const r = G.r;
  if (G.phase === "secret") return !isCpu(pickerNow());
  if (G.phase !== "turns" || isCpu(r.turn)) return false;
  if (r.eaten.includes(id)) return false;
  if (G.mode === "cpu" && r.poison[0] === id) return false;    // your own, shown locked
  return true;
}

// ------------------------------------------------------------------ the table
function phaseText() {
  const r = G.r, nm = G.names, cpu = G.mode === "cpu";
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
function actionsHTML() {
  const r = G.r, nm = G.names, cpu = G.mode === "cpu";
  if (G.phase === "secret") {
    const i = pickerNow();
    if (G.cover) return `<button class="btn big warm" data-act="uncover">${esc(nm[i])}: I'm ready<span class="sub">only ${esc(nm[i])} looks</span></button>`;
    return `<button class="btn big warm" data-act="poison" ${G.sel == null ? "disabled" : ""}>Poison this one<span class="sub">${G.sel == null ? "tap one in the pile" : "for " + esc(cpu ? "the computer" : nm[other(i)])}</span></button>`;
  }
  if (G.phase === "turns") {
    if (G.cover) return `<button class="btn big warm" data-act="uncover">Start eating<span class="sub">${esc(nm[r.turn])} first</span></button>`;
    if (isCpu(r.turn)) return `<div class="wait">The computer is picking…</div>`;
    const peek = cpu ? "" : `<button class="btn peek" data-act="peek" aria-label="Hold to see your own poison"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg><span>Hold: yours</span></button>`;
    return `${peek}<button class="btn big warm" data-act="eat" ${G.sel == null ? "disabled" : ""}>Eat it<span class="sub">${G.sel == null ? "tap one in the pile" : cpu ? "your turn" : esc(nm[r.turn])}</span></button>`;
  }
  if (G.phase === "result") return `<button class="btn big warm" data-act="next">Next round<span class="sub">${esc(nm[G.m.starter])} ${cpu && G.m.starter === 0 ? "go" : "goes"} first</span></button>`;
  return `<button class="btn big" data-act="results">Results</button><button class="btn big warm" data-act="again">New game</button>`;
}
function renderGame() {
  const v = $("#v-play"); if (!G) return renderSetup();
  if (!$(".game", v) || $(".game", v).dataset.gid !== String(G.gid)) {
    v.innerHTML = `<div class="game" data-gid="${G.gid}">
      <div class="topbar"><span class="rnd">Round<b></b></span><span class="phase"></span><button class="q" data-act="rules" aria-label="Rules">?</button></div>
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
  const v = $("#v-play"), cpu = settings.mode === "cpu";
  v.innerHTML = `<div class="setup">
    <div class="hero"><img src="icon.svg" alt=""><h1>Poison Pick</h1></div>
    <div class="lbl-row"><span class="label">Play</span><button class="q" data-act="rules" aria-label="Rules">?</button></div>
    <div class="seg"><button data-mode="two" aria-pressed="${!cpu}">2 players</button><button data-mode="cpu" aria-pressed="${cpu}">Vs computer</button></div>
    ${cpu ? "" : `<div class="names">${[0, 1].map((i) => `<input class="txt" data-name="${i}" maxlength="12" placeholder="Player ${i + 1}" value="${esc(settings.names[i] || "")}" aria-label="Name of player ${i + 1}">`).join("")}</div>`}
    <div class="starts"><button class="btn big warm" data-act="play">Play<span class="sub">first to ${settings.win} · ${cpu ? "you go first" : "one phone, passed"}</span></button></div>
    <div class="links"><button class="btn small ghost" data-act="rules">Rules</button><a class="btn small ghost" href="../">All games</a></div>
  </div>`;
}
function renderPlay() { if (G) renderGame(); else renderSetup(); }

// ------------------------------------------------------------------ results, odds, settings
function openResults() {
  if (!G) return;
  const m = G.m, nm = G.names, cpu = G.mode === "cpu";
  const title = cpu ? (m.winner === 0 ? "You win!" : "The computer wins") : nm[m.winner] + " wins!";
  const rows = m.hist.map((h, k) => `<tr><td>${k + 1}</td><td>${esc(nm[h.starter])}</td><td>${h.eaten} of ${h.n}</td><td><b class="${h.w ? "pb" : "pa"}">${esc(nm[h.w])}</b></td></tr>`).join("");
  openSheet(`<div class="row"><h3 class="grow">${esc(title)}</h3><button class="btn small" data-act="close">Close</button></div>
    <div class="final"><span class="a">${m.points[0]}</span><span class="d">–</span><span class="b">${m.points[1]}</span></div>
    <table class="nums"><thead><tr><th>Round</th><th>First</th><th>Eaten</th><th>Point</th></tr></thead><tbody>${rows}</tbody></table>
    <div class="row"><button class="btn grow" data-act="close">See the pile</button><button class="btn warm grow" data-act="again">New game</button></div>`);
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
    ${G && !G.m.over ? `<button class="btn danger" data-act="quit">Quit this game</button>` : ""}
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
    <li><b>First to ${settings.win} points wins</b> (change it in Settings).</li></ul>`);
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
document.addEventListener("keydown", (e) => { if (e.key === "Escape") { closePop(); closeSheet(); } });
document.addEventListener("click", (e) => {
  const q = e.target.closest("[data-pop]");
  if (q) { e.stopPropagation(); if (popEl && popEl._for === q) { closePop(); return; } openPop(q, q.dataset.pop); popEl._for = q; return; }
  closePop();
  const tb = e.target.closest("#tabs [data-tab]"); if (tb) { setTab(tb.dataset.tab); return; }
  const md = e.target.closest("[data-mode]"); if (md) { settings.mode = md.dataset.mode; saveSettings(); renderSetup(); return; }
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
  else if (a === "next") nextRound();
  else if (a === "results") openResults();
  else if (a === "again") { closeSheet(); gen++; G = null; store.del("poison:game"); renderSetup(); }
  else if (a === "quit") quitGame();
});
document.addEventListener("input", (e) => { const n = e.target.closest("[data-name]"); if (n) { settings.names[+n.dataset.name] = n.value.slice(0, 12); saveSettings(); } });
document.addEventListener("change", (e) => { if (e.target.id === "setBuzz") { settings.buzz = e.target.checked; saveSettings(); if (settings.buzz) buzz(30); } });
let rzT = 0;
addEventListener("resize", () => { clearTimeout(rzT); rzT = setTimeout(layoutPile, 60); });

// ------------------------------------------------------------------ boot
function boot() {
  if (FX) FX.init({ game: "poison-pick", accent: "#f0b354" });
  const saved = store.get("poison:game", null);
  if (saved && saved.m && saved.m.v === 1 && saved.r && saved.pile && Array.isArray(saved.names)) {
    G = saved; G.sel = null; G.cpuBusy = false;
    if (G.mode === "two" && G.phase === "secret") G.cover = true;    // a reload never shows a half-made secret pick
  } else store.del("poison:game");
  setTab("play");
  if (window.PWA) PWA.safeToReload = () => (!G || G.m.over) && !$(".sheet-back") && !(document.activeElement && document.activeElement.closest && document.activeElement.closest("input"));
  window.PoisonApp = { get G() { return G; }, settings, eat, canPick };
}
boot();
