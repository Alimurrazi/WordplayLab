import type { Level } from './words';

export interface Idiom {
  keys: string[];
  phrase: string;
  /** The part that stays the same in real sentences. */
  core: string;
  meaning: string;
  example: string;
  level: Level;
}

/** Meanings written for learners. Also the fallback when Tatoeba is unavailable. */
const IDIOMS: Idiom[] = [
  { keys: ['cat', 'dog'], phrase: 'It’s raining cats and dogs', core: 'raining cats and dogs', meaning: 'It is raining very heavily.', example: 'We cancelled the picnic because it was raining cats and dogs.', level: 'B1' },
  { keys: ['ice', 'break'], phrase: 'break the ice', core: 'break the ice', meaning: 'To make people feel more relaxed when they first meet.', example: 'A quick question helped break the ice at the workshop.', level: 'B2' },
  { keys: ['cake', 'piece'], phrase: 'a piece of cake', core: 'piece of cake', meaning: 'Something that is very easy to do.', example: 'The first exercise looked difficult, but it was a piece of cake.', level: 'A2' },
  { keys: ['moon', 'blue'], phrase: 'once in a blue moon', core: 'once in a blue moon', meaning: 'Very rarely; not very often.', example: 'We eat at that restaurant once in a blue moon.', level: 'B2' },
  { keys: ['weather', 'under'], phrase: 'under the weather', core: 'under the weather', meaning: 'Feeling slightly ill or unwell.', example: 'I am feeling a little under the weather today.', level: 'B2' },
  { keys: ['book', 'hit'], phrase: 'hit the books', core: 'hit the books', meaning: 'To study seriously and with focus.', example: 'I have an exam next week, so it is time to hit the books.', level: 'B1' },
  { keys: ['bean', 'spill'], phrase: 'spill the beans', core: 'spill the beans', meaning: 'To reveal a secret, often by accident.', example: 'Please do not spill the beans about the surprise party.', level: 'B2' },
  { keys: ['page', 'same'], phrase: 'be on the same page', core: 'on the same page', meaning: 'To have the same understanding or agree about something.', example: 'Before we begin, let us make sure we are on the same page.', level: 'B2' },
  { keys: ['blessing', 'disguise'], phrase: 'a blessing in disguise', core: 'blessing in disguise', meaning: 'Something that seems bad at first but leads to a good result.', example: 'Missing that train was a blessing in disguise; I met an old friend at the station.', level: 'C1' },
];

/** Matches whole words, so "education" does not count as "cat". */
export function findIdiom(text: string): Idiom | undefined {
  const tokens = new Set(text.toLowerCase().split(/[^\p{L}]+/u).map((t) => t.replace(/s$/, '')));
  return IDIOMS.find((i) => i.keys.every((k) => tokens.has(k)));
}

/** An idiom made from separate words in the set, e.g. "cat" and "dog". */
export function findHiddenIdiom(words: string[]): Idiom | undefined {
  const idiom = findIdiom(words.join(' '));
  return idiom && !words.some((w) => findIdiom(w) === idiom) ? idiom : undefined;
}
