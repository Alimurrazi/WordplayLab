import { useEffect, useRef, useState, type RefObject } from 'react';
import { checkGrammar, type GrammarResult } from '../lib/grammar';
import { LANGUAGES, type Language } from '../lib/languages';
import type { Speech } from '../lib/speech';
import { CONTEXTS, type Context } from '../lib/words';
import { Feedback } from './Feedback';
import { ListenButton } from './ListenButton';

interface Props {
  language: Language;
  word: string;
  context: Context;
  text: string;
  onText: (text: string) => void;
  speech: Speech;
  box: RefObject<HTMLTextAreaElement | null>;
}

export function Practice({ language, word, context, text, onText, speech, box }: Props) {
  const [result, setResult] = useState<GrammarResult | null>(null);
  const [status, setStatus] = useState<'idle' | 'checking' | 'empty'>('idle');
  const request = useRef<AbortController | null>(null);

  // Feedback belongs to the exact text that was checked, so any edit clears it.
  useEffect(() => {
    setResult(null);
    setStatus('idle');
    return () => request.current?.abort();
  }, [text]);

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
      const next = await checkGrammar(text, language, controller.signal);
      if (controller.signal.aborted) return;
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
        Write a sentence{language !== 'en' && ` in ${LANGUAGES[language].name}`} with “{word}” {CONTEXTS[context]}.
      </p>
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
      <div aria-live="polite">
        {status === 'empty' && <p className="notice">Write a sentence first, then check it.</p>}
        {result && <Feedback language={language} result={result} word={word} speech={speech} onUse={onText} />}
      </div>
    </section>
  );
}
