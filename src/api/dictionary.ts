import { cached } from '../lib/cache';
import type { Language } from '../lib/languages';
import { getJson } from './http';
import { lookUpForeign } from './wiktionary';

export interface Sense {
  pos: string;
  definition: string;
  example?: string;
  gender?: string;
}
export interface Recording {
  region: string;
  pageId: string;
}
export interface DictionaryEntry {
  /** The dictionary's spelling, e.g. "Haus" for "haus". */
  headword: string;
  ipa: string | null;
  senses: Sense[];
  /** By part of speech, in the dictionary's order. */
  synonyms: Record<string, string[]>;
  /** Other forms of the word, where the dictionary lists them. */
  forms: string[];
  recordings: Recording[];
  sourceUrl: string;
  license: string;
}

export interface DictionaryReply {
  phonetics: { text?: string; audio?: string; sourceUrl?: string }[];
  meanings: {
    partOfSpeech: string;
    synonyms: string[];
    definitions: { definition: string; example?: string; synonyms: string[] }[];
  }[];
  sourceUrls: string[];
}

const RARE = /^\((?:[^)]*\b)?(?:obsolete|archaic|dated|historical|rare|vulgar|slang|offensive|derogatory|dialectal?)\b/i;

export function parseDictionary(word: string, reply: DictionaryReply[]): DictionaryEntry {
  const meanings = reply.flatMap((e) => e.meanings);
  const phonetics = reply.flatMap((e) => e.phonetics);
  const senses = meanings
    .flatMap((m) => m.definitions.map((d): Sense => ({ pos: m.partOfSpeech, definition: d.definition, example: d.example })))
    // "To run." explains nothing about "run".
    .filter((s) => s.definition.replace(/^(?:to|an?|the)\s+/i, '').replace(/\W+$/, '').toLowerCase() !== word.toLowerCase());
  const synonyms: DictionaryEntry['synonyms'] = {};
  for (const m of meanings) {
    const list = (synonyms[m.partOfSpeech] ??= []);
    list.push(...[...m.synonyms, ...m.definitions.flatMap((d) => d.synonyms)].filter((s) => !list.includes(s)));
  }
  return {
    headword: word,
    // Some entries list regional variants first, so prefer the one recorded as US or UK.
    ipa: (phonetics.find((p) => p.text && /-(?:us|uk)\.\w+$/i.test(p.audio ?? '')) ?? phonetics.find((p) => p.text))?.text ?? null,
    senses: [...senses.filter((s) => !RARE.test(s.definition)), ...senses.filter((s) => RARE.test(s.definition))],
    synonyms,
    forms: [],
    recordings: phonetics.flatMap((p) => {
      const pageId = p.audio && /[?&]curid=(\d+)/.exec(p.sourceUrl ?? '')?.[1];
      return pageId ? [{ pageId, region: /-(us|uk|au|ca|nz|ie|in)\.\w+$/i.exec(p.audio!)?.[1]?.toLowerCase() ?? '' }] : [];
    }),
    sourceUrl: reply[0]?.sourceUrls[0] ?? 'https://en.wiktionary.org',
    license: 'CC BY-SA 3.0',
  };
}

/** null when the dictionary does not have the word. */
export function lookUp(word: string, language: Language): Promise<DictionaryEntry | null> {
  if (language !== 'en') return cached(`entry:${language}:${word}`, () => lookUpForeign(word, language));
  const text = word.replace(/’/g, "'").toLowerCase();
  return cached(`entry:en:${text}`, async () => {
    const url = `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(text)}`;
    const reply = await getJson<DictionaryReply[]>(url);
    return reply && parseDictionary(text, reply);
  });
}
