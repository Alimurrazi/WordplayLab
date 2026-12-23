import { beforeEach, describe, expect, it } from 'vitest';
import { readHistory, remember } from './history';
import { highlight } from './forms';
import { findHiddenIdiom, findIdiom } from './idioms';
import { addWords } from './words';

describe('words', () => {
  it('splits on commas, tidies spaces and skips repeats', () => {
    expect(addWords(['Ice'], ' ice,  break   the ice ,, cake')).toEqual(['Ice', 'break the ice', 'cake']);
  });
  it('highlights whole words only, with simple endings', () => {
    expect(highlight('Cats like a cat, not education.', 'cat').filter((p) => p.hit).map((p) => p.text)).toEqual(['Cats', 'cat']);
  });
  it.each([
    ['She was running late.', 'run', 'running'],
    ['He broke the ice.', 'break the ice', 'broke the ice'],
    ['They are dancing.', 'dance', 'dancing'],
    ['She studies hard.', 'study', 'studies'],
    ['It’s raining cats and dogs.', "it's raining cats and dogs", 'It’s raining cats and dogs'],
  ])('finds other forms: %s', (sentence, word, hit) => {
    expect(highlight(sentence, word).find((p) => p.hit)?.text).toBe(hit);
  });
  it('does not match relatives of the word', () => {
    expect(highlight('He is decisive.', 'decision').some((p) => p.hit)).toBe(false);
  });
  it('copes with special characters', () => {
    expect(highlight('I use C++ daily.', 'C++').some((p) => p.hit)).toBe(true);
    expect(highlight('Really?', '(')).toEqual([{ text: 'Really?', hit: false }]);
  });
});

describe('idioms', () => {
  it('finds one from separate words, but not from inside other words', () => {
    expect(findHiddenIdiom(['cat', 'dogs'])?.phrase).toMatch(/cats and dogs/);
    expect(findHiddenIdiom(['education', 'dogma'])).toBeUndefined();
  });
  it('does not suggest an idiom the learner already typed', () => {
    expect(findIdiom('hit the books')?.phrase).toBe('hit the books');
    expect(findHiddenIdiom(['hit the books'])).toBeUndefined();
  });
});

describe('history', () => {
  beforeEach(() => localStorage.clear());
  it('opens sets saved by the original page and drops broken ones', () => {
    const old = { id: 1, words: ['cat'], level: 'B1', context: 'Storytelling', created: '2026-12-01T10:00:00Z', cards: [{ body: '<em>cat</em>' }] };
    localStorage.setItem('wordplay-history', JSON.stringify([old, null, { id: 2 }, { ...old, context: 'toString' }]));
    expect(readHistory().map((h) => h.id)).toEqual([1]);
  });
  it('survives unreadable storage', () => {
    localStorage.setItem('wordplay-history', '{oops');
    expect(readHistory()).toEqual([]);
  });
  it('keeps one entry per word set, newest first, 20 at most', () => {
    let h = remember([], { language: 'en', words: ['a'], level: 'B1', context: 'Storytelling' });
    for (let i = 0; i < 25; i++) h = remember(h, { language: 'en', words: [`w${i}`], level: 'B1', context: 'Storytelling' });
    h = remember(h, { language: 'en', words: ['w24'], level: 'C1', context: 'Storytelling' });
    expect(h).toHaveLength(20);
    expect(h[0]).toMatchObject({ language: 'en', words: ['w24'], level: 'C1' });
    expect(h.filter((x) => x.words[0] === 'w24')).toHaveLength(1);
  });
});
