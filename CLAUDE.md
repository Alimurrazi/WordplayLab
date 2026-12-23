# Wordplay Lab

React 19 + TypeScript + Vite, no backend. A vocabulary and writing practice app
for learners of English, Spanish, French and German. The UI is always in English.
See `README.md` for features and data sources.

## Commands

- `npm run dev`: start the app
- `npm test`: all tests. One file: `npx vitest run src/lib/grammar.test.ts`
- `npx tsc --noEmit`: type check
- `npm run build`: type check and build

Run the type check and tests before calling a change done. **A push to `master`
publishes the live site** (https://alimurrazi.github.io/WordplayLab/) if tests pass.
Keep `base: './'` in `vite.config.ts`: the site is served from a sub-folder.

## Layout

- `src/api/`: one file per outside service. Each turns the reply into our own types,
  so components never see a raw API response.
- `src/lib/`: logic without UI, plus the hooks `useSpeech` and `useLookup`.
- `src/components/`: UI. `App.tsx` holds the state, one "desk" per language.
- `src/data/`: **generated**. Change `scripts/build-*.mjs` and rerun, never by hand.
- `src/test/fixtures/`: real saved API replies.

How a lookup flows: `WordPanel` loads the dictionary entry and word lists, then
`WordCard` and `ExampleList` use them. Outside English, `ExampleList` waits for the
dictionary, because its list of word forms decides which sentences match.

## Rules that matter

- **Never mark correct writing as wrong.** This is why the app was rebuilt. A rule
  in `localGrammar.ts` must be wrong everywhere it matches; add a test with correct
  sentences that look similar.
- **Do not guess.** `sentenceType`, `registerOf` and `usageHint` return null when they
  are not sure. There is no AI in the app: never claim it understands meaning.
- **Call LanguageTool only when the learner clicks** "Check grammar", or once for a
  searched word that has no dictionary entry. Its terms forbid automated
  requests. Never check while typing.
- **One service failing must not break the page.** Use `useLookup` and `Failed`.
- **Show API text as text.** No `dangerouslySetInnerHTML`.
- **Keep the credits** in `Credits.tsx`, `WordCard.tsx` and `ExampleList.tsx`. The
  licences require them.
- **Tests never call live services.** Save a real reply as a fixture.
- Say so when something is an estimate or missing. Do not guess a CEFR level for
  languages other than English.

## Things that look odd but are deliberate

- **Tatoeba** answers about one request every 3 seconds per visitor. Keep it to one
  search per word, two for rare ones. Sorting is `random` because the default
  returns the shortest sentences first.
- **Tatoeba also returns relatives** ("decisive" for "decision"), so results are
  filtered with `highlight()`.
- **dictionaryapi.dev audio links answer 403**, so `commons.ts` fetches the same
  recording from Wikimedia Commons.
- **LanguageTool checks US English** and flags "colour"; `languagetool.ts` drops
  those. It also drops French spacing before "?" and "!".
- **Outside English, grammar fixes with several options are not applied for the
  learner.** The first one is often wrong ("Er gehen" gives "Er gehe").
- **German lookups try both spellings:** "haus" is a rare verb form, "Haus" the noun.
- **`json.namedExports: false`** in `vite.config.ts` halves the size of the word lists.

## Saved words and review

`src/lib/saved.ts` holds the rules, `Review.tsx` the screen. A saved word keeps its own
meaning and example, so review works offline. A missed word stays due and is asked again
in the same review. Anything that replaces or removes the learner's work needs an undo.

## Stored in the browser

`wordplay-saved`, `wordplay-history`, `wordplay-language`, `wordplay-speech`, `wordplay-cache:*`.
Existing users have data there: history entries without a language are English. If
the shape of a cached value changes, change its cache key too.

## Adding a language

1. `src/lib/languages.ts`: name, Tatoeba code, LanguageTool code, example.
2. `scripts/build-frequency.mjs`: add the code and run it, then add the list to
   `LISTS` in `src/lib/wordData.ts`.
3. `src/api/tatoeba.ts`: a crude-word filter.
4. `src/lib/speech.ts`: preferred region in `sortVoices`.
5. Test LanguageTool with both correct and wrong sentences first. Some languages
   have no checker (Finnish, Hindi, Bengali) or only spelling (Norwegian).

## Style

- Styles are in `src/styles.css`, using the variables at the top. Light and dark both
  need checking.
- Text is at least 14px with contrast of 4.5 or more; touch targets are 44px.
- Lime highlighting is only for the learner's word. Amber is only for saved words and
  review progress.
- UI text is short, plain English. Put `lang` on any text in the learned language.
