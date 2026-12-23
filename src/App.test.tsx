import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { App } from './App';
import commons from './test/fixtures/commons-resilient.json';
import resilient from './test/fixtures/dictionary-resilient.json';
import mistakes from './test/fixtures/mistakes.json';
import esHablar from './test/fixtures/es-hablar.json';
import deMistakes from './test/fixtures/de-mistakes.json';
import hablarSentences from './test/fixtures/tatoeba-hablar.json';
import tatoeba from './test/fixtures/tatoeba-resilient.json';

const voice = (name: string, lang: string, localService: boolean) =>
  ({ name, lang, localService, voiceURI: name, default: false }) as SpeechSynthesisVoice;

class Utterance {
  voice = null; lang = ''; rate = 1;
  onend: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(readonly text: string) {}
}
let spoken: Utterance[];
const installSpeech = (voices: SpeechSynthesisVoice[]) => {
  spoken = [];
  vi.stubGlobal('SpeechSynthesisUtterance', Utterance);
  vi.stubGlobal('speechSynthesis', {
    getVoices: () => voices, speak: (u: Utterance) => spoken.push(u), cancel: vi.fn(),
    addEventListener: vi.fn(), removeEventListener: vi.fn(),
  });
};

/** Answers every service from saved replies. `broken` lists services that fail. */
let broken: string[];
let grammar: (init: RequestInit) => Promise<Response>;
const calls = vi.fn();
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const services = async (input: string, init: RequestInit) => {
  calls(input);
  const host = new URL(input).host;
  if (broken.some((b) => host.includes(b))) throw new TypeError('Failed to fetch');
  if (host.includes('languagetool')) return grammar(init);
  if (host.includes('tatoeba')) return json(input.includes('lang=spa') ? hablarSentences : input.includes('lang=deu') ? { data: [] } : tatoeba);
  if (host.includes('freedictionaryapi')) return json(input.endsWith('/es/hablar') ? esHablar : { word: 'x', entries: [] });
  if (host.includes('dictionaryapi')) return input.endsWith('/resilient') ? json(resilient) : json({}, 404);
  if (host.includes('wikimedia')) return json(commons);
  return json([{ word: 'people' }]);
};
const grammarCalls = () => calls.mock.calls.filter(([url]) => String(url).includes('languagetool')).length;

let audioWorks: boolean;
class FakeAudio {
  static last: FakeAudio;
  playbackRate = 1;
  onended: (() => void) | null = null;
  pause = vi.fn();
  constructor(readonly src: string) { FakeAudio.last = this; }
  play() { return audioWorks ? Promise.resolve() : Promise.reject(new Error('NotSupportedError')); }
}

