import { useEffect, useRef, useState, type RefObject } from 'react';
import { checkGrammar, type GrammarResult } from '../lib/grammar';
import { LANGUAGES, type Language } from '../lib/languages';
import { highlight } from '../lib/forms';
import { usageHint } from '../lib/usageHint';
import { loadWordData } from '../lib/wordData';
import type { Speech } from '../lib/speech';
import { CONTEXTS, type Context } from '../lib/words';
import { Feedback } from './Feedback';
import { ListenButton } from './ListenButton';

interface Props {
  language: Language;
  words: string[];
  context: Context;
  onContext: (context: Context) => void;
  text: string;
  onText: (text: string) => void;
  /** Set after the app replaced the learner's text, so it can be brought back. */
  replaced: string | null;
  onReplace: (text: string, message: string) => void;
  onUndo: () => void;
  speech: Speech;
  box: RefObject<HTMLTextAreaElement | null>;
}

export function Practice({ language, words, context, onContext, text, onText, replaced, onReplace, onUndo, speech, box }: Props) {
  const [result, setResult] = useState<GrammarResult | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const [status, setStatus] = useState<'idle' | 'checking' | 'empty'>('idle');
  const request = useRef<AbortController | null>(null);
  const outcome = useRef<HTMLDivElement>(null);

  // In the side panel the result can start below the visible part.
  useEffect(() => {
    if (result) outcome.current?.scrollIntoView?.({ block: 'nearest' });
  }, [result]);

  // Feedback belongs to the exact text that was checked, so any edit clears it.
  useEffect(() => {
    setResult(null);
    setStatus('idle');
    return () => request.current?.abort();
  }, [text]);

  const names = words.map((w) => `“${w}”`).join(words.length > 2 ? ', ' : ' and ');
  const missing = words.length > 1 ? words.filter((w) => !highlight(text, w, language).some((p) => p.hit)) : [];

  const check = async () => {
    if (!text.trim()) {
      setStatus('empty');
      box.current?.focus();
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    setStatus('checking');
    try {
      const [next, data] = await Promise.all([checkGrammar(text, language, controller.signal), loadWordData(language)]);
      if (controller.signal.aborted) return;
      setHint(data.table && usageHint(next.text, words, data.table));
      setResult(next);
      setStatus('idle');
    } catch {
      if (!controller.signal.aborted) setStatus('idle');
    }
  };

  return (
    <section className="turn" aria-labelledby="turn-title">
      <h2 className="sec" id="turn-title">
        Your turn
      </h2>
      <p id="challenge">
        Write a sentence{language !== 'en' && ` in ${LANGUAGES[language].name}`} with {names} {CONTEXTS[context]}.
      </p>
      <label className="context">
        Context
        <select value={context} onChange={(e) => onContext(e.target.value as Context)}>
          {Object.keys(CONTEXTS).map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
      <textarea
        ref={box}
        lang={language}
        value={text}
        maxLength={2000}
        aria-label="Your sentence"
        aria-describedby="challenge"
        placeholder="Write your sentence here"
        onChange={(e) => {
          if (speech.speaking === 'mine') speech.stop();
          onText(e.target.value);
        }}
      />
      <div role="status">
        {replaced && (
          <p className="undo">
            {replaced}{' '}
            <button type="button" className="link" onClick={onUndo}>
              Undo
            </button>
          </p>
        )}
      </div>
      {words.length > 1 && text.trim() !== '' && (
        <p className="small notice">
          {missing.length ? `Still to use: ${missing.join(', ')}` : 'You have used every word.'}
        </p>
      )}
      <div className="actions">
        <button type="button" className="btn main" disabled={status === 'checking'} onClick={check}>
          {status === 'checking' ? 'Checking…' : 'Check grammar'}
        </button>
        <ListenButton speech={speech} id="mine" text={text} label="your sentence" wide />
      </div>
      <p className="small privacy">
        Checking sends your sentence to <a href="https://languagetool.org">LanguageTool</a>. Nothing is sent until you
        press the button.
      </p>
      <div aria-live="polite" ref={outcome}>
        {status === 'empty' && <p className="notice">Write a sentence first, then check it.</p>}
        {result && <Feedback language={language} result={result} words={words} hint={hint} speech={speech} onUse={(t) => onReplace(t, 'Your sentence was corrected.')} />}
      </div>
    </section>
  );
}
