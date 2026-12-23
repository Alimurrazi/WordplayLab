import { baseForms } from './forms';
import { levelsOf, type LevelTable } from './levels';

/** Verbs that need a thing after them, so a describing word alone leaves the sentence unfinished. */
const NEEDS_OBJECT = new Set('study learn teach discuss want need buy use enjoy have write read explain describe'.split(' '));

/**
 * Catches one common mistake that grammar checkers accept: a describing word
 * used as if it were a thing, as in "She is studying contemporary".
 * It is a hint, never a correction, because rare correct uses exist. English only.
 */
export function usageHint(text: string, words: string[], table: LevelTable): string | null {
  for (const word of words) {
    if (/\s/.test(word)) continue;
    const entry = levelsOf(table, word);
    if (!entry?.adjective || entry.noun || entry.verb || entry.adverb || entry.other) continue;
    const w = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const asObject = new RegExp(`\\b(\\p{L}+)\\s+${w}\\s*(?:[.!?]|$)`, 'iu').exec(text.trim());
    const asSubject = new RegExp(`(?:^|[.!?]\\s+)${w}\\s+(?:is|was|are|were|has|have)\\s+(?:\\p{L}+ing)\\b`, 'iu').test(text.trim());
    if (asSubject || (asObject && baseForms(asObject[1]!).some((b) => NEEDS_OBJECT.has(b)))) return word;
  }
  return null;
}
