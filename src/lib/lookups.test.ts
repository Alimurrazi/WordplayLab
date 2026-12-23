import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { parseCommons, type CommonsReply } from '../api/commons';
import { parseDictionary } from '../api/dictionary';
import { findExamples, searchText } from '../api/tatoeba';
import commons from '../test/fixtures/commons-resilient.json';
import resilient from '../test/fixtures/dictionary-resilient.json';
import run from '../test/fixtures/dictionary-run.json';
import tatoeba from '../test/fixtures/tatoeba-resilient.json';
import { cached } from './cache';
import { easiest, levelsOf, loadLevels } from './levels';
import { rankSentences } from './rankSentences';
import { findRelated } from './related';
import { loadWordData } from './wordData';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
beforeEach(() => localStorage.clear());
afterEach(() => vi.unstubAllGlobals());
const table = await loadLevels();
const data = await loadWordData('en');

describe('levels', () => {
  it.each([['resilient', 'C1'], ['strong', 'A1'], ['cats', 'A1'], ['Decisions', 'B1'], ['went', 'A1'], ["don't", 'A1']])('%s is %s', (word, level) => {
    expect(easiest(levelsOf(table, word))).toBe(level);
  });
  it('admits when it does not know', () => {
    expect(levelsOf(table, 'zzqxv')).toBeNull();
    expect(levelsOf(table, 'constructor')).toBeNull();
  });
});

describe('ranking', () => {
  const s = (id: number, text: string) => ({ id, text, owner: 'x', license: 'CC0' });
  it('puts easy words first for beginners and names do not count against a sentence', () => {
    const out = rankSentences([s(1, 'Resilient ecosystems withstand anthropogenic perturbations.'), s(2, 'Tom is a very resilient boy.')], 'resilient', 'A1', data);
    expect(out[0]!.id).toBe(2);
    expect(out[0]!.level).toBe('A1');
  });
  it('puts plain uses before phrasal verbs', () => {
    const out = rankSentences([s(1, 'Tom got run over by a car yesterday.'), s(2, 'My brother can run very fast now.')], 'run', 'B1', data);
    expect(out[0]!.id).toBe(2);
  });
  it('does not lead with sentences that all start the same way', () => {
    const out = rankSentences([s(1, 'I like this old cat here.'), s(2, 'I like that old cat there.'), s(3, 'My old cat sleeps all day.')], 'cat', 'B1', data);
    expect(out.slice(0, 2).map((e) => e.id)).toContain(3);
    expect(out).toHaveLength(3);
  });
});

describe('Tatoeba', () => {
  it('keeps only sentences that use the word, and credits them', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json(tatoeba)));
    const found = await findExamples('resilient', 'B1', 'en');
    expect(found.length).toBeGreaterThan(5);
    expect(found.every((e) => /resilient/i.test(e.text) && e.license && e.id)).toBe(true);
  });
  it('searches once when that is enough, and only once for phrases', async () => {
    const fetch = vi.fn(async (_: string) => json(tatoeba));
    vi.stubGlobal('fetch', fetch);
    await findExamples('resilient', 'B1', 'en');
    expect(fetch).toHaveBeenCalledTimes(1);
    await findExamples('break the ice', 'B1', 'en');
    expect(fetch).toHaveBeenCalledTimes(2);
  });
  it('widens the search for a rare word', async () => {
    const fetch = vi.fn(async (_: string) => json({ data: [] }));
    vi.stubGlobal('fetch', fetch);
    expect(await findExamples('zzqxv', 'B1', 'en')).toEqual([]);
    expect(fetch.mock.calls.map(([url]) => url.includes('is_native'))).toEqual([true, false]);
  });
  it('cleans search operators', () => {
    expect(searchText('-ice (cold) | "x"')).toBe('ice cold x');
    expect(searchText('it’s well-known')).toBe("it's well-known");
    expect(searchText('???')).toBe('');
  });
});

describe('dictionary and recordings', () => {
  it('reads meanings and points to the original recording', () => {
    const entry = parseDictionary('resilient', resilient);
    expect(entry.senses[0]!.pos).toBe('adjective');
    expect(entry.recordings).toEqual([{ region: 'us', pageId: '50423048' }]);
  });
  it('drops "To run." as a meaning of run', () => {
    expect(parseDictionary('run', run).senses.map((s) => s.definition)).not.toContain('To run.');
  });
  it('uses the common pronunciation of run', () => {
    expect(parseDictionary('run', run).ipa).toBe('/ɹʌn/');
  });
  it('credits the person who recorded it, as plain text', () => {
    expect(parseCommons(commons as unknown as CommonsReply)).toMatchObject({ artist: 'Sylvanmoon', license: 'CC BY-SA 4.0' });
    expect(parseCommons({ query: { pages: { '-1': {} } } })).toBeNull();
  });
});

describe('related words', () => {
  it('prefers dictionary synonyms and keeps only words on the level lists', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json(['children', 'modulus', 'people', 'child'].map((word) => ({ word })))));
    expect(await findRelated('resilient', 'adjective', parseDictionary('resilient', resilient), data)).toEqual({
      similar: ['flexible', 'strong'],
      pairs: ['resilient children', 'resilient people'],
    });
  });
});

describe('cache', () => {
  it('asks once, remembers for a week, and does not remember errors', async () => {
    const load = vi.fn(async () => 'x');
    await Promise.all([cached('k', load), cached('k', load)]);
    await cached('k', load);
    expect(load).toHaveBeenCalledTimes(1);
    vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 8 * 864e5);
    await cached('k', load);
    expect(load).toHaveBeenCalledTimes(2);
    vi.restoreAllMocks();
    const bad = vi.fn(async () => { throw new Error('no'); });
    await expect(cached('bad', bad)).rejects.toThrow();
    await expect(cached('bad', bad)).rejects.toThrow();
    expect(bad).toHaveBeenCalledTimes(2);
  });
});
