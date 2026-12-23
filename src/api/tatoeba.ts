import { cached } from '../lib/cache';
import { highlight } from '../lib/forms';
import { LANGUAGES, type Language } from '../lib/languages';
import { IDEAL_LENGTH, type Example } from '../lib/rankSentences';
import type { Level } from '../lib/words';
import { getJson } from './http';

const ENOUGH = 5;
const CRUDE: Record<Language, RegExp> = {
  en: /\b(?:fuck|shit|bitch|cunt|whore|slut|nigg|fagg?ot|rape[ds]?\b|porn|dick(?:head)?\b|penis|vagina|bastard)/i,
  es: /\b(?:put[ao]s?\b|mierda|coño|jod[ei]|foll[ao]|polla\b|cabr[oó]n|maric[oó]n|viola(?:r|da|ron)\b|pene\b)/i,
  fr: /en fou[st]\b|\b(?:put(?:e|ain)|merde|salope|connard|connasse|encul|bite\b|niqu|fout(?:re|u|ais|ent)|viol(?:er|ée?)\b|pénis)/i,
  de: /(?:schei(?:ß|ss)|\bfick|fotze|arschloch|\bhure|schlampe|vergewaltig|\bpenis)/i,
};

interface Reply {
  data: (Example & { is_unapproved: boolean })[];
}

/** Search operators are removed, so typing "-ice" or "(" cannot break the search. */
export const searchText = (word: string) =>
  word.replace(/’/g, "'").replace(/[^\p{L}\p{N}' -]/gu, ' ').replace(/(^|\s)[-']+|[-']+(?=\s|$)/g, ' ').replace(/\s+/g, ' ').trim();

/**
 * Tatoeba answers about one request every three seconds per visitor, so most
 * words must be served by a single search.
 */
async function search(text: string, language: Language, [min, max]: [number, number], nativeOnly: boolean): Promise<Example[]> {
  // Random order, because the default puts the shortest sentences first.
  const params = new URLSearchParams({ lang: LANGUAGES[language].tatoeba, sort: 'random', limit: '100', word_count: `${min}-${max}`, q: `"${text}"` });
  if (nativeOnly) params.set('is_native', 'yes');
  const reply = await getJson<Reply>(`https://api.tatoeba.org/unstable/sentences?${params}`, 25_000);
  return (reply?.data ?? []).filter((s) => !s.is_unapproved);
}

export function findExamples(word: string, level: Level, language: Language, forms: string[] = []): Promise<Example[]> {
  const text = searchText(word);
  if (!text) return Promise.resolve([]);
  const length = IDEAL_LENGTH[level];
  return cached(`examples:${language}:${length.join('-')}:${forms.length ? 'forms' : 'plain'}:${word.toLowerCase()}`, async () => {
    const found = new Map<string, Example>();
    const collect = (sentences: Example[]) => {
      for (const { id, text: sentence, owner, license } of sentences) {
        // The search also returns relatives ("decisive" for "decision"), so keep only real uses.
        if (CRUDE[language].test(sentence) || !highlight(sentence, word, language, forms).some((p) => p.hit)) continue;
        const key = sentence.toLowerCase().replace(/[^\p{L}]/gu, '');
        if (!found.has(key)) found.set(key, { id, text: sentence, owner, license });
      }
    };
    // Phrases are too rare to be picky about, so they go straight to the wide search.
    if (!text.includes(' ')) collect(await search(text, language, length, true));
    if (found.size < ENOUGH) collect(await search(text, language, [3, 26], false));
    return [...found.values()];
  });
}

export interface Together {
  /** Whether the sentences use every word, or only two of them. */
  all: boolean;
  examples: Example[];
}

/** Sentences that use several words at once: all of them if possible, otherwise pairs. */
export function findTogether(words: string[], language: Language): Promise<Together> {
  return cached(`together:${language}:${words.join('|').toLowerCase()}`, async () => {
    const lookFor = async (group: string[]): Promise<Example[]> => {
      const texts = group.map(searchText);
      if (texts.some((t) => !t)) return [];
      const query = texts.map((t) => (t.includes(' ') ? `"${t}"` : t)).join(' ');
      const params = new URLSearchParams({ lang: LANGUAGES[language].tatoeba, sort: 'random', limit: '60', word_count: '4-26', q: query });
      const reply = await getJson<Reply>(`https://api.tatoeba.org/unstable/sentences?${params}`, 25_000);
      return (reply?.data ?? [])
        .filter((s) => !s.is_unapproved && !CRUDE[language].test(s.text))
        .filter((s) => group.every((w) => highlight(s.text, w, language).some((p) => p.hit)))
        .map(({ id, text, owner, license }) => ({ id, text, owner, license }));
    };
    const complete = await lookFor(words);
    if (complete.length || words.length < 3) return { all: true, examples: complete.slice(0, 20) };
    // Each search takes a few seconds, so try only three pairs.
    const pairs = [[0, 1], [1, 2], [0, 2]].map((pair) => pair.map((i) => words[i]!));
    const found: Example[] = [];
    for (const pair of pairs) found.push(...(await lookFor(pair)).slice(0, 5));
    return { all: false, examples: [...new Map(found.map((e) => [e.id, e])).values()] };
  });
}
