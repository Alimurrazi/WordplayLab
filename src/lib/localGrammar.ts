import type { Issue } from './grammar';

interface Rule {
  pattern: RegExp;
  fix: (...groups: string[]) => string;
  message: string;
}

/**
 * Only patterns that are wrong wherever they match belong here. The old page's
 * he/she/it, they/we/you and a/an rules were removed because they "corrected"
 * good English, such as "Does he like" and "an hour".
 */
const RULES: Rule[] = [
  {
    pattern: /\bI(?: am|['’]m) agree\b/gi,
    fix: () => 'I agree',
    message: '“Agree” is a verb, so it does not need “am” before it.',
  },
  {
    // "could of course" is correct.
    pattern: /\b(could|would|should) of\b(?! course)/gi,
    fix: (_, verb) => `${verb} have`,
    message: 'Use “have” here. “Could of” is how it sounds, not how it is written.',
  },
  {
    // "discuss about 20 topics" is correct.
    pattern: /\b(discuss(?:ed|es|ing)?) about\b(?!\s+(?:\d|half\b|a (?:dozen|hundred|thousand|third|quarter)\b))/gi,
    fix: (_, verb) => verb!,
    message: '“Discuss” takes its topic directly, so it does not need “about”.',
  },
  {
    // Only as a reply on its own: "thanks for your welcome" is correct.
    pattern: /(?<=^|[.!?,]\s*)(y)our welcome(?=\s*(?:[.!?,]|$))/gi,
    fix: (_, y) => `${y}ou’re welcome`,
    message: '“You’re” means “you are”. “Your” shows that something belongs to you.',
  },
  {
    // "there is many a story" is correct.
    pattern: /\b(there) is many\b(?! an? )/gi,
    fix: (_, there) => `${there} are many`,
    message: 'Use “there are” with a plural, as in “there are many books”.',
  },
  {
    // "I have 20 years of experience" is correct.
    pattern: /\bI have (\d{1,3}) years(?: old)?(?=\s*(?:[.!?,]|$))/gi,
    fix: (_, age) => `I am ${age} years old`,
    message: 'If this is your age, say “I am … years old” in English.',
  },
];

export function localIssues(text: string): Issue[] {
  return RULES.flatMap(({ pattern, fix, message }) =>
    [...text.matchAll(pattern)].map((m) => ({
      offset: m.index,
      length: m[0].length,
      replacement: fix(...m),
      message,
    })),
  );
}

/** Capital letter at the start, punctuation at the end. */
export function finishingTouches(text: string, found: Issue[]): Issue[] {
  if (!text) return [];
  const extra: Issue[] = [];

  const start = text.search(/[^\s"'“‘(¿¡«„]/);
  const first = text.charAt(start);
  const isBrandName = /^\p{Ll}\p{Lu}/u.test(text.slice(start)); // iPhone, eBay
  if (/\p{Ll}/u.test(first) && !isBrandName) {
    const atStart = found.find((i) => i.offset === start && i.length > 0);
    if (atStart?.replacement) {
      // The first word already has a suggestion: capitalise that, not the original.
      atStart.replacement = atStart.replacement.charAt(0).toUpperCase() + atStart.replacement.slice(1);
    } else if (!atStart) {
      extra.push({
        offset: start,
        length: 1,
        replacement: first.toUpperCase(),
        message: 'Begin a sentence with a capital letter.',
      });
    }
  }

  const last = found.find((i) => i.offset + i.length === text.length);
  const ending = last?.replacement ?? text;
  if (!/[.!?…][\s"'”’)»“]*$/.test(ending)) {
    extra.push({
      offset: text.length,
      length: 0,
      replacement: '.',
      message: 'End a sentence with a full stop, question mark or exclamation mark.',
    });
  }
  return extra;
}
