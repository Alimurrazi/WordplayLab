import { Fragment, useEffect, useRef, useState } from 'react';
import { LANGUAGES, type Language } from '../lib/languages';
import { blankParts, checkAnswer, hideWord, type SavedWord, type Verdict } from '../lib/saved';
import type { Speech } from '../lib/speech';
import { ListenButton } from './ListenButton';

interface Props {
  language: Language;
  /** Fixed when the review starts. */
  words: SavedWord[];
  speech: Speech;
  onGrade: (item: SavedWord, right: boolean) => void;
  onClose: () => void;
}

export function Review({ language, words, speech, onGrade, onClose }: Props) {
  const [queue, setQueue] = useState(words);
  const [missed, setMissed] = useState<ReadonlySet<SavedWord>>(new Set());
  const [typed, setTyped] = useState('');
  const [verdict, setVerdict] = useState<Verdict | 'shown' | null>(null);
  const field = useRef<HTMLInputElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const finished = useRef<HTMLHeadingElement>(null);

  const item = queue[0];
  const done = words.length - queue.length;

  useEffect(() => {
    (verdict ? next : item ? field : finished).current?.focus();
  }, [verdict, item]);

  const right = verdict === 'right' || verdict === 'accents' || verdict === 'form';
  const filled = done + (right ? 1 : 0);
  const progress = (
    <div className="progress" role="progressbar" aria-label="Review progress" aria-valuemin={0} aria-valuemax={words.length} aria-valuenow={filled}>
      <div style={{ width: `${(filled / words.length) * 100}%` }} />
    </div>
  );

  if (!item) {
    const first = words.length - missed.size;
    return (
      <section className="review">
        {progress}
        <h1 ref={finished} tabIndex={-1}>
          Review finished.
        </h1>
        <p>
          {missed.size === 0
            ? 'You remembered every word.'
            : `You remembered ${first} of ${words.length} the first time. You’ll see the others again sooner.`}
        </p>
        <button type="button" className="btn main" onClick={onClose}>
          Back to words
        </button>
      </section>
    );
  }

  const answer = item.example?.answer ?? item.word;
  const settle = (result: Verdict | 'shown') => {
    const good = result !== 'wrong' && result !== 'shown';
    setVerdict(result);
    if (!good) setMissed((m) => new Set(m).add(item));
    // After a miss, getting it right later today still means it starts again from the shortest gap.
    onGrade(item, good);
  };
  const goOn = () => {
    speech.stop();
    // A missed word goes to the back, so it is asked again before the review ends.
    setQueue(right ? queue.slice(1) : [...queue.slice(1), item]);
    setTyped('');
    setVerdict(null);
  };

  const message = {
    right: 'Right.',
    accents: `Right. Watch the accents: “${answer}”.`,
    form: `Right word. In this sentence it is “${answer}”.`,
    wrong: `Not this time. The answer is “${answer}”.`,
    shown: `The answer is “${answer}”.`,
  };
  const parts = item.example && blankParts(item.example);

  return (
    <section className="review">
      <div className="review-top">
        <p className="small">
          Word {Math.min(done + 1, words.length)} of {words.length}
        </p>
        <button type="button" className="link" onClick={onClose}>
          Stop review
        </button>
      </div>
      {progress}
      <h1>Which {LANGUAGES[language].name} word is missing?</h1>
      {parts && (
        <p className="gap" lang={language}>
          {parts.map((part, i) => (
            <Fragment key={i}>
              {i > 0 && (verdict ? <mark>{answer}</mark> : <span className="blank-word" role="img" aria-label="missing word" />)}
              {part}
            </Fragment>
          ))}
        </p>
      )}
      {item.meaning && (
        <p className="clue">
          <span className="small">Meaning</span> {hideWord(item.meaning, item)}
        </p>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!verdict && typed.trim()) settle(checkAnswer(typed, item));
        }}
      >
        <label htmlFor="answer">
          Your answer <span className="small">Starts with “{answer.charAt(0)}”</span>
        </label>
        <input
          ref={field}
          id="answer"
          lang={language}
          value={typed}
          readOnly={verdict !== null}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          onChange={(e) => setTyped(e.target.value)}
        />
        {!verdict && (
          <div className="actions">
            <button type="submit" className="btn main">
              Check
            </button>
            <button type="button" className="btn" onClick={() => settle('shown')}>
              Show answer
            </button>
          </div>
        )}
      </form>
      <p className={`verdict${right ? ' good' : ''}`} role="status">
        {verdict && message[verdict]}
      </p>
      {verdict && (
        <>
          <div className="actions">
            <button ref={next} type="button" className="btn main" onClick={goOn}>
              Next
            </button>
            <ListenButton speech={speech} id="review" text={item.example?.text ?? item.word} label="the full sentence" wide />
          </div>
          {item.example?.source && (
            <p className="small credit">
              Sentence:{' '}
              <a href={item.example.source.href} target="_blank" rel="noreferrer">
                {item.example.source.name}
              </a>
            </p>
          )}
        </>
      )}
    </section>
  );
}
