import { cached } from '../lib/cache';
import { getJson } from './http';

type Relation = 'rel_syn' | 'rel_jjb' | 'rel_jja';

/** rel_syn: synonyms. rel_jjb: adjectives used with a noun. rel_jja: nouns used with an adjective. */
export function related(relation: Relation, word: string): Promise<string[]> {
  const params = new URLSearchParams({ [relation]: word.toLowerCase(), max: '40' });
  return cached(`${relation}:${word.toLowerCase()}`, async () =>
    ((await getJson<{ word: string }[]>(`https://api.datamuse.com/words?${params}`)) ?? []).map((r) => r.word),
  );
}
