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
let caught = 0;
try {
  for (const [name, from, to] of BREAKS) {
    if (!orig.includes(from)) { console.log(`SKIP ${name}: text not found`); continue; }
    writeFileSync(FILE, orig.replace(from, to));
    const r = spawnSync(process.execPath, ["--test", "--test-reporter=tap", "tests/poison.test.mjs"], { cwd: new URL("..", import.meta.url), encoding: "utf8" });
    const fails = (r.stdout.match(/^# fail (\d+)/m) || [])[1];
    const ok = r.status !== 0;
    if (ok) caught++;
    console.log(`${ok ? "caught" : "MISSED"}  ${name}  (${fails || "?"} failing)`);
  }
} finally { writeFileSync(FILE, orig); }
console.log(`${caught} of ${BREAKS.length} breaks caught`);
process.exit(caught === BREAKS.length ? 0 : 1);
