import { checkWithLanguageTool, LanguageToolError } from '../api/languagetool';
import type { Language } from './languages';
import { finishingTouches, localIssues } from './localGrammar';

/** One suggestion. Offsets always refer to the text the learner wrote. */
export interface Issue {
  offset: number;
  length: number;
  /** null when we know something is wrong but have no fix to offer. */
  replacement: string | null;
  message: string;
  /** Languages other than English: what sort of mistake it is, in English. */
  kind?: string;
  /** Several possible fixes, for the learner to choose from. */
  options?: string[];
}

export interface GrammarResult {
  text: string;
  issues: Issue[];
  corrected: string;
  /** Set when LanguageTool could not be used and only the built-in checks ran. */
  onlineProblem: 'busy' | 'unreachable' | null;
}

const overlaps = (a: Issue, b: Issue) =>
  a.offset < b.offset + b.length && b.offset < a.offset + a.length;

/** Earlier groups win when two suggestions cover the same words. */
export function mergeIssues(...groups: Issue[][]): Issue[] {
  const kept: Issue[] = [];
  for (const issue of groups.flat()) if (!kept.some((k) => overlaps(k, issue))) kept.push(issue);
  return kept.sort((a, b) => a.offset - b.offset);
}

export function applyIssues(text: string, issues: Issue[]): string {
  return [...issues]
    .sort((a, b) => b.offset - a.offset)
    .reduce(
      (out, i) =>
        i.replacement === null
          ? out
          : out.slice(0, i.offset) + i.replacement + out.slice(i.offset + i.length),
      text,
    );
}

export async function checkGrammar(input: string, language: Language, signal?: AbortSignal): Promise<GrammarResult> {
  const text = input.trim();
  let online: Issue[] = [];
  let onlineProblem: GrammarResult['onlineProblem'] = null;
  try {
    online = await checkWithLanguageTool(text, language, signal);
  } catch (error) {
    if (signal?.aborted) throw error;
    onlineProblem = error instanceof LanguageToolError && error.status === 429 ? 'busy' : 'unreachable';
  }
  const main = mergeIssues(language === 'en' ? localIssues(text) : [], online);
  // Capital letter and full stop are judged after the other fixes, so they are never doubled up.
  const issues = mergeIssues(main, finishingTouches(text, main));
  return { text, issues, corrected: applyIssues(text, issues), onlineProblem };
}
