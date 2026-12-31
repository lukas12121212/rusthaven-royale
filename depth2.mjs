import { readFileSync } from 'fs';
const lines = readFileSync('src/main.js', 'utf8').split('\n');
let depth = 0;
lines.forEach((l, i) => {
  let s = '';
  let inStr = null, inLineC = false, inBlockC = false;
  for (let j = 0; j < l.length; j++) {
    const ch = l[j], nx = l[j + 1];
    if (inLineC) break;
    if (inBlockC) { if (ch === '*' && nx === '/') { inBlockC = false; j++; } continue; }
    if (inStr) { if (ch === '\\') { j++; continue; } if (ch === inStr) inStr = null; continue; }
    if (ch === '"' || ch === "'") { inStr = ch; continue; }
    if (ch === '/' && nx === '/') break;
    if (ch === '/' && nx === '*') { inBlockC = true; j++; continue; }
    s += ch;
  }
  for (const ch of s) { if (ch === '{') depth++; else if (ch === '}') depth--; }
  if (i + 1 >= 2560 && i + 1 <= 2600) console.log(`${i + 1} d=${depth}`);
});
