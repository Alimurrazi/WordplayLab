import { useEffect, useRef, useState } from 'react';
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
import { addWords, type WordSet } from './lib/words';

/** Everything on screen for one language, kept while the learner visits another. */
interface Desk {
  draft: WordSet;
  open: SavedSet | null;
  word: string;
  mine: string;
  /** What the app last replaced in the writing box, until the learner types again. */
  replaced: { text: string; message: string } | null;
  /** The search form is folded to one line on phones. */
  folded: boolean;
}

const emptyDesk = (language: Language): Desk => ({
  draft: { language, words: [], level: 'B1', context: 'Everyday conversation' },
  open: null,
  word: '',
  mine: '',
  replaced: null,
  folded: false,
});

export function App() {
  const [language, setLanguage] = useState(readLanguage);
  const [desks, setDesks] = useState<Partial<Record<Language, Desk>>>({});
  const [history, setHistory] = useState(readHistory);
  const box = useRef<HTMLTextAreaElement>(null);
  const [cleared, setCleared] = useState<{ language: Language; sets: SavedSet[] } | null>(null);
  const focusWord = useRef(false);
  const speech = useSpeech(language);

  const { draft, open, word, mine, replaced, folded } = desks[language] ?? emptyDesk(language);
  const change = (patch: Partial<Desk>) =>
    setDesks((all) => ({ ...all, [language]: { ...(all[language] ?? emptyDesk(language)), ...patch } }));

  const show = (set: SavedSet, selected = set.words[0]!) => {
    speech.stop();
    change({
      open: set,
      word: selected,
      folded: true,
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
    setCleared(null);
    show(next[0]!, selected);
  };

  /** Adds a word to the open set, keeping anything the learner has typed but not searched. */
  const explore = (added: string) => {
    if (!open) return;
    speech.stop();
    const words = addWords(open.words, added);
    const next = remember(
      history.filter((h) => h.id !== open.id),
      { language, words, level: open.level, context: open.context },
    );
    keep(next);
    focusWord.current = true;
    change({
      open: next[0]!,
      word: words.find((w) => w.toLowerCase() === added.toLowerCase()) ?? added,
      draft: { ...draft, words: addWords(draft.words, added) },
    });
  };
  // The button that was pressed is gone, so continue from the new word's heading.
  useEffect(() => {
    if (!focusWord.current) return;
    focusWord.current = false;
    document.getElementById('word-heading')?.focus();
  }, [open?.id, word]);

  const write = () => {
    box.current?.scrollIntoView?.({ block: 'center' });
    box.current?.focus({ preventScroll: true });
  };
  const replace = (text: string, message: string) => {
    speech.stop();
    change({ mine: text, replaced: mine.trim() && mine !== text ? { text: mine, message } : null });
    write();
  };

  const hidden = open && language === 'en' && findHiddenIdiom(open.words);

  return (
    <div className="app">
      <Sidebar
        history={history.filter((h) => h.language === language)}
        openId={open?.id ?? null}
        onOpen={show}
        onClear={() => {
          setCleared({ language, sets: history.filter((h) => h.language === language) });
          keep(history.filter((h) => h.language !== language));
        }}
        onUndoClear={
          cleared?.language === language
            ? () => {
                keep([...cleared.sets, ...history]);
                setCleared(null);
              }
            : null
        }
      />
      <main>
        <WordInput
          draft={draft}
          searched={open}
          folded={folded}
          onUnfold={() => change({ folded: false })}
          onChange={(next) => change({ draft: next })}
          onFind={find}
          onLanguage={(next) => {
            speech.stop();
            saveLanguage(next);
            setCleared(null);
            setLanguage(next);
          }}
        />
        {open ? (
          <>
            {open.words.length > 1 && (
              <WordTabs
                words={open.words}
                selected={word}
                onSelect={(w) => {
                  speech.stop();
                  change({ word: w });
                }}
              />
            )}
            {hidden && (
              <p className="hint">
                Together, your words make an expression.{' '}
                <button
                  type="button"
                  className="link"
                  onClick={() => explore(hidden.phrase)}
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
              tabbed={open.words.length > 1}
              onUse={(sentence) => replace(sentence, 'Your draft was replaced.')}
              onWrite={write}
              onExplore={explore}
            />
            <Practice
              key={language}
              language={language}
              word={word}
              context={open.context}
              onContext={(context) => {
                const next = { ...open, context };
                keep(history.map((h) => (h.id === open.id ? next : h)));
                change({ open: next, draft: { ...draft, context } });
              }}
              text={mine}
              onText={(text) => change({ mine: text, replaced: null })}
              replaced={replaced?.message ?? null}
              onReplace={replace}
              onUndo={() => {
                speech.stop();
                change({ mine: replaced!.text, replaced: null });
                write();
              }}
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
            <h2 className="small" id="starters">
              Or start with one of these
            </h2>
            <ul className="starters" aria-labelledby="starters" lang={language}>
              {LANGUAGES[language].starters.map((starter) => (
                <li key={starter}>
                  <button type="button" className="btn" onClick={() => find({ ...draft, words: [starter] })}>
                    {starter}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </div>
  );
}
