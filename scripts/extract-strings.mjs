// Lists every English string the app passes to t("…"), so the 中文 dictionary can be checked for gaps.
// Run: node scripts/extract-strings.mjs            -> prints strings missing from src/lib/app/zh.ts
//      node scripts/extract-strings.mjs --all      -> prints every string
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const roots = ["src/components/app", "src/lib/app", "src/app/app"];
const files = [];
const walk = (dir) => { for (const f of readdirSync(dir)) { const p = join(dir, f); if (statSync(p).isDirectory()) walk(p); else if (/\.tsx?$/.test(f) && f !== "zh.ts") files.push(p); } };
roots.forEach(walk);

const found = new Set();
const re = /(?<![A-Za-z0-9_.])(?:t|trNow)\(\s*"((?:[^"\\]|\\.)*)"/g;
for (const f of files) {
  const src = readFileSync(f, "utf8");
  for (const m of src.matchAll(re)) found.add(JSON.parse(`"${m[1]}"`));
  // texts kept in a table and translated when shown: const REVERTS = { Name: "English text", … }
  for (const block of src.matchAll(/const (?:REVERTS|TEXTS)[^=]*=\s*\{([\s\S]*?)\n\};/g))
    for (const m of block[1].matchAll(/:\s*"((?:[^"\\]|\\.)*)"/g)) found.add(JSON.parse(`"${m[1]}"`));
}
const zhSrc = readFileSync("src/lib/app/zh.ts", "utf8");
const have = new Set([...zhSrc.matchAll(/^\s*"((?:[^"\\]|\\.)*)":/gm)].map((m) => JSON.parse(`"${m[1]}"`)));
const all = process.argv.includes("--all");
const out = [...found].filter((s) => all || !have.has(s)).sort();
const stale = [...have].filter((s) => !found.has(s));
if (process.argv.includes("--json")) console.log(JSON.stringify(out));
else {
  for (const s of out) console.log(JSON.stringify(s));
  console.error(`${found.size} strings in the app, ${have.size} translated, ${out.length} ${all ? "listed" : "missing"}, ${stale.length} unused in zh.ts`);
  if (stale.length && process.argv.includes("--stale")) for (const s of stale) console.error("unused: " + JSON.stringify(s));
}
