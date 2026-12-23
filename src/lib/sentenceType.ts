import { baseForms, IRREGULAR_PARTICIPLE, IRREGULAR_PAST } from './forms';
import { levelsOf, type LevelTable } from './levels';

export const TENSES = ['Present', 'Past', 'Future', 'Present perfect'] as const;
export const STRUCTURES = ['Simple', 'Compound', 'Complex'] as const;
export type Tense = (typeof TENSES)[number];
export type Structure = (typeof STRUCTURES)[number];

export interface SentenceType {
  /** null when the sentence mixes tenses or is not clear enough to say. */
  tense: Tense | null;
  structure: Structure | null;
}

const set = (words: string) => new Set(words.split(' '));
const SUBJECTS = set('i you he she it we they who everyone everybody someone somebody nobody');
const THIRD = set('he she it who everyone everybody someone somebody nobody');
const DETERMINERS = set('a an the my your his her its our their this that these those some any no every each');
const BE_NOW = set("am is are isn't aren't ain't 'm 're");
const BE_PAST = set("was were wasn't weren't");
const HAVE_NOW = set("have has haven't hasn't 've");
const MODAL = set("would could should might wouldn't couldn't shouldn't 'd");
const MODAL_NOW = set("can can't cannot must mustn't may");
const FUTURE = set("will won't shall 'll");
const SUBORDINATE = set('because although though while if unless whereas whether whenever wherever whose which');
const BETWEEN = set('not never always already just ever also still yet now really often recently i you he she it we they');

