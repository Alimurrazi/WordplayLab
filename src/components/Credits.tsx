import type { Language } from '../lib/languages';

export function Credits({ language }: { language: Language }) {
  const tatoeba = <a href="https://tatoeba.org">Tatoeba</a>;
  const grammar = <a href="https://languagetool.org">LanguageTool</a>;
  if (language !== 'en') {
    return (
      <footer className="small credits">
        <p>
          Words you look up are sent to {tatoeba} (sentences) and{' '}
          <a href="https://freedictionaryapi.com">FreeDictionaryAPI.com</a> (meanings from Wiktionary). Words with no meaning found also go to {grammar} for spelling. It checks your grammar
          too.
        </p>
        <p>
          How common a word is: <a href="https://github.com/hermitdave/FrequencyWords">FrequencyWords</a> by Hermit Dave,
          from OpenSubtitles, CC BY-SA 4.0. Shortened for this app.
        </p>
      </footer>
    );
  }
  return (
    <footer className="small credits">
      <p>
        Words you look up are sent to {tatoeba} (sentences), <a href="https://dictionaryapi.dev">Free Dictionary API</a>{' '}
        (meanings from Wiktionary), <a href="https://www.datamuse.com/api/">Datamuse</a> (related words) and{' '}
        <a href="https://commons.wikimedia.org">Wikimedia Commons</a> (recordings). Words with no meaning found also go to {grammar} for spelling. It checks your grammar too.
      </p>
      <p>
        Word levels: The CEFR-J Wordlist Version 1.5, compiled by Yukio Tono, Tokyo University of Foreign Studies, and
        the <a href="https://github.com/openlanguageprofiles/olp-en-cefrj">Octanove Vocabulary Profile C1/C2</a>, CC
        BY-SA 4.0.
      </p>
    </footer>
  );
}
