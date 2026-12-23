// Builds src/data/cefr.json: { "abandon": "vB1", "run": "nA2 vA1" }
import { readFileSync, writeFileSync } from 'node:fs';

const POS = { noun: 'n', verb: 'v', vern: 'v', 'be-verb': 'v', 'do-verb': 'v', 'have-verb': 'v', 'modal auxiliary': 'v', adjective: 'a', adverb: 'r' };
const words = {};
for (const file of ['cefrj-vocabulary-profile-1.5.csv', 'octanove-vocabulary-profile-c1c2-1.0.csv']) {
  const text = readFileSync(new URL(`../data/${file}`, import.meta.url), 'utf8');
  for (const line of text.split(/\r?\n/).slice(1)) {
    // The first three columns never contain quotes or commas.
    const [heads, pos, level] = line.split(',');
    if (!/^[ABC][12]$/.test(level ?? '')) continue;
    for (const head of heads.split('/')) {
      const entry = (words[head.trim().toLowerCase()] ??= {});
      const code = POS[pos] ?? 'x';
      if (!entry[code] || level < entry[code]) entry[code] = level;
    }
  }
}
const out = Object.fromEntries(
  Object.entries(words).map(([w, e]) => [w, Object.entries(e).map(([p, l]) => p + l).join(' ')]),
);
writeFileSync(new URL('../src/data/cefr.json', import.meta.url), JSON.stringify(out));
console.log(`${Object.keys(out).length} words`);