beforeEach(() => {
  localStorage.clear();
  broken = [];
  audioWorks = true;
  calls.mockClear();
  grammar = async () => json({ matches: [] });
  vi.stubGlobal('fetch', services);
  vi.stubGlobal('Audio', FakeAudio);
  installSpeech([voice('Google UK English', 'en-GB', false), voice('Microsoft David - English (United States)', 'en-US', true), voice('Hedda', 'de-DE', true)]);
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const start = async (words: string) => {
  const user = userEvent.setup();
  render(<App />);
  await user.type(screen.getByLabelText('Add a word or phrase'), words);
  await user.click(screen.getByRole('button', { name: 'Find examples' }));
  return user;
};

it('makes a set, switches words, remembers it and reopens it', async () => {
  const user = await start('resilient, break the ice');
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('resilient');
  await user.click(screen.getByRole('tab', { name: 'break the ice' }));
  expect(screen.getByText(/more relaxed when they first meet/)).toBeTruthy();
  cleanup();
  render(<App />);
  await user.click(screen.getByRole('button', { name: 'resilient, break the ice' }));
  expect(screen.getAllByRole('tab')).toHaveLength(3); // two words and "All together"
});

it('asks for a word when there is none', async () => {
  render(<App />);
  await userEvent.click(screen.getByRole('button', { name: 'Find examples' }));
  expect(screen.getByRole('alert').textContent).toMatch(/at least one word/);
});

it('suggests the expression hidden in separate words', async () => {
  const user = await start('cat, dog');
  await user.click(screen.getByRole('button', { name: /Add “It’s raining/ }));
  expect(screen.getByText('It is raining very heavily.')).toBeTruthy();
});

it('sends text only on click, shows fixes, applies them, and clears on edit', async () => {
  grammar = async () => json(mistakes);
  const user = await start('resilient');
  const box = screen.getByLabelText<HTMLTextAreaElement>('Your sentence');
  await user.type(box, 'He is more taller than me. I am agree. We discuss about it. I have 20 years. I could of gone.');
  expect(grammarCalls()).toBe(0);
  await user.click(screen.getByRole('button', { name: 'Check grammar' }));
  expect(await screen.findByText('5 things to look at')).toBeTruthy();
  await user.click(screen.getByRole('button', { name: 'Use this version' }));
  expect(box.value).toBe('He is taller than me. I agree. We discuss it. I am 20 years old. I could have gone.');
  expect(screen.queryByText('5 things to look at')).toBeNull();
  expect(grammarCalls()).toBe(1);
});

it('ignores a check that finishes after the sentence was edited', async () => {
  let answer!: (r: Response) => void;
  grammar = () => new Promise<Response>((r) => (answer = r));
  const user = await start('ice');
  const box = screen.getByLabelText('Your sentence');
  await user.type(box, 'I am agree.');
  await user.click(screen.getByRole('button', { name: 'Check grammar' }));
  await user.type(box, ' Yes.');
  await act(async () => answer(new Response('{"matches":[]}')));
  expect(screen.queryByText(/thing to look at/)).toBeNull();
  expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Check grammar' }).disabled).toBe(false);
});

it('reads aloud with an on-device voice, stops, and swaps sentences', async () => {
  const user = await start('resilient');
  const panel = within(screen.getByRole('region', { name: 'resilient' }));
  await panel.findAllByRole('button', { name: /^Copy/ });
  const [, first, second] = panel.getAllByRole('button', { name: /^Listen/ });
  await user.click(first!);
  expect(spoken[0]).toMatchObject({ rate: 1, voice: { lang: 'en-US' } });
  await user.click(second!);
  act(() => spoken[0]!.onend?.()); // the replaced one ends late
  expect(panel.getAllByRole('button', { name: /^Stop/ })).toHaveLength(1);
  await user.click(panel.getByRole('button', { name: /^Stop/ }));
  expect(panel.queryByRole('button', { name: /^Stop/ })).toBeNull();
  expect(spoken).toHaveLength(2);
  await user.click(screen.getByRole('button', { name: 'Slow' }));
  await user.click(first!);
  expect(spoken[2]!.rate).toBe(0.7);
  await waitFor(() => expect(localStorage.getItem('wordplay-speech')).toContain('0.7'));
});

it('hides the listen buttons without an English voice', async () => {
  installSpeech([voice('Hedda', 'de-DE', true)]);
  await start('resilient');
  expect(screen.queryByRole('button', { name: /^Listen/ })).toBeNull();
});

it('shows meaning, level, related words and credited sentences', async () => {
  await start('resilient');
  expect(await screen.findByText(/Returning quickly to normal/)).toBeTruthy();
  expect(await screen.findByRole('button', { name: 'flexible' })).toBeTruthy();
  expect(await screen.findByText('resilient people')).toBeTruthy();
  expect(screen.getByText('C1', { selector: 'b' })).toBeTruthy();
  expect((await screen.findAllByRole('link', { name: /CC/ }))[0]!.getAttribute('href')).toMatch(/tatoeba\.org\/en\/sentences\/show\/\d+/);
  const before = screen.getAllByRole('button', { name: /^Copy/ }).length;
  await userEvent.click(screen.getByRole('button', { name: 'Show more sentences' }));
  expect(screen.getAllByRole('button', { name: /^Copy/ }).length).toBeGreaterThan(before);
});

it('plays the recording of a word, and uses the device voice if that fails', async () => {
  const user = await start('resilient');
  await screen.findByRole('link', { name: 'Sylvanmoon' });
  await user.click(screen.getByRole('button', { name: 'Listen: resilient' }));
  expect(FakeAudio.last.src).toContain('upload.wikimedia.org');
  expect(spoken).toHaveLength(0);
  await user.click(screen.getByRole('button', { name: 'Stop: resilient' }));
  expect(FakeAudio.last.pause).toHaveBeenCalled();
  audioWorks = false;
  await user.click(screen.getByRole('button', { name: 'Listen: resilient' }));
  await waitFor(() => expect(spoken.map((u) => u.text)).toEqual(['resilient']));
});

it('still helps when a word is unknown', async () => {
  await start('zzqxv');
  expect(await screen.findByText(/No meaning found/)).toBeTruthy();
  expect(await screen.findByText(/No sentences found for “zzqxv”/)).toBeTruthy();
  expect(screen.getByText('Level not listed')).toBeTruthy();
});

it.each([
  ['tatoeba', /Examples couldn’t load/, /Returning quickly to normal/],
  ['dictionaryapi', /The meaning couldn’t load/, /Sorted to suit B1/],
  ['datamuse', /Returning quickly to normal/, /Sorted to suit B1/],
  ['wikimedia', /Returning quickly to normal/, /Sorted to suit B1/],
])('stays usable when %s is down', async (service, first, second) => {
  broken = [service];
  await start('resilient');
  expect(await screen.findByText(first)).toBeTruthy();
  expect(await screen.findByText(second)).toBeTruthy();
  expect(screen.getByLabelText('Your sentence')).toBeTruthy();
});

it('recovers with Try again', async () => {
  broken = ['tatoeba'];
  const user = await start('resilient');
  await screen.findByText(/Examples couldn’t load/);
  broken = [];
  await user.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByText(/Sorted to suit B1/)).toBeTruthy();
});

it('switches to Spanish: meanings in English, conjugated forms found, Spanish voice, separate sets', async () => {
  installSpeech([voice('David', 'en-US', true), voice('Google español', 'es-ES', false)]);
  const user = await start('resilient');
  await user.selectOptions(screen.getByLabelText('Language'), 'Spanish');
  expect(document.activeElement).toBe(screen.getByLabelText('Language'));
  expect(screen.queryByRole('tab')).toBeNull();
  expect(screen.getByText('Sets you make will appear here.')).toBeTruthy();
  await user.type(screen.getByLabelText('Add a word or phrase'), 'hablar');
  await user.click(screen.getByRole('button', { name: 'Find examples' }));
  expect(await screen.findByText(/to talk; to speak/)).toBeTruthy();
  expect(await screen.findByText('Very common')).toBeTruthy();
  await screen.findAllByRole('button', { name: /^Copy/ });
  const marks = [...document.querySelectorAll('.ex mark')].map((m) => m.textContent!.toLowerCase());
  expect(marks.length).toBeGreaterThan(3);
  await user.click(screen.getAllByRole('button', { name: /^Listen/ })[1]!);
  expect(spoken[0]).toMatchObject({ lang: 'es-ES' });
  await user.selectOptions(screen.getByLabelText('Language'), 'English');
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('resilient');
  cleanup();
  render(<App />);
  await user.click(within(screen.getByRole('complementary')).getByRole('button', { name: 'resilient' }));
  await user.selectOptions(screen.getByLabelText('Language'), 'Spanish');
  expect(within(screen.getByRole('complementary')).getByRole('button', { name: 'hablar' })).toBeTruthy();
});

it('lets the learner choose between German fixes instead of guessing', async () => {
  localStorage.setItem('wordplay-language', 'de');
  grammar = async (init) => {
    expect((init.body as URLSearchParams).get('language')).toBe('de-DE');
    return json(deMistakes);
  };
  const user = await start('Haus');
  await user.type(screen.getByLabelText('Your sentence'), 'Ich habe ein großer Haus. Er gehen nach Hause. Das ist ein Feler.');
  await user.click(screen.getByRole('button', { name: 'Check grammar' }));
  expect(await screen.findByText('3 things to look at')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Use this version' })).toBeNull();
  for (const list of document.querySelectorAll('.options')) await user.click(list.querySelector('button')!);
  await user.click(screen.getByRole('button', { name: 'Use this version' }));
  expect(screen.getByLabelText<HTMLTextAreaElement>('Your sentence').value).toContain('Das ist ein Fehler.');
});

it('brings back a draft that an example replaced, until the learner types again', async () => {
  const user = await start('resilient');
  const box = screen.getByLabelText<HTMLTextAreaElement>('Your sentence');
  const [practise] = await screen.findAllByRole('button', { name: /^Practise with this/ });
  await user.click(practise!);
  expect(screen.queryByText('Your draft was replaced.')).toBeNull(); // nothing was lost
  await user.clear(box);
  await user.type(box, 'My own words.');
  await user.click(practise!);
  expect(box.value).not.toBe('My own words.');
  await user.click(screen.getByRole('button', { name: 'Undo' }));
  expect(box.value).toBe('My own words.');
  await user.click(practise!);
  await user.type(box, '!');
  expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
});

it('adds a word with Enter and searches with Enter on an empty field', async () => {
  const user = userEvent.setup();
  render(<App />);
  const field = screen.getByLabelText('Add a word or phrase');
  const find = screen.getByRole('button', { name: 'Find examples' });
  await user.type(field, 'resilient{Enter}');
  expect(screen.queryByLabelText('Your sentence')).toBeNull();
  await user.keyboard('{Enter}');
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('resilient');
  expect(find.classList.contains('main')).toBe(false);
  await user.type(field, 'ice{Enter}');
  expect(find.classList.contains('main')).toBe(true);
});

it('restores cleared sets', async () => {
  const user = await start('resilient');
  await user.click(screen.getByRole('button', { name: 'Clear recent sets' }));
  expect(localStorage.getItem('wordplay-history')).toBe('[]');
  await user.click(screen.getByRole('button', { name: 'Undo' }));
  expect(screen.getByRole('button', { name: 'resilient' })).toBeTruthy();
  expect(localStorage.getItem('wordplay-history')).toContain('resilient');
});

it('explores a similar word in the same set and keeps unsearched words', async () => {
  const user = await start('resilient');
  expect(screen.queryByRole('tab')).toBeNull();
  await user.type(screen.getByLabelText('Add a word or phrase'), 'ice{Enter}');
  await user.click(await screen.findByRole('button', { name: 'flexible' }));
  expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual(['resilient', 'flexible', 'All together']);
  expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1, name: 'flexible' }));
  expect(screen.getByRole('button', { name: 'Remove ice' })).toBeTruthy();
  expect(JSON.parse(localStorage.getItem('wordplay-history')!)).toHaveLength(1);
});

