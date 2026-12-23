import { lookUp } from '../api/dictionary';
import { suggestSpelling } from '../api/spelling';
import { findIdiom } from '../lib/idioms';
import type { Language } from '../lib/languages';
import { useLookup } from '../lib/useLookup';

interface Props {
  language: Language;
  /** Every word in the set except the one on screen, which shows its own suggestion. */
  words: string[];
  onCorrect: (wrong: string, right: string) => void;
}

/** Points out a misspelled word whose tab has not been opened yet. */
export function SpellingNotice({ language, words, onCorrect }: Props) {
  const lookup = useLookup(words.length ? `notice:${language}:${words.join('|')}` : null, () =>
    Promise.all(
      words.map(async (word) => {
        if (language === 'en' && findIdiom(word)) return null;
        // A failed lookup says nothing about spelling, so stay silent.
        const entry = await lookUp(word, language).catch(() => undefined);
        if (entry === undefined || entry?.senses.length) return null;
        const [right] = await suggestSpelling(word, language).catch(() => []);
        return right ? { wrong: word, right } : null;
      }),
    ),
  );
  const found = lookup.state === 'ready' ? lookup.data.filter((x) => x !== null) : [];

  return (
    <div role="status">
      {found.map(({ wrong, right }) => (
        <p className="hint" key={wrong}>
          “{wrong}” may be misspelled.{' '}
          <button type="button" className="link" onClick={() => onCorrect(wrong, right)}>
            Change to “<span lang={language}>{right}</span>”
          </button>
        </p>
      ))}
    </div>
  );
}
