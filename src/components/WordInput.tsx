import { useRef, useState } from 'react';
import { LANGUAGES, type Language } from '../lib/languages';
import { addWords, CONTEXTS, LEVELS, type Context, type Level, type WordSet } from '../lib/words';

interface Props {
  draft: WordSet;
  onChange: (draft: WordSet) => void;
  onFind: (set: WordSet) => void;
  onLanguage: (language: Language) => void;
}

export function WordInput({ draft, onChange, onFind, onLanguage }: Props) {
  const [text, setText] = useState('');
  const [missing, setMissing] = useState(false);
  const input = useRef<HTMLInputElement>(null);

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

  return (
    <form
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
              e.preventDefault();
              add(text);
            } else if (e.key === 'Backspace' && !text && draft.words.length) {
              onChange({ ...draft, words: draft.words.slice(0, -1) });
            }
          }}
        />
      </div>
      <p className="small notice" id="entry-help" role={missing ? 'alert' : undefined}>
        {missing ? 'Add at least one word or phrase first.' : 'Press Enter or type a comma after each one.'}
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
        <label>
          Context
          <select value={draft.context} onChange={(e) => onChange({ ...draft, context: e.target.value as Context })}>
            {Object.keys(CONTEXTS).map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <button type="submit" className="btn main">
          Find examples
        </button>
      </div>
    </form>
  );
}
