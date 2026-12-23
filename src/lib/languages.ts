export const LANGUAGES = {
  en: { name: 'English', tatoeba: 'eng', grammar: 'en-US', starters: ['break the ice', 'journey', 'curious', 'decision', 'resilient', 'once in a blue moon'] },
  es: { name: 'Spanish', tatoeba: 'spa', grammar: 'es', starters: ['romper el hielo', 'hablar', 'camino', 'alegría', 'todavía', 'madrugar'] },
  fr: { name: 'French', tatoeba: 'fra', grammar: 'fr', starters: ['heureux', 'voyage', 'partager', 'rêve', 'pourtant', 'quotidien'] },
  de: { name: 'German', tatoeba: 'deu', grammar: 'de-DE', starters: ['gemütlich', 'Reise', 'verstehen', 'trotzdem', 'Heimat', 'Feierabend'] },
} as const;
export type Language = keyof typeof LANGUAGES;

const KEY = 'wordplay-language';
export const isLanguage = (x: unknown): x is Language => typeof x === 'string' && Object.hasOwn(LANGUAGES, x);

export function readLanguage(): Language {
  try {
    const saved = localStorage.getItem(KEY);
    return isLanguage(saved) ? saved : 'en';
  } catch {
    return 'en';
  }
}
export function saveLanguage(language: Language) {
  try {
    localStorage.setItem(KEY, language);
  } catch {
    // Not remembered, but still usable.
  }
}
