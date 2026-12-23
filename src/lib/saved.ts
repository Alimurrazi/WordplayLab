import { highlight } from './forms';
import { isLanguage, type Language } from './languages';

const KEY = 'wordplay-saved';
/** Days until a word comes back, growing each time it is remembered. */
const GAPS = [1, 3, 7, 14, 30, 60];

export interface ReviewExample {
  text: string;
  /** The word as it appears in this sentence, e.g. "running". */
  answer: string;
  /** Missing for the app's own idiom examples. */
  source?: { href: string; name: string };
}
export interface SavedDetails {
  meaning?: string;
  example?: ReviewExample;
}
export interface SavedWord extends SavedDetails {
  language: Language;
  word: string;
  saved: number;
  /** How many times in a row it was remembered. */
  streak: number;
  /** When it should be reviewed next. */
  due: number;
}

function isSavedWord(x: unknown): x is SavedWord {
  const s = x as Partial<SavedWord> | null;
  return (
    isLanguage(s?.language) &&
    typeof s.word === 'string' &&
    [s.saved, s.streak, s.due].every((n) => typeof n === 'number' && Number.isFinite(n)) &&
    (s.meaning === undefined || typeof s.meaning === 'string') &&
    (s.example === undefined || (typeof s.example?.text === 'string' && typeof s.example.answer === 'string'))
  );
}

export function readSaved(): SavedWord[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(value) ? value.filter(isSavedWord) : [];
  } catch {
    return [];
  }
}
export function writeSaved(words: SavedWord[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(words));
  } catch {
    // Storage is full or blocked: saved words last until the page is closed.
  }
}

export const isSame = (a: { language: Language; word: string }, b: { language: Language; word: string }) =>
  a.language === b.language && a.word.toLowerCase() === b.word.toLowerCase();

export const newSaved = (language: Language, word: string, details: SavedDetails, now = Date.now()): SavedWord => ({
  language,
  word,
  ...details,
  saved: now,
  streak: 0,
  due: now,
});

export const isDue = (item: SavedWord, now = Date.now()) => item.due <= now;

/** A forgotten word stays due. A remembered one comes back after a longer gap, from the start of that day. */
export function grade(item: SavedWord, right: boolean, now = Date.now()): SavedWord {
  if (!right) return { ...item, streak: 0, due: Math.min(item.due, now) };
  const day = new Date(now);
  day.setHours(0, 0, 0, 0);
  day.setDate(day.getDate() + GAPS[Math.min(item.streak, GAPS.length - 1)]!);
  return { ...item, streak: item.streak + 1, due: day.getTime() };
}

export type Verdict = 'right' | 'accents' | 'form' | 'wrong';

const tidy = (s: string) => s.normalize('NFC').toLowerCase().replace(/’/g, "'").replace(/\s+/g, ' ').trim();
const plain = (s: string) => tidy(s).normalize('NFD').replace(/\p{M}/gu, '').replace(/ß/g, 'ss');

/** Missing accents and the basic form still count as remembering the word. */
export function checkAnswer(typed: string, item: SavedWord): Verdict {
  const answer = item.example?.answer ?? item.word;
  if (tidy(typed) === tidy(answer)) return 'right';
  if (!plain(typed)) return 'wrong';
  if (plain(typed) === plain(answer)) return 'accents';
  return plain(typed) === plain(item.word) ? 'form' : 'wrong';
}

/** Splits a sentence around the answer. Each gap between pieces is a blank. */
export function blankParts({ text, answer }: ReviewExample): string[] {
  const escaped = answer.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return text.split(new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, 'giu'));
}

/** The meaning without the word itself: "cosy, gemütlich" would give the answer away. */
export const hideWord = (meaning: string, { word, language }: SavedWord) =>
  // Notes such as "[with con ‘with’]" are grammar, not meaning.
  highlight(meaning.replace(/\s*\[[^\]]*\]/g, ''), word, language, [word])
    .map((p) => (p.hit ? '…' : p.text))
    .join('');
