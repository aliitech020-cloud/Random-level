// Checks the game scripts: syntax of every file, every stage registered,
// and the crossword generator on many difficulty levels.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const dir = path.join(__dirname, '../app/src/main/assets');
let bad = 0;

const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
const scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map(m => m[1]);
for (const s of scripts) {
  const code = fs.readFileSync(path.join(dir, s), 'utf8');
  try { new vm.Script(code, { filename: s }); } catch (e) { bad++; console.log('SYNTAX', s, e.message); }
}
const stageFiles = fs.readdirSync(path.join(dir, 'stages')).filter(f => f.endsWith('.js'));
for (const f of stageFiles) if (!scripts.includes('stages/' + f)) { bad++; console.log('NOT LOADED', f); }

// run the stage files with a fake App to read their definitions
const defs = [];
const sandbox = { App: { register: d => defs.push(d) }, WORD_DATA: [], Puzzle: {}, document: {}, window: {} };
vm.createContext(sandbox);
for (const f of stageFiles) vm.runInContext(fs.readFileSync(path.join(dir, 'stages', f), 'utf8'), sandbox, { filename: f });
const ids = new Set();
for (const d of defs) {
  if (!d.id || !d.icon || !d.name || !d.name.ar || !d.name.en || !d.help || !d.help.ar || !d.help.en || !d.short || typeof d.create !== 'function') { bad++; console.log('BAD STAGE', d.id); }
  if (ids.has(d.id)) { bad++; console.log('DUPLICATE STAGE', d.id); }
  ids.add(d.id);
}
console.log('stages:', defs.map(d => d.icon + ' ' + d.id).join('  '));

// crossword generator: every difficulty used by the crossword stage
const words = require(path.join(dir, 'words.js'));
const P = require(path.join(dir, 'puzzle.js'));
for (let L = 1; L <= 46; L++) {
  for (let k = 0; k < 5; k++) {
    const g = P.generate(L, words, k * 7919 + L);
    for (const w of g.words) {
      w.letters.forEach((ch, i) => {
        const r = w.dir === 'd' ? w.r + i : w.r, c = w.dir === 'a' ? w.c + i : w.c;
        if (!g.cells[r][c] || g.cells[r][c].letter !== ch) { bad++; console.log('crossword mismatch', L, w.text); }
      });
    }
    if (g.words.length < 3) { bad++; console.log('crossword too few words', L); }
  }
}
// hidden password stage needs plain A-Z words of several lengths
for (let len = 3; len <= 8; len++) if (!words.some(w => w.l.length === len && /^[A-Z]+$/.test(w.w))) { bad++; console.log('no word of length', len); }

console.log(bad ? 'FAIL ' + bad : 'OK');
process.exit(bad ? 1 : 0);
