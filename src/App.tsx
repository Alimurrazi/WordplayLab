import { useRef, useState } from 'react';
import { Credits } from './components/Credits';
import { Practice } from './components/Practice';
import { Sidebar } from './components/Sidebar';
import { WordInput } from './components/WordInput';
import { WordPanel } from './components/WordPanel';
import { WordTabs } from './components/WordTabs';
import { readHistory, remember, writeHistory, type SavedSet } from './lib/history';
import { findHiddenIdiom } from './lib/idioms';
import { LANGUAGES, readLanguage, saveLanguage, type Language } from './lib/languages';
import { useSpeech } from './lib/speech';
import type { WordSet } from './lib/words';

/** Everything on screen for one language, kept while the learner visits another. */
interface Desk {
  draft: WordSet;
  open: SavedSet | null;
  word: string;
  mine: string;
}

const emptyDesk = (language: Language): Desk => ({
  draft: { language, words: [], level: 'B1', context: 'Everyday conversation' },
  open: null,
  word: '',
  mine: '',
});

export function App() {
  const [language, setLanguage] = useState(readLanguage);
  const [desks, setDesks] = useState<Partial<Record<Language, Desk>>>({});
  const [history, setHistory] = useState(readHistory);
  const box = useRef<HTMLTextAreaElement>(null);
  const speech = useSpeech(language);

  const { draft, open, word, mine } = desks[language] ?? emptyDesk(language);
  const change = (patch: Partial<Desk>) =>
    setDesks((all) => ({ ...all, [language]: { ...(all[language] ?? emptyDesk(language)), ...patch } }));

  const show = (set: SavedSet, selected = set.words[0]!) => {
    speech.stop();
    change({
      open: set,
      word: selected,
      draft: { language: set.language, words: set.words, level: set.level, context: set.context },
    });
  };
  const keep = (next: SavedSet[]) => {
    setHistory(next);
    writeHistory(next);
  };
  const find = (set: WordSet, selected?: string) => {
    const next = remember(history, set);
    keep(next);
    show(next[0]!, selected);
  };

  const hidden = open && language === 'en' && findHiddenIdiom(open.words);
  const { example } = LANGUAGES[language];

  return (
    <div className="app">
      <Sidebar
        language={language}
        history={history.filter((h) => h.language === language)}
        openId={open?.id ?? null}
        onOpen={show}
        onClear={() => keep(history.filter((h) => h.language !== language))}
        speech={speech}
      />
      <main>
        <WordInput
          draft={draft}
          onChange={(next) => change({ draft: next })}
          onFind={find}
          onLanguage={(next) => {
            speech.stop();
            saveLanguage(next);
            setLanguage(next);
          }}
        />
        {open ? (
          <>
            <WordTabs
              words={open.words}
              selected={word}
              onSelect={(w) => {
                speech.stop();
                change({ word: w });
              }}
            />
            {hidden && (
              <p className="hint">
                Together, your words make an expression.{' '}
                <button
                  type="button"
                  className="link"
                  onClick={() => find({ ...open, words: [...open.words, hidden.phrase] }, hidden.phrase)}
                >
                  Add “{hidden.phrase}”
                </button>
              </p>
            )}
            <WordPanel
              key={`${open.id}:${word}`}
              language={language}
              word={word}
              level={open.level}
              speech={speech}
              onUse={(sentence) => {
                change({ mine: sentence });
                box.current?.focus();
              }}
            />
            <Practice
              key={language}
              language={language}
              word={word}
              context={open.context}
              text={mine}
              onText={(text) => change({ mine: text })}
              speech={speech}
              box={box}
            />
            <Credits language={language} />
          </>
        ) : (
          <section className="blank">
            <h1>See how a word is really used.</h1>
            <p>
              Add a {language !== 'en' && `${LANGUAGES[language].name} `}word or phrase above. You’ll get its meaning
              {language === 'en' ? ', its level' : ' in English'} and real sentences to listen to, then a place to write
              your own.
            </p>
            <button type="button" className="btn" onClick={() => find({ ...draft, words: [example] })}>
              <span>
                Try “<span lang={language}>{example}</span>”
              </span>
            </button>
          </section>
        )}
      </main>
    </div>
  );
}
