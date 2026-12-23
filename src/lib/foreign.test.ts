import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { lookUp } from '../api/dictionary';
import { toIssues } from '../api/languagetool';
import { findExamples } from '../api/tatoeba';
import { parseWiktionary, type WiktionaryReply } from '../api/wiktionary';
import haus from '../test/fixtures/de-haus-verb.json';
import Haus from '../test/fixtures/de-Haus-noun.json';
import deMistakes from '../test/fixtures/de-mistakes.json';
import casa from '../test/fixtures/es-casa.json';
import hablar from '../test/fixtures/es-hablar.json';
import frMistakes from '../test/fixtures/fr-mistakes.json';
import frSpacing from '../test/fixtures/fr-spacing.json';
import sentences from '../test/fixtures/tatoeba-hablar.json';
import { highlight } from './forms';
import { checkGrammar } from './grammar';
import { readHistory, remember } from './history';
import { rankSentences } from './rankSentences';
import { sortVoices } from './speech';
import { loadWordData } from './wordData';

const json = (body: unknown) => new Response(JSON.stringify(body));
beforeEach(() => localStorage.clear());
afterEach(() => vi.unstubAllGlobals());
const parse = (reply: unknown) => parseWiktionary(reply as WiktionaryReply)!;
const hits = (text: string, word: string, lang: 'es' | 'fr' | 'de', forms?: string[]) =>
  highlight(text, word, lang, forms).filter((p) => p.hit).map((p) => p.text);

describe('dictionary', () => {
  it('knows the forms of a verb, without helper words', () => {
    const { forms } = parse(hablar);
    expect(forms).toEqual(expect.arrayContaining(['hablo', 'hablé', 'hablado']));
    expect(forms.some((f) => f.includes(' ') || f.includes('conj') || f.includes('table'))).toBe(false);
  });
  it('puts real meanings before "inflection of ..." and keeps the gender', () => {
    expect(parse(casa).senses[0]).toMatchObject({ definition: 'house', gender: 'feminine' });
  });
  it('finds the noun "Haus" when the learner types "haus"', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => json(url.endsWith('/Haus') ? Haus : haus)));
    expect((await lookUp('haus', 'de'))!.headword).toBe('Haus');
  });
});

describe('finding the word in a sentence', () => {
  it('uses the listed forms and ignores relatives', () => {
    const { forms } = parse(hablar);
    expect(hits('No hablaremos de eso, habla él.', 'hablar', 'es', forms)).toEqual(['hablaremos', 'habla']);
    expect(hits('Es muy hablador.', 'hablar', 'es', forms)).toEqual([]);
  });
  it('finds phrases with a changed verb, and words after an apostrophe', () => {
    expect(hits('Olegario rompió el hielo.', 'romper el hielo', 'es')).toEqual(['rompió el hielo']);
    expect(hits('J’aime l’hiver.', 'hiver', 'fr', ['hivers'])).toEqual(['hiver']);
  });
  it('keeps only matching Tatoeba sentences', async () => {
    const fetch = vi.fn(async (_: string) => json(sentences));
    vi.stubGlobal('fetch', fetch);
    const found = await findExamples('hablar', 'B1', 'es', parse(hablar).forms);
    expect(fetch.mock.calls[0]![0]).toContain('lang=spa');
    expect(found.length).toBeGreaterThan(20);
  });
});

describe('grammar', () => {
  const de = 'Ich habe ein großer Haus. Er gehen nach Hause. Das ist ein Feler.';
  it('offers choices for grammar, and fixes plain spelling', () => {
    const issues = toIssues(deMistakes, de, 'de');
    const verb = issues.find((i) => de.slice(i.offset).startsWith('Er gehen'))!;
    expect(verb.replacement).toBeNull();
    expect(verb.options).toContain('Er geht');
    expect(issues.at(-1)).toMatchObject({ kind: 'Spelling', replacement: 'Fehler' });
  });
  it('does not call normal French spacing a mistake', () => {
    expect(toIssues(frSpacing, 'Où est la gare? C\'est "bon"!', 'fr')).toEqual([]);
    expect(toIssues(frMistakes, "J'ai un grand maison. Ils mange du poisson. C'est une ereur.", 'fr')).toHaveLength(3);
  });
  it.each([['¿Dónde está?', 'es'], ['« C’est bon ! »', 'fr'], ['„Das ist gut.“', 'de']] as const)('accepts %s', async (text, lang) => {
    vi.stubGlobal('fetch', vi.fn(async () => json({ matches: [] })));
    expect((await checkGrammar(text, lang)).issues).toEqual([]);
  });
  it('does not use the English rules on other languages', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({ matches: [] })));
    expect((await checkGrammar('I am agree.', 'de')).issues).toEqual([]);
  });
});

describe('word lists', () => {
  it('says how common a word is', async () => {
    const es = await loadWordData('es');
    expect([es.commonness('casa'), es.commonness('madrugar'), es.commonness('romper el hielo')]).toEqual(['Very common', 'Rare', null]);
    expect((await loadWordData('fr')).rankOf("l'homme")).toBe(0);
  });
  it('does not mistake German nouns for names when sorting', async () => {
    const de = await loadWordData('de');
    const s = (id: number, text: string) => ({ id, text, owner: null, license: 'CC0' });
    const out = rankSentences([s(1, 'Das Haus hat eine Zwangsvollstreckung und Hypothekenschuld.'), s(2, 'Das Haus hat eine Tür und Fenster.')], 'Haus', 'A1', de);
    expect(out[0]!.id).toBe(2);
  });
});

it('keeps each language’s sets, and treats old sets as English', () => {
  localStorage.setItem('wordplay-history', JSON.stringify([{ id: 1, words: ['pan'], level: 'B1', context: 'Storytelling', created: '' }]));
  const next = remember(readHistory(), { language: 'es', words: ['pan'], level: 'B1', context: 'Storytelling' });
  expect(next.map((h) => h.language)).toEqual(['es', 'en']);
});

it('offers only voices for the chosen language', () => {
  const v = (lang: string, localService: boolean) => ({ lang, localService, name: lang }) as SpeechSynthesisVoice;
  expect(sortVoices([v('en-US', true), v('es-MX', true), v('es-ES', true), v('est-EE', true)], 'es').map((x) => x.lang)).toEqual(['es-ES', 'es-MX']);
});
