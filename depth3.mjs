import { readFileSync } from 'fs';
const lines = readFileSync('src/main.js', 'utf8').split('\n');
let depth = 0;
const lows = [];
lines.forEach((l, i) => {
  let s = ''; let inStr = null, inLineC = false, inBlockC = false;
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
  if (depth === 0 && l.trim() && !/^function |^const |^let |^window|^addEventListener|^request|^document|^import/.test(l.trim())) lows.push(`${i + 1} d0: ${l.trim().slice(0, 50)}`);
  if (depth < 0) { console.log('UNDERFLOW at', i + 1, l); }
});
console.log('final:', depth);
console.log(lows.slice(0, 10).join('\n'));
