import { highlight } from './forms';
import { levelsOf, rank, type CefrLevel } from './levels';
import type { WordData } from './wordData';
import type { Level } from './words';

export interface Example {
  id: number;
  text: string;
  owner: string | null;
  license: string;
}
export interface RankedExample extends Example {
  /** Estimated from its words. */
  level: CefrLevel;
}

/** Sentence length in words. */
export const IDEAL_LENGTH: Record<Level, [number, number]> = {
  A1: [4, 8], A2: [5, 10], B1: [6, 13], B2: [8, 16], C1: [9, 20], C2: [9, 22], Mixed: [5, 14],
};

/** Ranks of the other words. Names are skipped; words missing from the lists count as hard. */
function otherWordRanks(text: string, word: string, data: WordData, forms: string[]): number[] {
  const ranks: number[] = [];
  let sentenceStart = true;
  for (const part of highlight(text, word, data.language, forms)) {
    if (!part.hit) {
      for (const [token] of part.text.matchAll(/[\p{L}'’-]+|[.!?]/gu)) {
        if (/^[.!?]$/.test(token)) {
          sentenceStart = true;
          continue;
        }
        const level = data.rankOf(token);
        // German gives every noun a capital, so a capital says nothing about names there.
        const isName =
          data.language !== 'de' && /^\p{Lu}/u.test(token) && (level === null || (!sentenceStart && token !== 'I'));
        if (!isName && /\p{L}/u.test(token)) ranks.push(level ?? 4);
        sentenceStart = false;
      }
    }
    if (part.hit) sentenceStart = false;
  }
  return ranks.sort((a, b) => a - b);
}

/** "run over" and "run into" are different verbs from "run", so they make poor first examples of it. */
const PARTICLE = /^\s+(?:over|into|out|off|down|up|across|away|through|along)\b/i;
function isPhrasal(text: string, word: string, data: WordData): boolean {
  if (data.language !== 'en' || /\s/.test(word) || !data.table || !levelsOf(data.table, word)?.verb) return false;
  const parts = highlight(text, word);
  return parts.some((p, i) => p.hit && PARTICLE.test(parts[i + 1]?.text ?? ''));
}

const LEVELS: CefrLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

export function rankSentences(
  examples: Example[],
  word: string,
  level: Level,
  data: WordData,
  forms: string[] = [],
): RankedExample[] {
  const [min, max] = IDEAL_LENGTH[level];
  const scored = examples.map((example) => {
    const ranks = otherWordRanks(example.text, word, data, forms);
    const length = example.text.split(/\s+/).length;
    const fits = level === 'Mixed' ? 1 : ranks.filter((r) => r <= rank(level)).length / (ranks.length || 1);
    const off = length < min ? min - length : Math.max(0, length - max);
    return { ...example, level: LEVELS[ranks[Math.floor((ranks.length - 1) * 0.9)] ?? 0]!, score: fits * 4 - off * 0.35 - (isPhrasal(example.text, word, data) ? 2 : 0) };
  });

  // Take the best each time, but push down sentences that start like ones already chosen.
  const seen = new Map<string, number>();
  const opening = (text: string) => text.toLowerCase().split(/\s+/).slice(0, 2).join(' ');
  const value = (e: (typeof scored)[number]) => e.score - (seen.get(opening(e.text)) ?? 0) * 0.8;
  const out: RankedExample[] = [];
  while (scored.length) {
    let best = 0;
    for (let i = 1; i < scored.length; i++) if (value(scored[i]!) > value(scored[best]!)) best = i;
    const { score: _, ...example } = scored.splice(best, 1)[0]!;
    seen.set(opening(example.text), (seen.get(opening(example.text)) ?? 0) + 1);
    out.push(example);
  }
  return out;
}