it('changes the writing prompt with Context, remembers it, and jumps to the box', async () => {
  const user = await start('resilient');
  await user.selectOptions(screen.getByLabelText('Context'), 'Storytelling');
  expect(screen.getByText(/that could begin a story/)).toBeTruthy();
  expect(localStorage.getItem('wordplay-history')).toContain('Storytelling');
  await user.click(screen.getByRole('button', { name: 'Write your own' }));
  expect(document.activeElement).toBe(screen.getByLabelText('Your sentence'));
});

it('offers starter words in the chosen language', async () => {
  const user = userEvent.setup();
  render(<App />);
  await user.selectOptions(screen.getByLabelText('Language'), 'Spanish');
  await user.click(screen.getByRole('button', { name: 'hablar' }));
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('hablar');
});

it('chooses a voice in the panel beside the word, and says when it is online', async () => {
  const user = await start('resilient');
  await user.click(screen.getByRole('button', { name: 'Voice' }));
  await user.selectOptions(screen.getByLabelText('Voice', { selector: 'select' }), 'UK English');
  expect(screen.getByText(/sends the sentence/)).toBeTruthy();
  await user.keyboard('{Escape}');
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Online voice' }));
  expect(screen.queryByText(/sends the sentence/)).toBeNull();
});

it('marks the changed words in the corrected sentence', async () => {
  const user = await start('ice');
  await user.type(screen.getByLabelText('Your sentence'), 'I am agree with him.');
  await user.click(screen.getByRole('button', { name: 'Check grammar' }));
  await screen.findByRole('heading', { name: 'Corrected' });
  expect([...document.querySelectorAll('ins')].map((e) => e.textContent)).toEqual(['I agree']);
});