/** Rule-based and deliberately cautious: it answers null rather than guess. English only. */
export function sentenceType(text: string, table: LevelTable): SentenceType {
  const raw = text.replace(/’/g, "'").match(/\p{L}+(?:-\p{L}+)*(?:'t\b)?|'(?:m|re|ve|ll|d|s)\b|[,.;?!]/giu) ?? [];
  // "don't" is matched whole; "I'm" and "she's" become two pieces.
  const words = raw.map((w) => w.toLowerCase());
  const isVerb = (w: string) => baseForms(w).some((b) => Boolean(Object.hasOwn(table, b) && levelsOf(table, b)?.verb));
  /** "need" ends in -ed but is not a past form. */
  const isBaseVerb = (w: string) => Object.hasOwn(table, w) && Boolean(levelsOf(table, w)?.verb);
  const isOnlyVerb = (w: string) => {
    const entry = levelsOf(table, w);
    return Boolean(entry?.verb) && !entry?.noun && !entry?.adjective;
  };
  const found: (Tense | 'other')[] = [];
  const at: number[] = [];
  const add = (tense: Tense | 'other', i: number) => {
    found.push(tense);
    at.push(i);
  };
  const isParticiple = (w: string | undefined) => w !== undefined && (IRREGULAR_PARTICIPLE.has(w) || w === 'been' || w === 'had' || w === 'done' || (/ed$/.test(w) && isVerb(w)));
  /** Next word that is not an adverb or a pronoun, as in "have you ever seen". */
  const following = (i: number) => {
    let n = i + 1;
    while (n < words.length && BETWEEN.has(words[n]!)) n++;
    return words[n];
  };
  let expectsBase = false;

  words.forEach((w, i) => {
    // "he now regrets": look past the adverb to find the subject.
    let b = i - 1;
    while (b > 0 && BETWEEN.has(words[b]!) && !SUBJECTS.has(words[b]!)) b--;
    const before = words[b] ?? '';
    const near = words.slice(Math.max(0, i - 3), i).filter((n, k, all) => n !== "'s" || SUBJECTS.has(all[k - 1] ?? ''));
    if (/^[,.;?!]$/.test(w)) {
      expectsBase = false;
    } else if (FUTURE.has(w)) {
      add('Future', i);
      expectsBase = true;
    } else if (MODAL.has(w)) {
      add('other', i);
      expectsBase = true;
    } else if (MODAL_NOW.has(w) || /^(?:do|does|don't|doesn't)$/.test(w)) {
      if (expectsBase) expectsBase = false;
      else {
        add('Present', i);
        expectsBase = true;
      }
    } else if (/^(?:did|didn't)$/.test(w)) {
      add('Past', i);
      expectsBase = true;
    } else if (BE_PAST.has(w) || w === 'had' || w === "hadn't") {
      if (!(w === 'had' && near.some((n) => HAVE_NOW.has(n)))) add('Past', i);
    } else if (BE_NOW.has(w)) {
      add(words[i + 1] === 'going' && words[i + 2] === 'to' && isVerb(words[i + 3] ?? '') ? 'Future' : 'Present', i);
    } else if (w === "'s") {
      // After a pronoun it is "is" or "has". After a name it may be a possessive, so leave it out.
      if (SUBJECTS.has(before) || /^(?:that|there|what|where|here|how)$/.test(before)) add(isParticiple(following(i)) && following(i) === 'been' ? 'Present perfect' : 'Present', i);
    } else if (HAVE_NOW.has(w)) {
      if (expectsBase) expectsBase = false;
      else if (before !== 'to') add(isParticiple(following(i)) ? 'Present perfect' : 'Present', i);
    } else if (expectsBase && isVerb(w)) {
      expectsBase = false;
    } else if (
      (IRREGULAR_PAST.has(w) || (/ed$/.test(w) && isVerb(w) && !isBaseVerb(w))) &&
      !DETERMINERS.has(before) &&
      !/^(?:very|so|too|turn|turned|by|and|to|of|in)$/.test(before) &&
      // "is made", "has finished", "got lost": the tense is carried by the earlier word.
      !near.some((n) => BE_NOW.has(n) || BE_PAST.has(n) || HAVE_NOW.has(n) || /^(?:had|hadn't|be|been|being|get|got|gets|'s)$/.test(n)) &&
      // "run" and "come" are their own participles, never a past.
      !(IRREGULAR_PARTICIPLE.has(w) && Object.hasOwn(table, w) && levelsOf(table, w)?.verb)
    ) {
      add('Past', i);
    } else if (isVerb(w) && (!/(?:ing|ed)$/.test(w) || isBaseVerb(w)) && (Object.hasOwn(table, w) || !IRREGULAR_PARTICIPLE.has(w))) {
      const own = Object.hasOwn(table, w);
      const name = /^\p{Lu}/u.test(raw[b] ?? '') && !SUBJECTS.has(before) && !DETERMINERS.has(before) && i > 0;
      const noun = DETERMINERS.has(words[b - 1] ?? '') && Boolean(levelsOf(table, before)?.noun);
      if (own && SUBJECTS.has(before) && !THIRD.has(before)) add('Present', i);
      else if (!own && /s$/.test(w) && /^\p{Ll}/u.test(raw[i]!) && (THIRD.has(before) || name || (noun && isOnlyVerb(w)))) add('Present', i);
    }
  });

  const tenses = new Set(found);
  const only = [...tenses][0];
  const tense = tenses.size === 1 && only !== 'other' ? only! : null;

  const question = text.trim().endsWith('?');
  const joins = (i: number) => i > 0 && at.some((v) => v < i) && at.some((v) => v > i);
  const subordinate = words.some((w, i) => {
    if (w === 'because' && words[i + 1] === 'of') return false;
    if (SUBORDINATE.has(w)) return !(i === 0 && question && /^(?:which|whose)$/.test(w));
    // These also have other jobs: "When is it?", "after lunch", "that man".
    if (/^(?:when|where|who|what|why|how)$/.test(w)) return i === 0 ? !question && at.length > 1 : i > 0 && (joins(i) || at.filter((v) => v > i).length > 1);
    const next = words[i + 1] ?? '';
    const opens = SUBJECTS.has(next) || DETERMINERS.has(next) || /^\p{Lu}/u.test(raw[i + 1] ?? '');
    const verbAfter = at.some((v) => v > i);
    if (/^(?:before|after|until|since|as)$/.test(w)) return (joins(i) || (i === 0 && at.length > 1)) && opens;
    // "means that he has", "the one that needs", but not "but that is" or "like that".
    if (w === 'that') return i > 0 && verbAfter && !/^(?:and|but|or|so|is|was|like|about|[,.;?!])$/.test(words[i - 1]!) && (opens || at.includes(i + 1));
    return false;
  });
  const startsClause = (i: number) => SUBJECTS.has(words[i + 1] ?? '') && at.some((v) => v > i) && (words[i - 1] === ',' || words[i] === 'but');
  const coordinate = words.some((w, i) => /^(?:and|but|or|so)$/.test(w) && (joins(i) || startsClause(i))) || words.some((w, i) => w === ';' && joins(i));
  const several = words.slice(0, -1).some((w, i) => /^[.?!]$/.test(w) && /\p{L}/u.test(words[i + 1] ?? ''));
  const structure = several ? null : subordinate ? 'Complex' : coordinate ? 'Compound' : at.length === 1 ? 'Simple' : null;
  return { tense, structure };
}
