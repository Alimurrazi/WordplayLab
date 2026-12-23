import type { DictionaryEntry, Sense } from '../api/dictionary';
import { rank, type LevelEntry, type Pos } from './levels';

/** Commonest part of speech first, judged by its level: "run" is a verb before it is a noun. */
export function sortSenses(entry: DictionaryEntry | null, levels: LevelEntry | null): Sense[] {
  if (!entry) return [];
  const listed = Object.keys(entry.synonyms);
  const order = (s: Sense) => {
    const level = levels?.[s.pos as Pos];
    return (level ? rank(level) : 9) * 100 + listed.indexOf(s.pos);
  };
  return [...entry.senses].sort((a, b) => order(a) - order(b));
}
