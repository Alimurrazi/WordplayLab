import type { Issue } from '../lib/grammar';
import { LANGUAGES, type Language } from '../lib/languages';

const URL_CHECK = 'https://api.languagetool.org/v2/check';
const TIMEOUT_MS = 12_000;

export class LanguageToolError extends Error {
  constructor(readonly status: number) {
    super(`LanguageTool answered ${status}`);
  }
}

export interface LanguageToolResponse {
  matches: {
    message: string;
    offset: number;
    length: number;
    replacements: { value: string }[];
    rule: { id: string; category: { id: string } };
  }[];
}

/** Style tips are not mistakes, and neither is spelling from another kind of English. */
const isMistake = (m: LanguageToolResponse['matches'][number]) =>
  !['STYLE', 'REDUNDANCY', 'TYPOGRAPHY'].includes(m.rule.category.id) &&
  !/\bis (?:British|American|Australian|Canadian|New Zealand|South African) English\b/i.test(m.message);

/** French typography wants a thin space before "?" and "!". Nobody types that, so it is not a mistake here. */
const withoutSpacing = (s: string) => s.replace(/\s*([?!:;«»"“”])\s*/g, '$1');

const KINDS: Record<string, string> = { TYPOS: 'Spelling', CASING: 'Capital letters', PUNCTUATION: 'Punctuation' };

export function toIssues(response: LanguageToolResponse, text: string, language: Language): Issue[] {
  return response.matches.filter(isMistake).flatMap((m) => {
    const before = text.slice(m.offset, m.offset + m.length);
    const values = m.replacements.map((r) => r.value);
    if (values[0] !== undefined && withoutSpacing(values[0]) === withoutSpacing(before)) return [];
    const issue: Issue = { offset: m.offset, length: m.length, replacement: values[0] ?? null, message: m.message };
    if (language === 'en') return [issue];
    issue.kind = KINDS[m.rule.category.id] ?? 'Grammar';
    // The first suggestion is often wrong here ("Er gehen": "Er gehe"), so the learner picks.
    if (issue.kind === 'Grammar' && values.length > 1) {
      issue.replacement = null;
      issue.options = values.slice(0, 4);
    }
    return [issue];
  });
}

/** Call only when the learner asks for something: the free service forbids automated requests. */
export async function requestCheck(text: string, language: Language, signal?: AbortSignal): Promise<LanguageToolResponse> {
  const timeout = AbortSignal.timeout(TIMEOUT_MS);
  const response = await fetch(URL_CHECK, {
    method: 'POST',
    body: new URLSearchParams({ text, language: LANGUAGES[language].grammar }),
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  if (!response.ok) throw new LanguageToolError(response.status);
  return (await response.json()) as LanguageToolResponse;
}

export const checkWithLanguageTool = async (text: string, language: Language, signal?: AbortSignal): Promise<Issue[]> =>
  toIssues(await requestCheck(text, language, signal), text, language);
