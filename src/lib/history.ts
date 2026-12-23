import { isLanguage } from './languages';
import { CONTEXTS, LEVELS, type WordSet } from './words';

/** Same key and fields as the original page, so sets saved there still open, as English. */
const KEY = 'wordplay-history';
const LIMIT = 20;

export interface SavedSet extends WordSet {
  id: number;
  created: string;
}

function isSavedSet(x: unknown): x is SavedSet {
  const s = x as Partial<SavedSet> | null;
  return (
    typeof s?.id === 'number' &&
    Array.isArray(s.words) &&
    s.words.length > 0 &&
    s.words.every((w) => typeof w === 'string') &&
    LEVELS.includes(s.level!) &&
    isLanguage(s.language) &&
    typeof s.context === 'string' &&
    Object.hasOwn(CONTEXTS, s.context)
  );
}

export function readHistory(): SavedSet[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(value) ? value.map((s: unknown) => (s && typeof s === 'object' ? { language: 'en', ...s } : s)).filter(isSavedSet) : [];
  } catch {
    return [];
  }
}

export function writeHistory(history: SavedSet[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(history));
  } catch {
    // Storage is full or blocked: the app still works, it just will not remember.
  }
}

export function remember(history: SavedSet[], set: WordSet): SavedSet[] {
  const key = (s: WordSet) => `${s.language}|${s.words.join('|')}`;
  const saved = { ...set, id: Date.now(), created: new Date().toISOString() };
  const others = history.filter((h) => h.language !== set.language);
  const own = [saved, ...history.filter((h) => h.language === set.language && key(h) !== key(set))];
  return [...own.slice(0, LIMIT), ...others];
}
