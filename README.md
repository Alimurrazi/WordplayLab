# Wordplay Lab

**Try it: https://alimurrazi.github.io/WordplayLab/**

Learn words by seeing how they are really used, then write your own sentence and
check it. For people learning **English, Spanish, French or German**. The
interface is in English.

- **Look up a word or phrase:** meaning, pronunciation, similar words, and how
  hard or how common it is.
- **Fix the spelling:** a misspelled word gets a "Did you mean…?" suggestion.
- **Use several words at once:** "All together" finds sentences that combine your
  words, and asks you to write one.
- **Read real sentences** with your word highlighted, sorted to suit your level. In English you can choose the tense and
  simple, compound or complex sentences.
- **Listen** to words, sentences and your own writing, at normal or slow speed.
- **Write and check** your own sentence. Mistakes are marked, with the reason.
- **Save words and review them** with fill-in-the-blank questions. Words you
  remember come back after 1, 3, 7, 14, 30 and then 60 days.
- **Pick up where you left off:** recent sets are kept in your browser, for each
  language.

There is no account, no server and no API key.

## Run it

You need Node.js 22.12 or newer (22, 24 or 26).

```sh
npm install
npm run dev
```

Open the address it prints.

| Command | What it does |
|---|---|
| `npm run dev` | Start the app for development |
| `npm test` | Run all tests (no internet needed) |
| `npm run build` | Check types and build into `dist/` |
| `npm run preview` | Serve the built app |
| `npm run build:cefr` | Rebuild the English level list from `data/` |
| `npm run build:frequency` | Download and rebuild the other word lists |

`dist/` is a plain static site, so any static web host can serve it. Every push to
`master` is tested and then published to GitHub Pages by
`.github/workflows/deploy.yml`.

## Where the data comes from

| | English | Spanish, French, German |
|---|---|---|
| Meanings | [Free Dictionary API](https://dictionaryapi.dev) | [FreeDictionaryAPI.com](https://freedictionaryapi.com), in English |
| Sentences | [Tatoeba](https://tatoeba.org) | Tatoeba |
| Grammar | [LanguageTool](https://languagetool.org) and a few built-in rules | LanguageTool |
| Difficulty | CEFR level, A1 to C2 | How common the word is |
| Common pairings | [Datamuse](https://www.datamuse.com/api/) | Not available |
| Voice | [Wikimedia Commons](https://commons.wikimedia.org) recordings for some words, otherwise the device voice | Device voice |

## Privacy

- Words you look up are sent to the services above.
- A word with no meaning found is also sent to LanguageTool, to suggest a spelling.
- Your own sentence goes to LanguageTool only when you press **Check grammar**.
- Voices marked **Online** send the text to the browser's maker. On-device voices
  do not, and are used first when there is one.
- Saved words, recent sets, settings and lookups (kept for a week) are stored in your browser. Clearing its site data deletes them.

## Known limits

- Grammar checks miss some mistakes, such as "Yesterday I go to school", and cannot
  tell whether a sentence makes sense.
- Tense, sentence type and Formal/Informal labels are worked out from the wording.
  They are English only and sometimes wrong or missing.
- Example sentences are written by volunteers. Crude words are filtered out, but
  not perfectly, so check it before using it with children.
- Meanings come from Wiktionary, which is not written for learners.
- The services are free and can be slow or limited. LanguageTool allows 20 checks
  a minute.

## Credits

- **Sentences:** Tatoeba contributors, CC BY 2.0 FR or CC0. Each one links to its
  source.
- **Meanings:** Wiktionary, CC BY-SA.
- **Recordings:** Wikimedia Commons. The speaker and licence are shown beside each.
- **English levels:** The CEFR-J Wordlist Version 1.5, compiled by Yukio Tono,
  Tokyo University of Foreign Studies; and Octanove Vocabulary Profile C1/C2,
  CC BY-SA 4.0.
- **Word frequency:** [FrequencyWords](https://github.com/hermitdave/FrequencyWords)
  by Hermit Dave, from OpenSubtitles, CC BY-SA 4.0, shortened.
- **Fonts:** Literata and Figtree, SIL Open Font License.
