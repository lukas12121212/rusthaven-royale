import { readFileSync } from 'fs';
const lines = readFileSync('src/main.js', 'utf8').split('\n');
let depth = 0, inStr = null, inTpl = false, inLineC = false, inBlockC = false;
let prev = '';
const interesting = [];
lines.forEach((l, i) => {
  const ln = i + 1;
  // crude but effective: strip string literals and comments
  let s = '';
  for (let j = 0; j < l.length; j++) {
    const ch = l[j], nx = l[j+1];
    if (inLineC) break;
    if (inBlockC) { if (ch === '*' && nx === '/') { inBlockC = false; j++; } continue; }
    if (inStr) { if (ch === '\\') { j++; continue; } if (ch === inStr) inStr = null; continue; }
    if (ch === '"' || ch === "'") { inStr = ch; continue; }
    if (ch === '/' && nx === '/') { inLineC = true; break; }
    if (ch === '/' && nx === '*') { inBlockC = true; j++; continue; }
    s += ch;
  }
  inLineC = false;
  // count braces outside strings/comments (template literals ignored — rare braces)
  for (const ch of s) { if (ch === '{') depth++; else if (ch === '}') depth--; }
  if (/^(function |const |let |window\.|addEventListener|requestAnimationFrame|document\.|for \(const|setInterval)/.test(l.trim()) && depth <= 1) {
    interesting.push(`${ln} d=${depth} ${l.trim().slice(0, 60)}`);
  }
  prev = l;
});
console.log('final depth:', depth);
console.log(interesting.filter(x => Number(x.match(/^(\d+)/)[1]) > 2400 && Number(x.match(/^(\d+)/)[1]) < 3500).join('\n'));
