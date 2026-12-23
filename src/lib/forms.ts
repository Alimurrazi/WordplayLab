import type { Language } from './languages';

/** Irregular forms of common words: base form first. */
const IRREGULAR = `be am is are was were been being
have has had having|do does did done|go goes went gone|say said|get got gotten|make made|know knew known
think thought|take took taken|see saw seen|come came come|give gave given|find found|tell told|feel felt|leave left
keep kept|begin began begun|bring brought|write wrote written|sit sat|stand stood|lose lost|pay paid|meet met
run ran run|speak spoke spoken|buy bought|break broke broken|eat ate eaten|fall fell fallen|send sent|build built
drive drove driven|sleep slept|teach taught|catch caught|choose chose chosen|grow grew grown|hold held|hear heard
win won|forget forgot forgotten|understand understood|sing sang sung|swim swam swum|drink drank drunk|fly flew flown
draw drew drawn|wear wore worn|throw threw thrown|spend spent|sell sold|hide hid hidden|ride rode ridden|rise rose risen
become became become|feed fed|fight fought|forgive forgave forgiven|freeze froze frozen|hang hung|lead led|lend lent|light lit|mean meant
ring rang rung|shake shook shaken|shine shone|shoot shot|steal stole stolen|stick stuck|strike struck|swear swore sworn|wake woke woken|deal dealt|dig dug
man men|woman women|child children|foot feet|tooth teeth|mouse mice|good better best|bad worse worst`
  .split(/[|\n]/)
  .map((line) => line.trim().split(' '));

const FORMS = new Map(IRREGULAR.map(([base, ...rest]) => [base!, rest]));
const BASE = new Map(IRREGULAR.flatMap(([base, ...rest]) => rest.map((form) => [form, base!] as const)));

/** Simple past and past participle of an irregular verb form, e.g. "went" and "gone". */
export const IRREGULAR_PAST = new Set<string>();
export const IRREGULAR_PARTICIPLE = new Set<string>();
for (const [base, ...rest] of IRREGULAR) {
  if (base === 'be' || base === 'have' || base === 'do' || /^(?:man|woman|child|foot|tooth|mouse|good|bad)$/.test(base!)) continue;
  // "go goes went gone" lists the -s form as well.
  const past = rest.filter((form) => !form.endsWith('s'));
  IRREGULAR_PAST.add(past[0]!);
  IRREGULAR_PARTICIPLE.add(past.at(-1)!);
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function tokenPattern(token: string): string {
  const t = escape(token).replace(/['’]/g, "['’]");
  const lower = token.toLowerCase();
  if (!/^\p{L}{2,}$/u.test(token)) return t;
  const options = [`${t}(?:s|es|ed|d|ing)?`, ...(FORMS.get(lower) ?? [])];
  if (/e$/i.test(token)) options.push(`${t.slice(0, -1)}ing`);
  if (/[^aeiou]y$/i.test(token)) options.push(`${t.slice(0, -1)}ie[sd]`);
  if (/[^aeiou][aeiou][^aeiouwxy]$/i.test(token)) options.push(`${t}${t.at(-1)}(?:ed|ing)`);
  return `(?:${options.join('|')})`;
}

/** Spanish, French and German: the dictionary's list of forms, or a shared beginning when there is none. */
function foreignPattern(word: string, forms: string[]): string {
  const exact = [word, ...forms].map((w) => escape(w).replace(/['’]/g, "['’]").replace(/\s+/g, '\\s+'));
  if (forms.length && !/\s/.test(word)) return exact.sort((a, b) => b.length - a.length).join('|');
  // Phrases list few forms, so "rompió el hielo" is found through "romp" + "el hielo".
  const loose = word.split(/\s+/).map((t) => {
    const keep = Math.max(4, t.length - 2);
    return t.length < 4 ? escape(t) : `${escape(t.slice(0, keep))}\\p{L}{0,5}`;
  });
  return [...exact, loose.join('\\s+')].join('|');
}

/** Splits a sentence so the learner's word or phrase can be highlighted in any of its forms. */
export function highlight(
  sentence: string,
  word: string,
  language: Language = 'en',
  forms: string[] = [],
): { text: string; hit: boolean }[] {
  const body = language === 'en' ? word.trim().split(/\s+/).map(tokenPattern).join('\\s+') : foreignPattern(word.trim(), forms);
  return sentence
    .split(new RegExp(`(?<![\\p{L}\\p{N}])(${body})(?![\\p{L}\\p{N}])`, 'giu'))
    .map((text, i) => ({ text, hit: i % 2 === 1 }))
    .filter((part) => part.text);
}

/** Possible dictionary forms of a word, most likely first. */
export function baseForms(word: string): string[] {
  const w = word.toLowerCase().replace(/’/g, "'").replace(/(?:n't|'(?:s|re|ve|ll|d|m))$/, '');
  const out = [w];
  const irregular = BASE.get(w);
  if (irregular) out.push(irregular);
  if (/ie[sd]$/.test(w)) out.push(`${w.slice(0, -3)}y`);
  for (const ending of ['s', 'es', 'ed', 'ing', 'er', 'est', 'ly']) {
    if (!w.endsWith(ending) || w.length - ending.length < 2) continue;
    const stem = w.slice(0, -ending.length);
    out.push(stem);
    if (!/s$/.test(ending)) out.push(`${stem}e`);
    if (/([^aeiou])\1$/.test(stem)) out.push(stem.slice(0, -1));
    if (stem.endsWith('i')) out.push(`${stem.slice(0, -1)}y`);
  }
  return out;
}
