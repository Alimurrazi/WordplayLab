import { useEffect, useRef, useState } from 'react';
import { LANGUAGES, type Language } from '../lib/languages';
import { addWords, LEVELS, type Level, type WordSet } from '../lib/words';

interface Props {
  draft: WordSet;
  /** The set whose results are on screen. */
  searched: WordSet | null;
  /** Phones only: show one line instead of the form. */
  folded: boolean;
  onUnfold: () => void;
  onChange: (draft: WordSet) => void;
  onFind: (set: WordSet) => void;
  onLanguage: (language: Language) => void;
}

export function WordInput({ draft, searched, folded, onUnfold, onChange, onFind, onLanguage }: Props) {
  const [text, setText] = useState('');
  const [missing, setMissing] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const edit = useRef<HTMLButtonElement>(null);

  const sameWords = searched?.words.join('|') === draft.words.join('|');
  const pending = !searched || !sameWords || searched.level !== draft.level || text.trim() !== '';

  // Folding hides the field the learner was typing in, so move focus to what replaced it.
  // The button is only displayed on phones; elsewhere focus() does nothing.
  useEffect(() => {
    if (folded) edit.current?.focus();
  }, [folded]);

  const add = (raw: string) => {
    setText('');
    setMissing(false);
    const next = { ...draft, words: addWords(draft.words, raw) };
    onChange(next);
    return next;
  };
  const remove = (word: string) => {
    onChange({ ...draft, words: draft.words.filter((w) => w !== word) });
    input.current?.focus();
  };

  const summary = [draft.words.join(', '), LANGUAGES[draft.language].name, draft.level].join(' · ');
  const help = missing
    ? 'Add at least one word or phrase first.'
    : pending && draft.words.length && !text
      ? 'Press Enter again to find examples, or add more words.'
      : 'Press Enter or type a comma after each one.';

  return (
    <>
    <div className={`summary${folded ? ' folded' : ''}`}>
      <span>{summary}</span>
      <button
        ref={edit}
        type="button"
        className="btn"
        aria-label={`Edit search: ${summary}`}
        onClick={() => {
          onUnfold();
          // Wait until the form is displayed again.
          requestAnimationFrame(() => input.current?.focus());
        }}
      >
        Edit
      </button>
    </div>
    <form
      className={folded ? 'folded' : undefined}
      onSubmit={(e) => {
        e.preventDefault();
        const next = add(text);
        if (next.words.length) return onFind(next);
        setMissing(true);
        input.current?.focus();
      }}
    >
      <div className="entry">
        {draft.words.map((word) => (
          <span className="chip" key={word}>
            <span>{word}</span>
            <button type="button" aria-label={`Remove ${word}`} onClick={() => remove(word)}>
              ×
            </button>
          </span>
        ))}
        <input
          ref={input}
          value={text}
          autoComplete="off"
          lang={draft.language}
          aria-label="Add a word or phrase"
          aria-describedby="entry-help"
          placeholder={`Add ${draft.language === 'en' ? 'a' : `a ${LANGUAGES[draft.language].name}`} word or phrase`}
          onChange={(e) => (e.target.value.includes(',') ? add(e.target.value) : setText(e.target.value))}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === 'Enter') {
              // With text, Enter adds a word. On an empty field it submits the form, which searches.
              if (!text.trim() && !e.repeat) return;
              e.preventDefault();
              if (text.trim()) add(text);
            } else if (e.key === 'Backspace' && !text && draft.words.length) {
              onChange({ ...draft, words: draft.words.slice(0, -1) });
            }
          }}
        />
      </div>
      <p className="small notice" id="entry-help" role={missing ? 'alert' : undefined}>
        {help}
      </p>
      <div className="setup">
        <label className="language">
          Language
          <select value={draft.language} onChange={(e) => onLanguage(e.target.value as Language)}>
            {Object.entries(LANGUAGES).map(([code, { name }]) => (
              <option key={code} value={code}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Level
          <select value={draft.level} onChange={(e) => onChange({ ...draft, level: e.target.value as Level })}>
            {LEVELS.map((l) => (
              <option key={l}>{l}</option>
            ))}
          </select>
        </label>
        <button type="submit" className={`btn find${pending ? ' main' : ''}`}>
          Find examples
        </button>
      </div>
    </form>
    </>
  );
}
