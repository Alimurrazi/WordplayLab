import type { Language } from './languages';
import { easiest, levelsOf, loadLevels, rank, type LevelTable } from './levels';

/** What we know about single words in one language. */
export interface WordData {
  language: Language;
  /** English only: official level lists. */
  table: LevelTable | null;
  /** 0 (A1) to 5 (C2), or null when the word is not listed. */
  rankOf: (word: string) => number | null;
  /** Other languages: how common the word is in film subtitles. */
  commonness: (word: string) => string | null;
}

const LISTS = {
  es: () => import('../data/freq-es.json'),
  fr: () => import('../data/freq-fr.json'),
  de: () => import('../data/freq-de.json'),
};

export function fromFrequency(language: Language, list: string): WordData {
  const places = new Map(list.split(' ').map((w, i) => [w, i + 1]));
  const place = (word: string) => places.get(word.toLowerCase());
  return {
    language,
    table: null,
    rankOf: (word) => {
      // In "l'hiver" and "j'ai", the part after the apostrophe is the real word.
      const at = place(word.split(/['’]/).filter(Boolean).at(-1) ?? '');
      if (at === undefined) return null;
      const rankAt = [800, 1600, 3200, 6400, 12_800].findIndex((limit) => at <= limit);
      return rankAt === -1 ? 5 : rankAt;
    },
    commonness: (word) => {
      if (/\s/.test(word)) return null;
      const at = place(word) ?? Infinity;
      return at <= 1000 ? 'Very common' : at <= 5000 ? 'Common' : at <= 20_000 ? 'Less common' : 'Rare';
    },
  };
}

export async function loadWordData(language: Language): Promise<WordData> {
  try {
    if (language !== 'en') return fromFrequency(language, (await LISTS[language]()).default as string);
    const table = await loadLevels();
    return {
      language,
      table,
      rankOf: (word) => {
        const level = easiest(levelsOf(table, word));
        return level && rank(level);
      },
      commonness: () => null,
    };
  } catch {
    // Without the lists, examples still show; they are just not sorted by level.
    return { language, table: null, rankOf: () => null, commonness: () => null };
  }
}
