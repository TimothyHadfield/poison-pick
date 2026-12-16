// Breaks the rules in js/poison.mjs on purpose, one at a time, and checks that `node --test` catches each.
//   node tools/mutation-check.mjs
// The file is restored after every break (and on any error).
import { readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

const FILE = new URL("../js/poison.mjs", import.meta.url);
const orig = readFileSync(FILE, "utf8");
const BREAKS = [
  ["own poison not locked", "&& r.poison[i] !== id;", ";"],
  ["own poison is the one that kills", "if (id === r.poison[1 - i])", "if (id === r.poison[i])"],
  ["poison doesn't end the round", "r.over = true; r.loser = i; return \"poison\";", "r.turn = 1 - i; return \"safe\";"],
  ["point to the loser", "const w = 1 - r.loser;", "const w = r.loser;"],
  ["turn doesn't pass", "r.turn = 1 - i;\n  return \"safe\";", "return \"safe\";"],
  ["eaten can be eaten again", "!r.eaten.includes(id) && ", ""],
  ["same poison allowed", "export const ready = (r) => r.poison[0] >= 0 && r.poison[1] >= 0 && !samePoison(r);", "export const ready = (r) => r.poison[0] >= 0 && r.poison[1] >= 0;"],
  ["repick keeps the picks", "r.poison = [-1, -1]; r.n = n;", "r.n = n;"],
  ["first to 2", "if (m.points[w] >= m.win)", "if (m.points[w] >= m.win - 1)"],
  ["first to 4", "if (m.points[w] >= m.win)", "if (m.points[w] > m.win)"],
  ["starter doesn't alternate", "m.starter = 1 - m.starter;", ""],
  ["round starts with player 0", "turn: m.starter,", "turn: 0,"],
  ["points after the game", "if (!r.over || m.over) return -1;", "if (!r.over) return -1;"],
  ["odds off by one", "for (let k = 1; k <= n - 2; k++)", "for (let k = 1; k <= n - 1; k++)"],
  ["computer may eat its own", "const ids = legal(r, i);", "const ids = Array.from({ length: r.n }, (_, k) => k).filter((k) => !r.eaten.includes(k));"],
];
// the online game (js/game.mjs)
const GFILE = new URL("../js/game.mjs", import.meta.url);
const gorig = readFileSync(GFILE, "utf8");
const GBREAKS = [
  ["online: poisons on the table mid-round", "poison: done ? r.poison : null,", "poison: r.poison,"],
  ["online: picks one at a time", "return [0, 1].filter((i) => s.r.poison[i] < 0);", "return [0, 1].filter((i) => s.r.poison[i] < 0).slice(0, 1);"],
  ["online: same pick allowed", "if (samePoison(s.r)) {", "if (false) {"],
  ["online: private view shows the other's pick", "const p = s.r.poison[seat];", "const p = s.r.poison[1 - seat];"],
  ["online: computer presses Next for the people", "return { t: \"pass\" };", "return p.phase === \"result\" ? { t: \"next\" } : { t: \"pass\" };"],
  ["online: no poisoning stops the game", "s.phase = s.m.over ? \"over\" : \"result\";", "s.phase = \"result\";"],
  ["online: Play again keeps the old score", "s.m = newMatch(s.m.win);", ""],
  ["online: odds count your own pick", "const k = legal(r, i).length;", "const k = r.n - r.eaten.length;"],
];
let caught = 0;
const run = (file, src, list) => {
  for (let [name, from, to] of list) {
    if (!src.includes(from) && src.includes(from.replace(/\n/g, "\r\n"))) { from = from.replace(/\n/g, "\r\n"); to = to.replace(/\n/g, "\r\n"); }   // a CRLF checkout
    if (!src.includes(from)) { console.log(`SKIP ${name}: text not found`); continue; }
    writeFileSync(file, src.replace(from, to));
    const r = spawnSync(process.execPath, ["--test", "--test-reporter=tap", "tests/poison.test.mjs", "tests/game.test.mjs"], { cwd: new URL("..", import.meta.url), encoding: "utf8" });
    const fails = (r.stdout.match(/^# fail (\d+)/m) || [])[1];
    const ok = r.status !== 0;
    if (ok) caught++;
    console.log(`${ok ? "caught" : "MISSED"}  ${name}  (${fails || "?"} failing)`);
    writeFileSync(file, src);
  }
};
try { run(FILE, orig, BREAKS); run(GFILE, gorig, GBREAKS); }
finally { writeFileSync(FILE, orig); writeFileSync(GFILE, gorig); }
const all = BREAKS.length + GBREAKS.length;
console.log(`${caught} of ${all} breaks caught`);
process.exit(caught === all ? 0 : 1);
