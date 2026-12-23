import { useEffect, useRef, useState } from 'react';
import { Credits } from './components/Credits';
import { Review } from './components/Review';
import { Practice } from './components/Practice';
import { Sidebar } from './components/Sidebar';
import { WordInput } from './components/WordInput';
import type { Filters } from './components/ExampleList';
import { WordPanel } from './components/WordPanel';
import { SpellingNotice } from './components/SpellingNotice';
import { TogetherPanel } from './components/TogetherPanel';
import { TOGETHER, WordTabs } from './components/WordTabs';
import { readHistory, remember, writeHistory, type SavedSet } from './lib/history';
import { findHiddenIdiom } from './lib/idioms';
import { LANGUAGES, readLanguage, saveLanguage, type Language } from './lib/languages';
import { grade, isDue, isSame, newSaved, readSaved, writeSaved, type SavedWord } from './lib/saved';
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
  const [filters, setFilters] = useState<Filters>({ tense: 'Any', structure: 'Any' });
  const focusWord = useRef(false);
  const [saved, setSaved] = useState(readSaved);
  const [review, setReview] = useState<SavedWord[] | null>(null);
  /** Words unsaved by mistake get their progress back when saved again. */
  const unsaved = useRef<SavedWord[]>([]);
  const speech = useSpeech(language);

  const { draft, open, word, mine, replaced, folded } = desks[language] ?? emptyDesk(language);
  const change = (patch: Partial<Desk>) =>
    setDesks((all) => ({ ...all, [language]: { ...(all[language] ?? emptyDesk(language)), ...patch } }));

  const changeSaved = (update: (words: SavedWord[]) => SavedWord[]) =>
    setSaved((words) => {
      const next = update(words);
      writeSaved(next);
      return next;
    });
  const mySaved = saved.filter((s) => s.language === language);
  const due = mySaved.filter((s) => isDue(s));
  const startReview = () => {
    speech.stop();
    setReview(due.slice(0, 20));
  };

  const show = (set: SavedSet, selected = set.words[0]!) => {
    speech.stop();
    setReview(null);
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
  /** Swaps a misspelled word for the right one, in the set and the search box, and opens it. */
  const correct = (wrong: string, right: string) => {
    if (!open) return;
    const swap = (words: string[]) => words.map((w) => (w === wrong ? right : w)).filter((w, i, all) => all.findIndex((x) => x.toLowerCase() === w.toLowerCase()) === i);
    const words = swap(open.words);
    const next = remember(
      history.filter((h) => h.id !== open.id),
      { language, words, level: open.level, context: open.context },
    );
    keep(next);
    focusWord.current = true;
    change({ open: next[0]!, word: words.find((w) => w.toLowerCase() === right.toLowerCase())!, draft: { ...draft, words: swap(draft.words) } });
  };
  // The button that was pressed is gone, so continue from the new word's heading.
  useEffect(() => {
    if (!focusWord.current) return;
    focusWord.current = false;
    document.getElementById('word-heading')?.focus();
  }, [open?.id, word]);

  const write = () => {
    // On wide screens the box is already beside the examples, so the page should not move.
    const place = box.current?.getBoundingClientRect();
    if (place && (place.top < 0 || place.bottom > window.innerHeight)) box.current?.scrollIntoView({ block: 'center' });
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
        saved={mySaved}
        onOpenSaved={(w) => find({ ...draft, words: [w] })}
        onReview={startReview}
        reviewing={review !== null}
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
      <main className={open && !review ? 'with-desk' : undefined}>
        {review ? (
          <Review
            language={language}
            words={review}
            speech={speech}
            onGrade={(item, right) => changeSaved((all) => all.map((s) => (isSame(s, item) ? grade(s, right) : s)))}
            onClose={() => {
              speech.stop();
              setReview(null);
            }}
          />
        ) : (
        <>
        <div className="reading">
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
        {open && (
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
            {open.words.length > 1 && (
              <SpellingNotice language={language} words={open.words.filter((w) => w !== word)} onCorrect={correct} />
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
            {word === TOGETHER ? (
              <TogetherPanel
                key={open.id}
                language={language}
                words={open.words}
                speech={speech}
                onUse={(sentence) => replace(sentence, 'Your draft was replaced.')}
                onWrite={write}
              />
            ) : (
            <WordPanel
              key={`${open.id}:${word}`}
              language={language}
              word={word}
              level={open.level}
              speech={speech}
              tabbed={open.words.length > 1}
              onUse={(sentence) => replace(sentence, 'Your draft was replaced.')}
              saved={saved.find((s) => isSame(s, { language, word }))}
              onSave={(details) => {
                const key = { language, word };
                const existing = saved.find((s) => isSame(s, key));
                if (existing) {
                  unsaved.current = [existing, ...unsaved.current.filter((s) => !isSame(s, key))];
                  changeSaved((all) => all.filter((s) => !isSame(s, key)));
                } else {
                  const item = unsaved.current.find((s) => isSame(s, key)) ?? newSaved(language, word, details);
                  changeSaved((all) => [item, ...all.filter((s) => !isSame(s, key))]);
                }
              }}
              onComplete={(details) =>
                changeSaved((all) => all.map((s) => (isSame(s, { language, word }) ? { ...s, ...details } : s)))
              }
              filters={filters}
              onFilters={setFilters}
              onCorrect={(right) => correct(word, right)}
              onWrite={write}
              onExplore={explore}
            />
            )}
          </>
        )}
        </div>
        {open ? (
          <>
            <Practice
              key={language}
              language={language}
              words={word === TOGETHER ? open.words : [word]}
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
            {due.length > 0 && (
              <div className="ready">
                <span>
                  {due.length === 1 ? '1 saved word is' : `${due.length} saved words are`} ready to review.
                </span>
                <button type="button" className="btn due" onClick={startReview}>
                  Start review
                </button>
              </div>
            )}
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
        </>
        )}
      </main>
    </div>
  );
}