it('saves a word, reviews it, and brings a missed word back in the same review', async () => {
  const user = await start('resilient');
  await user.click(screen.getByRole('button', { name: 'Save resilient' })); // before anything has loaded
  await screen.findAllByRole('button', { name: /^Copy/ });
  await waitFor(() => expect(JSON.parse(localStorage.getItem('wordplay-saved')!)[0]).toMatchObject({ meaning: expect.any(String), example: { answer: 'resilient' } }));
  cleanup();
  render(<App />);
  await user.click(screen.getByRole('button', { name: 'Start review' }));
  expect(document.body.textContent).not.toMatch(/resilient/i); // the answer is nowhere on screen
  await user.type(screen.getByLabelText(/^Your answer/), 'wrong{Enter}');
  expect(screen.getByText(/Not this time/)).toBeTruthy();
  await user.keyboard('{Enter}');
  await user.type(screen.getByLabelText(/^Your answer/), 'Resilient{Enter}');
  expect(screen.getByText('Right.')).toBeTruthy();
  await user.keyboard('{Enter}');
  expect(screen.getByText(/remembered 0 of 1 the first time/)).toBeTruthy();
  await user.click(screen.getByRole('button', { name: 'Back to words' }));
  expect(screen.getByText('Nothing to review today.')).toBeTruthy();
  expect(JSON.parse(localStorage.getItem('wordplay-saved')!)[0]).toMatchObject({ streak: 1 });
});

