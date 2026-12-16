// Two phones in one online room, on the REAL shared Firestore project (like _online/test/two-browsers.mjs).
// node tests/two-browsers.mjs <url> [outDir] [--engine webkit|chromium]
// Host makes a room (2-digit code), the friend finds it with "Find players" and joins with one tap, the host
// starts. Round 1: both pick the same treat -> new pile; then different picks, checked secret on the other
// phone; turns until someone is poisoned; first to 3 plays out; Play again resets on both; the host leaves
// (the kit's expiry sweeps the room).
import { createRequire } from "node:module"; import path from "node:path"; import os from "node:os"; import fs from "node:fs";
const require = createRequire(import.meta.url);
const pw = require(path.join(os.homedir(), ".claude/tools/node_modules/playwright"));
const url = process.argv[2] || "http://127.0.0.1:8942/", out = process.argv[3] && !process.argv[3].startsWith("--") ? process.argv[3] : null;
const engine = process.argv.includes("--engine") ? process.argv[process.argv.indexOf("--engine") + 1] : "webkit";
if (out) fs.mkdirSync(out, { recursive: true });
const bad = [], ok = (c, t) => { console.log((c ? "ok   " : "FAIL ") + t); if (!c) bad.push(t); };
const b = await pw[engine].launch();
const dev = { ...pw.devices["iPhone 15"], viewport: { width: 393, height: 659 } };
if (engine !== "webkit") delete dev.isMobile;
const noise = (t) => /access control checks|Fetch API cannot load|due to access control/.test(t);
const mk = async (tag) => {
  const ctx = await b.newContext(dev), page = await ctx.newPage(); page.setDefaultTimeout(30000);
  const errs = []; page.on("pageerror", (e) => { if (!noise(e.message)) errs.push(e.message); }); page.on("console", (m) => { if (m.type() === "error" && !noise(m.text())) errs.push(m.text()); });
  await page.goto(url); await page.waitForFunction(() => window.PoisonApp); return { page, errs, tag };
};
const shot = (p, n) => (out ? p.page.screenshot({ path: path.join(out, `${p.tag}-${n}.png`) }) : null);
const st = (p) => p.page.evaluate(() => { const G = PoisonApp.G; return G && G.mode === "net" ? { phase: G.phase, me: G.me, turn: G.r.turn, poison: G.r.poison, eaten: G.r.eaten, pileNo: G.pileNo, points: G.m.points, over: G.m.over, busy: G.busy, hist: G.m.hist.length } : null; });
const H = await mk("host"), F = await mk("friend");
let code = "";
try {
  await H.page.click("[data-mode=net]"); await H.page.fill("#netName", "Hosty"); await H.page.click("[data-act=netcreate]");
  await H.page.waitForSelector("#netCodeShow"); code = (await H.page.textContent("#netCodeShow")).trim();
  ok(/^[1-9][0-9]$/.test(code), "room made, 2-digit code " + code);
  await shot(H, "1-lobby-alone");
  await F.page.click("[data-mode=net]"); await F.page.fill("#netName", "Frendo");
  await F.page.waitForSelector("[data-online-find]");
  await F.page.click("[data-online-find]");
  await F.page.waitForSelector(`[data-room="${code}"]`, { timeout: 30000 });
  ok(true, "Find players lists the host's room");
  await shot(F, "1-find");
  await F.page.click(`[data-room="${code}"]`);
  await H.page.waitForFunction(() => /Frendo/.test(document.querySelector(".net-people").textContent));
  ok(true, "one tap joined: the friend shows in the host's lobby");
  await shot(H, "2-lobby"); await shot(F, "2-lobby");
  await H.page.click("[data-act=netstart]");
  await Promise.all([H.page.waitForSelector(".pile .it"), F.page.waitForSelector(".pile .it")]);
  ok(true, "both phones get the pile");
  // round 1: the same pick on both -> new pile
  const pile0 = (await st(H)).pileNo;
  for (const p of [H, F]) { await p.page.locator('.it[data-id="0"]').click(); await p.page.click("[data-act=poison]"); }
  for (const p of [H, F]) await p.page.waitForFunction((n) => PoisonApp.G && PoisonApp.G.pileNo > n && PoisonApp.G.phase === "secret", pile0);
  ok(true, "same pick: a new pile on both, pick again");
  // different picks; the friend's pick never on the host's screen
  await H.page.locator('.it[data-id="2"]').click(); await H.page.click("[data-act=poison]");
  await shot(H, "3-waiting");
  await F.page.locator('.it[data-id="5"]').click(); await F.page.click("[data-act=poison]");
  for (const p of [H, F]) await p.page.waitForFunction(() => PoisonApp.G && PoisonApp.G.phase === "turns");
  const hs = await st(H), fs2 = await st(F);
  const n0 = await H.page.evaluate(() => PoisonApp.G.r.n);
  ok(hs.poison[0] === 2 && hs.poison[1] === n0 && fs2.poison[1] === 5 && fs2.poison[0] === n0, "each phone holds only its own pick (the other is a stand-in past the pile) " + JSON.stringify([hs.poison, fs2.poison]));
  ok(await H.page.locator('.it[data-id="5"].locked').count() === 0 && await H.page.locator('.it[data-id="2"].locked').count() === 1, "host sees only its own pick locked");
  await shot(H, "4-turns"); await shot(F, "4-turns");
  // play out to the end of the game: whoever's turn it is eats a random legal treat
  let rounds = 0, bites = 0, sawOdds = false;
  for (let k = 0; k < 400; k++) {
    const s = await st(H);
    if (s.over) break;
    if (s.phase === "result") {
      const p = rounds % 2 ? H : F; rounds++;
      if (rounds === 1) { await shot(H, "5-result"); await shot(F, "5-result"); }
      await p.page.waitForSelector("[data-act=next]:not([disabled])"); await p.page.click("[data-act=next]");
      for (const q of [H, F]) await q.page.waitForFunction(() => PoisonApp.G && PoisonApp.G.phase === "secret");
      for (const q of [H, F]) { const n = await q.page.locator(".it:not([disabled])").count(); await q.page.locator(".it:not([disabled])").nth(q === H ? 0 : n - 1).click(); await q.page.click("[data-act=poison]"); }
      await H.page.waitForTimeout(800);
      const s2 = await st(H);
      if (s2.phase === "secret" && s2.poison[0] < 0) for (const q of [H, F]) { const n = await q.page.locator(".it:not([disabled])").count(); await q.page.locator(".it:not([disabled])").nth(q === H ? 1 : n - 2).click(); await q.page.click("[data-act=poison]"); }
      continue;
    }
    if (s.phase !== "turns" || s.busy) { await H.page.waitForTimeout(300); continue; }
    const p = s.turn === 0 ? H : F;
    const q = await st(p);
    if (!q || q.phase !== "turns" || q.turn !== q.me || q.busy) { await H.page.waitForTimeout(300); continue; }
    const items = p.page.locator(".it:not([disabled])"), n = await items.count();
    if (!n) { await H.page.waitForTimeout(300); continue; }
    await items.nth(Math.floor(Math.random() * n)).click();
    if (!sawOdds) { sawOdds = /1 in \d+ is poison/.test(await p.page.textContent("[data-act=eat]")); }
    await p.page.click("[data-act=eat]"); bites++;
    if (bites === 1) { await p.page.waitForTimeout(350); await shot(p, "6-biting"); }
    await p.page.waitForFunction((e) => PoisonApp.G && !PoisonApp.G.busy && (PoisonApp.G.r.eaten.length > e || PoisonApp.G.phase !== "turns"), q.eaten.length, { timeout: 30000 });
    await H.page.waitForTimeout(1200);
  }
  ok(sawOdds, "Eat button shows the 1-in-N chance");
  for (const p of [H, F]) await p.page.waitForFunction(() => PoisonApp.G && PoisonApp.G.m.over, null, { timeout: 30000 });
  const hEnd = await st(H), fEnd = await st(F);
  ok(Math.max(...hEnd.points) === 3 && JSON.stringify(hEnd.points) === JSON.stringify(fEnd.points), "first to 3, same score on both " + JSON.stringify(hEnd.points));
  await H.page.waitForTimeout(2000); await shot(H, "7-over"); await shot(F, "7-over");
  await F.page.evaluate(() => { const s = document.querySelector(".sheet-back"); if (s) s.remove(); });
  await F.page.click(".actions [data-act=again]");
  for (const p of [H, F]) await p.page.waitForFunction(() => PoisonApp.G && !PoisonApp.G.m.over && PoisonApp.G.m.points.join() === "0,0" && PoisonApp.G.phase === "secret", null, { timeout: 30000 });
  ok(true, "Play again: a fresh game on both");
  for (const p of [H, F]) ok(await p.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), p.tag + ": no sideways scroll");
} catch (e) { ok(false, String(e.message).split("\n")[0]); if (out) { await shot(H, "x"); await shot(F, "x"); } }
try { await F.page.click("#tabs [data-tab=settings]"); await F.page.click("[data-act=netleave]"); await H.page.click("#tabs [data-tab=settings]"); await H.page.click("[data-act=netleave]"); await H.page.waitForTimeout(1500); } catch (e) { /* ignore */ }
for (const p of [H, F]) ok(!p.errs.length, p.tag + ": no page errors " + p.errs.slice(0, 2).join(" | "));
await b.close();
console.log(bad.length ? `\n${bad.length} FAILED` : "\nall ok"); process.exitCode = bad.length ? 1 : 0;
