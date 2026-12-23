import { baseForms } from './forms';
import type { Level } from './words';

export type CefrLevel = Exclude<Level, 'Mixed'>;
export type Pos = 'noun' | 'verb' | 'adjective' | 'adverb' | 'other';
export type LevelEntry = Partial<Record<Pos, CefrLevel>>;
export type LevelTable = Record<string, string>;

const POS: Record<string, Pos> = { n: 'noun', v: 'verb', a: 'adjective', r: 'adverb', x: 'other' };
const ORDER: CefrLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
export const rank = (level: CefrLevel) => ORDER.indexOf(level);

/** Loaded on first use. Ships with the app, so it needs no connection to another service. */
export const loadLevels = (): Promise<LevelTable> =>
  import('../data/cefr.json').then((m) => m.default as unknown as LevelTable);

export function levelsOf(table: LevelTable, word: string): LevelEntry | null {
  for (const form of baseForms(word)) {
    if (!Object.hasOwn(table, form)) continue;
    return Object.fromEntries(table[form]!.split(' ').map((p) => [POS[p[0]!]!, p.slice(1)]));
  }
  return null;
}

export function easiest(entry: LevelEntry | null): CefrLevel | null {
  return entry ? (Object.values(entry).sort()[0] ?? null) : null;
}