it('keeps progress when a word is unsaved and saved again', async () => {
  localStorage.setItem('wordplay-saved', JSON.stringify([{ language: 'en', word: 'resilient', saved: 1, streak: 4, due: 9e15 }]));
  const user = await start('resilient');
  const save = screen.getByRole('button', { name: 'Save resilient' });
  expect(save.getAttribute('aria-pressed')).toBe('true');
  await user.click(save);
  expect(localStorage.getItem('wordplay-saved')).toBe('[]');
  await user.click(save);
  expect(JSON.parse(localStorage.getItem('wordplay-saved')!)[0].streak).toBe(4);
});

it('confirms a copy and then goes back to normal', async () => {
  const user = await start('resilient');
  const [copy] = await screen.findAllByRole('button', { name: /^Copy:/ });
  await user.click(copy!);
  expect(copy!.getAttribute('aria-label')).toMatch(/^Copied:/);
  expect(await navigator.clipboard.readText()).toMatch(/resilient/i);
  await waitFor(() => expect(copy!.getAttribute('aria-label')).toMatch(/^Copy:/), { timeout: 3500 });
});

it('names the kind of word once, not after every meaning', async () => {
  await start('resilient');
  await screen.findByText(/Returning quickly to normal/);
  expect(screen.getAllByText(/adjective/)).toHaveLength(1);
});

it('suggests the right spelling and swaps the word in the set', async () => {
  grammar = async () => json({ matches: [{ message: '', offset: 0, length: 9, replacements: [{ value: 'resilient' }], rule: { id: 'X', category: { id: 'TYPOS' } } }] });
  const user = await start('ice, resiliant');
  await user.click(screen.getByRole('tab', { name: 'resiliant' }));
  await user.click(await screen.findByRole('button', { name: 'resilient' }));
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('resilient');
  expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual(['ice', 'resilient', 'All together']);
  expect(screen.queryByRole('button', { name: 'Remove resiliant' })).toBeNull();
  expect(localStorage.getItem('wordplay-history')).not.toContain('resiliant');
});

it('checks that every word is used when practising them together', async () => {
  const user = await start('resilient, ice');
  await user.click(screen.getByRole('tab', { name: 'All together' }));
  expect(screen.getByText(/with “resilient” and “ice”/)).toBeTruthy();
  expect(await screen.findByText(/No real sentence in our source/)).toBeTruthy();
  const box = screen.getByLabelText('Your sentence');
  await user.type(box, 'The ice is thin');
  expect(screen.getByText('Still to use: resilient')).toBeTruthy();
  await user.type(box, ' but resilient.');
  expect(screen.getByText('You have used every word.')).toBeTruthy();
});

it('filters sentences by type and says how many match', async () => {
  const user = await start('resilient');
  await user.selectOptions(await screen.findByLabelText('Tense'), 'Present');
  expect(screen.getByText(/\d+ of \d+ sentences match/)).toBeTruthy();
  await user.selectOptions(screen.getByLabelText('Tense'), 'Future');
  expect(screen.getByText(/None of these|of \d+ sentences match/)).toBeTruthy();
});

it('does not claim that a sentence makes sense', async () => {
  const user = await start('contemporary');
  await user.type(screen.getByLabelText('Your sentence'), 'She is studying contemporary.');
  await user.click(screen.getByRole('button', { name: 'Check grammar' }));
  expect(await screen.findByText('No grammar mistakes found')).toBeTruthy();
  expect(screen.getByText('Check the meaning')).toBeTruthy();
  expect(screen.getByText(/can’t tell whether your sentence makes sense/)).toBeTruthy();
});

it('points out a misspelled word before its tab is opened', async () => {
  grammar = async () => json({ matches: [{ message: '', offset: 0, length: 5, replacements: [{ value: 'journey' }], rule: { id: 'X', category: { id: 'TYPOS' } } }] });
  const user = await start('resilient, journy');
  await user.click(await screen.findByRole('button', { name: 'Change to “journey”' }));
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('journey');
  expect(screen.queryByText(/may be misspelled/)).toBeNull();
});
