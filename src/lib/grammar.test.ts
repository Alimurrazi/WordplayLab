// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import british from '../test/fixtures/british.json';
import correct from '../test/fixtures/correct.json';
import lower from '../test/fixtures/lower.json';
import mistakes from '../test/fixtures/mistakes.json';
import { checkGrammar } from './grammar';

const reply = (body: unknown, status = 200) =>
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(body), { status })));
const offline = () => vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch'); }));
afterEach(() => vi.unstubAllGlobals());

describe('correct English is left alone', () => {
  it.each([
    ['Does he like coffee? I waited for an hour. She studies at a university. I saw it make a noise.', correct],
    ['My favourite colour is grey. We organised a trip to the theatre.', british],
  ])('%s', async (text, body) => {
    reply(body);
    const result = await checkGrammar(text, 'en');
    expect(result.issues).toEqual([]);
    expect(result.corrected).toBe(text);
  });

  it.each([
    'I have 20 years of experience.',
    'You could of course stay.',
    'We discuss about 20 topics a week.',
    'Thank you for your welcome.',
    'Your welcome was very warm.',
    'There is many a story about this town.',
    'He said, “Come in.”',
    'iPhone sales are up.',
  ])('built-in rules accept: %s', async (text) => {
    offline();
    expect((await checkGrammar(text, 'en')).issues).toEqual([]);
  });
});

describe('mistakes are found', () => {
  it('fixes every planned example', async () => {
    reply(mistakes);
    const result = await checkGrammar(
      'He is more taller than me. I am agree. We discuss about it. I have 20 years. I could of gone.',
      'en',
    );
    expect(result.issues).toHaveLength(5);
    expect(result.corrected).toBe(
      'He is taller than me. I agree. We discuss it. I am 20 years old. I could have gone.',
    );
  });

  it('capitalises a corrected first word and adds one full stop', async () => {
    reply(lower);
    expect((await checkGrammar('yestarday i go to school', 'en')).corrected).toBe('Yesterday I go to school.');
  });

  it('keeps the capital in "Your welcome"', async () => {
    offline();
    expect((await checkGrammar('Your welcome!', 'en')).corrected).toBe('You’re welcome!');
  });
});

describe('when LanguageTool is not available', () => {
  it('still runs the built-in checks and says so', async () => {
    offline();
    const result = await checkGrammar('i am agree', 'en');
    expect(result.corrected).toBe('I agree.');
    expect(result.onlineProblem).toBe('unreachable');
  });
  it('recognises the rate limit', async () => {
    reply({}, 429);
    expect((await checkGrammar('Hello.', 'en')).onlineProblem).toBe('busy');
  });
});
