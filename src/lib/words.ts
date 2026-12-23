import type { Language } from './languages';

export const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2', 'Mixed'] as const;
export type Level = (typeof LEVELS)[number];

export const CONTEXTS = {
  'Everyday conversation': 'that you might say to a friend',
  Storytelling: 'that could begin a story',
  'Work and study': 'that you might use at work or in class',
  'Academic writing': 'that would fit in an essay',
  'Casual and funny': 'that would make a friend laugh',
} as const;
export type Context = keyof typeof CONTEXTS;

export interface WordSet {
  language: Language;
  words: string[];
  level: Level;
  context: Context;
}

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

export function addWords(words: string[], raw: string): string[] {
  const next = [...words];
  for (const item of raw.split(/[,\n]/)) {
    const clean = item.replace(/\s+/g, ' ').trim();
    if (clean && !next.some((w) => same(w, clean))) next.push(clean);
  }
  return next;
}
