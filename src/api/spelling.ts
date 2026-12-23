import { cached } from '../lib/cache';
import type { Language } from '../lib/languages';
import { requestCheck } from './languagetool';

function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next.push(Math.min(next[j - 1]! + 1, row[j]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1)));
    }
    row = next;
  }
  return row[b.length]!;
}

/** Likely spellings for a word the dictionary does not have, closest first. Used once per unknown word. */
export function suggestSpelling(word: string, language: Language): Promise<string[]> {
  return cached(`spelling:${language}:${word}`, async () => {
    const { matches } = await requestCheck(word, language);
    const typos = matches.filter((m) => m.rule.category.id === 'TYPOS' && m.replacements.length);
    if (!typos.length) return [];
    // In a phrase, fix each wrong word with its best suggestion. A single word can offer a choice.
    const options = /\s/.test(word)
      ? [[...typos].reverse().reduce((t, m) => t.slice(0, m.offset) + m.replacements[0]!.value + t.slice(m.offset + m.length), word)]
      : typos[0]!.replacements.map((r) => r.value);
    const lower = word.toLowerCase();
    const different = [...new Set(options)].filter((o) => o !== word);
    return different.sort((a, b) => distance(lower, a.toLowerCase()) - distance(lower, b.toLowerCase())).slice(0, 3);
  });
}
