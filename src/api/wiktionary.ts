import type { Language } from '../lib/languages';
import type { DictionaryEntry, Sense } from './dictionary';
import { getJson } from './http';

/** Meanings in English for words in other languages, from the English Wiktionary. */
interface RawSense {
  definition: string;
  tags: string[];
  synonyms: string[];
  subsenses?: RawSense[];
}
export interface WiktionaryReply {
  word: string;
  entries: {
    partOfSpeech: string;
    pronunciations: { type: string; text: string }[];
    forms: { word: string; tags: string[] }[];
    senses: RawSense[];
    synonyms: string[];
  }[];
  source?: { url: string; license: { name: string } };
}

const NOT_FORMS = ['table-tags', 'inflection-template', 'auxiliary', 'class', 'obsolete', 'romanization'];
const LAST = ['form of', 'obsolete', 'archaic', 'dated', 'rare', 'vulgar', 'slang', 'proper noun'];
const isForm = (s: RawSense) => s.tags.includes('form of') || /^inflection of\b/i.test(s.definition);
const isLast = (s: RawSense) => isForm(s) || s.tags.some((t) => LAST.includes(t));

export function parseWiktionary(reply: WiktionaryReply): DictionaryEntry | null {
  const senses: { raw: RawSense; sense: Sense }[] = [];
  const synonyms: DictionaryEntry['synonyms'] = {};
  const forms = new Set<string>();
  const phrase = reply.word.includes(' ');

  for (const entry of reply.entries) {
    const pos = entry.partOfSpeech;
    const list = (synonyms[pos] ??= []);
    for (const raw of entry.senses) {
      const gender = raw.tags.filter((t) => ['masculine', 'feminine', 'neuter'].includes(t)).join(' or ');
      const definition = raw.definition.trim().replace(/:$/, '');
      if (definition) senses.push({ raw, sense: { pos, definition, gender: gender || undefined } });
    }
    list.push(...[...entry.synonyms, ...entry.senses.flatMap((s) => s.synonyms)].filter((s) => !list.includes(s)));
    for (const { word, tags } of entry.forms) {
      if (tags.some((t) => NOT_FORMS.includes(t)) || !/^\p{L}/u.test(word)) continue;
      // "ha hablado" would highlight the helper verb too, and "hablado" is listed anyway.
      if (word.includes(' ') === phrase) forms.add(word);
    }
  }
  if (!senses.length) return null;
  return {
    headword: reply.word,
    ipa: reply.entries.flatMap((e) => e.pronunciations).find((p) => p.type === 'ipa')?.text ?? null,
    senses: [...senses.filter((s) => !isLast(s.raw)), ...senses.filter((s) => isLast(s.raw))].map((s) => s.sense).slice(0, 24),
    synonyms,
    forms: [...forms].slice(0, 400),
    recordings: [],
    sourceUrl: reply.source?.url.startsWith('https://') ? reply.source.url : 'https://en.wiktionary.org',
    license: reply.source?.license.name ?? 'CC BY-SA 4.0',
  };
}

export async function lookUpForeign(word: string, language: Language): Promise<DictionaryEntry | null> {
  const lower = word.toLowerCase();
  // Capitals matter: "haus" is a rare verb form, "Haus" is the noun.
  const spellings = [...new Set([word, lower, lower.charAt(0).toUpperCase() + lower.slice(1)])];
  let fallback: DictionaryEntry | null = null;
  for (const spelling of spellings) {
    const url = `https://freedictionaryapi.com/api/v1/entries/${language}/${encodeURIComponent(spelling.replace(/’/g, "'"))}`;
    const reply = await getJson<WiktionaryReply>(url);
    const entry = reply && parseWiktionary(reply);
    if (!entry) continue;
    if (reply.entries.some((e) => e.senses.some((s) => !isForm(s)))) return entry;
    fallback ??= entry;
  }
  return fallback;
}
