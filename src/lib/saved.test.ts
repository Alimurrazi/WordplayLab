import { beforeEach, expect, it } from 'vitest';
import { blankParts, checkAnswer, grade, hideWord, isDue, newSaved, readSaved } from './saved';

const now = new Date(2026, 11, 23, 22, 30).getTime();
const days = (from: number, to: number) => Math.round((to - new Date(from).setHours(0, 0, 0, 0)) / 864e5);
beforeEach(() => localStorage.clear());

it('waits longer each time a word is remembered, and starts again after a miss', () => {
  let item = newSaved('en', 'run', {}, now);
  expect(isDue(item, now)).toBe(true);
  const gaps = Array.from({ length: 7 }, () => days(now, (item = grade(item, true, now)).due));
  expect(gaps).toEqual([1, 3, 7, 14, 30, 60, 60]);
  item = grade({ ...item, due: now }, false, now);
  expect(item.streak).toBe(0);
  expect(isDue(item, now)).toBe(true);
});

it('is due from the start of the next day, not 24 hours later', () => {
  const item = grade(newSaved('en', 'run', {}, now), true, now);
  expect(isDue(item, new Date(2026, 11, 23, 23, 59).getTime())).toBe(false);
  expect(isDue(item, new Date(2026, 11, 24, 7).getTime())).toBe(true);
});

it('is fair about accents, capitals and forms', () => {
  const item = newSaved('es', 'hablar', { example: { text: 'Ayer hablé con él.', answer: 'hablé' } }, now);
  expect(['Hablé ', 'hable', 'hablar', 'comer', ''].map((a) => checkAnswer(a, item))).toEqual(['right', 'accents', 'form', 'wrong', 'wrong']);
  expect(checkAnswer('strasse', newSaved('de', 'Straße', {}, now))).toBe('accents');
});

it('blanks every use of the word, but not longer words', () => {
  expect(blankParts({ text: 'Running is fun, running a runningclub is not.', answer: 'running' })).toEqual(['', ' is fun, ', ' a runningclub is not.']);
});

it('does not give the answer away in the meaning', () => {
  expect(hideWord('cosy, gemütlich', newSaved('de', 'gemütlich', {}, now))).toBe('cosy, …');
  expect(hideWord('to speak [with con ‘with’]', newSaved('es', 'hablar', {}, now))).toBe('to speak');
});

it('ignores broken saved data', () => {
  localStorage.setItem('wordplay-saved', JSON.stringify([null, { word: 'x' }, { ...newSaved('en', 'ok', {}, now) }, { ...newSaved('en', 'bad', {}, now), example: {} }]));
  expect(readSaved().map((s) => s.word)).toEqual(['ok']);
});
