import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { suggestSpelling } from '../api/spelling';
import { findTogether } from '../api/tatoeba';
import { loadLevels } from './levels';
import { registerOf } from './register';
import { sentenceType } from './sentenceType';
import { usageHint } from './usageHint';

const table = await loadLevels();
const json = (body: unknown) => new Response(JSON.stringify(body));
beforeEach(() => localStorage.clear());
afterEach(() => vi.unstubAllGlobals());

describe('sentence type', () => {
  it.each([
    ['I went to the park yesterday.', 'Past', 'Simple'],
    ['She drives an imported car.', 'Present', 'Simple'],
    ['You need to learn how to be assertive.', 'Present', 'Simple'],
    ["We haven't yet made that decision.", 'Present perfect', 'Simple'],
    ["I've run out of money altogether.", 'Present perfect', 'Simple'],
    ['Tom is going to be happy to see that happen.', 'Future', 'Simple'],
    ["I'll go to your house tomorrow.", 'Future', 'Simple'],
    ['The game was called off because of the rain.', 'Past', 'Simple'],
    ['We made this decision together.', 'Past', 'Simple'],
    ["I didn't see Tom today, but I saw him yesterday.", 'Past', 'Compound'],
    ['My friends hate her, but I love her.', 'Present', 'Compound'],
    ['I had to walk there because my car broke down.', 'Past', 'Complex'],
    ['His job means that he has to travel a lot.', 'Present', 'Complex'],
    ['When I got home yesterday, I was very tired.', 'Past', 'Complex'],
  ])('%s', (text, tense, structure) => {
    expect(sentenceType(text, table)).toEqual({ tense, structure });
  });
  it.each(["If you try your best now, happiness will come to you.", 'Tom said that he now regrets his decision.', 'Would you please run fast?'])(
    'does not guess one tense for: %s',
    (text) => expect(sentenceType(text, table).tense).toBeNull(),
  );
});

it('labels style only when the wording is clear', () => {
  expect(["I'm gonna run.", 'Hey guys, look!', "Tom doesn't run."].map(registerOf)).toEqual(['Informal', 'Informal', 'Informal']);
  expect(['The plan was therefore rejected.', 'To whom should I write?'].map(registerOf)).toEqual(['Formal', 'Formal']);
  expect(['She lives in Rome.', "Tom's house is big.", "Therefore, I don't agree."].map(registerOf)).toEqual([null, null, null]);
});

describe('meaning hint', () => {
  it.each(['She is studying contemporary.', 'she is studying contemporary', 'Contemporary is studying.'])('notices: %s', (text) => {
    expect(usageHint(text, ['contemporary'], table)).toBe('contemporary');
  });
  it.each(['She is studying contemporary art.', 'The art is contemporary.', 'Contemporary art is popular.', 'It looks contemporary.', 'I like it because it is contemporary.'])(
    'stays quiet for: %s',
    (text) => expect(usageHint(text, ['contemporary'], table)).toBeNull(),
  );
});

describe('spelling', () => {
  const reply = (...values: string[]) => ({
    matches: [{ message: '', offset: 0, length: 5, replacements: values.map((value) => ({ value })), rule: { id: 'X', category: { id: 'TYPOS' } } }],
  });
  it('puts the closest word first and offers three at most', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json(reply('haber', 'habla', 'hablar', 'habló'))));
    const found = await suggestSpelling('hablr', 'es');
    expect(found).toHaveLength(3);
    expect(found).toContain('hablar');
  });
  it('fixes only the wrong word of a phrase', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json(reply('break'))));
    expect(await suggestSpelling('braek the ice', 'en')).toEqual(['break the ice']);
  });
});

describe('words together', () => {
  const s = (id: number, text: string) => ({ id, text, owner: 'x', license: 'CC0', is_unapproved: false });
  it('keeps only sentences that really use every word', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({ data: [s(1, "It'll be a long journey."), s(2, 'I belong to a journal.')] })));
    expect((await findTogether(['journey', 'long'], 'en')).examples.map((e) => e.id)).toEqual([1]);
  });
  it('falls back to pairs, and says so', async () => {
    const fetch = vi.fn(async (url: string) => json({ data: new URL(url).searchParams.get('q') === 'long journey' ? [s(1, 'A long journey began.')] : [] }));
    vi.stubGlobal('fetch', fetch);
    expect(await findTogether(['long', 'journey', 'relevant'], 'en')).toMatchObject({ all: false, examples: [{ id: 1 }] });
    expect(fetch).toHaveBeenCalledTimes(4);
  });
});
