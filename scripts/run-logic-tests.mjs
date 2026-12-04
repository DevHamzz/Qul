// Runs every plain `*.test.ts` (node:assert style) with Node's built-in TypeScript stripping. Needs Node 22+.
import { spawnSync } from 'node:child_process';
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const roots = ['src', 'tools', 'backend/src'];
const skip = new Set(['node_modules', '__tests__']);
const found = [];
const walk = (d) => { for (const f of readdirSync(d)) { if (skip.has(f)) continue; const p = join(d, f); statSync(p).isDirectory() ? walk(p) : /\.test\.ts$/.test(f) && found.push(p); } };
roots.forEach(walk);

let failed = 0;
for (const f of found) {
  const r = spawnSync(process.execPath, ['--experimental-strip-types', '--no-warnings', f], { encoding: 'utf8' });
  const ok = r.status === 0;
  if (!ok) { failed++; console.log(`FAIL ${f}\n${r.stdout}${r.stderr}`); } else console.log(`ok   ${f}`);
}
console.log(`${found.length - failed}/${found.length} logic test files passed`);
process.exit(failed ? 1 : 0);
