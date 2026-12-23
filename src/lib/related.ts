import { related } from '../api/datamuse';
import type { DictionaryEntry } from '../api/dictionary';
import { baseForms } from './forms';
import { levelsOf, type LevelTable, type Pos } from './levels';
import type { WordData } from './wordData';

export interface Related {
  similar: string[];
  pairs: string[];
}

/** Keeps words a learner is likely to meet: the ones on the level lists. */
function known(words: string[], table: LevelTable, not: string, pos?: Pos): string[] {
  const seen = new Set([not.toLowerCase()]);
  return words.filter((w) => {
    const entry = levelsOf(table, w);
    const bases = baseForms(w);
    if (!entry || (pos && !entry[pos]) || bases.some((b) => seen.has(b))) return false;
    bases.forEach((b) => seen.add(b));
    return true;
  });
}

export async function findRelated(word: string, pos: string, entry: DictionaryEntry | null, data: WordData): Promise<Related> {
  if (data.language !== 'en') {
    const common = (entry?.synonyms[pos] ?? []).filter((s) => data.rankOf(s) !== null);
    return { similar: common.slice(0, 5), pairs: [] };
  }
  const { table } = data;
  if (!table || /\s/.test(word)) return { similar: [], pairs: [] };
  const similarNow = known(entry?.synonyms[pos] ?? [], table, word);
  const [synonyms, partners] = await Promise.all([
    similarNow.length < 2 ? related('rel_syn', word) : [],
    pos === 'noun' ? related('rel_jjb', word) : pos === 'adjective' ? related('rel_jja', word) : [],
  ]);
  // A very long list means many unrelated senses ("run": bleed, campaign, ladder), which misleads.
  const extra = synonyms.length <= 25 ? known([...similarNow, ...synonyms], table, word) : similarNow;
  return {
    similar: (similarNow.length < 2 ? extra : similarNow).slice(0, 5),
    pairs: known(partners, table, word, pos === 'noun' ? 'adjective' : 'noun')
      .slice(0, 4)
      .map((p) => (pos === 'noun' ? `${p} ${word}` : `${word} ${p}`)),
  };
}
