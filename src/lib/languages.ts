export const LANGUAGES = {
  en: { name: 'English', tatoeba: 'eng', grammar: 'en-US', example: 'break the ice' },
  es: { name: 'Spanish', tatoeba: 'spa', grammar: 'es', example: 'romper el hielo' },
  fr: { name: 'French', tatoeba: 'fra', grammar: 'fr', example: 'heureux' },
  de: { name: 'German', tatoeba: 'deu', grammar: 'de-DE', example: 'gemütlich' },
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
