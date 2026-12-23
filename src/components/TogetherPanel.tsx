import { useMemo } from 'react';
import { findTogether } from '../api/tatoeba';
import { findIdiom } from '../lib/idioms';
import type { Language } from '../lib/languages';
import { registerOf } from '../lib/register';
import type { Speech } from '../lib/speech';
import { useLookup } from '../lib/useLookup';
import { Failed, Loading } from './Failed';
import { SentenceList, type Row } from './SentenceList';

interface Props {
  language: Language;
  words: string[];
  speech: Speech;
  onUse: (sentence: string) => void;
  onWrite: () => void;
}

/** Real sentences that use several of the learner's words at once. */
export function TogetherPanel({ language, words, speech, onUse, onWrite }: Props) {
  const cores = useMemo(() => words.map((w) => (language === 'en' && findIdiom(w)?.core) || w), [words, language]);
  const lookup = useLookup(`together:${language}:${cores.join('|')}`, () => findTogether(cores, language));
  const found = lookup.state === 'ready' ? lookup.data : null;
  const rows: Row[] = (found?.examples ?? []).map((e) => ({
    text: e.text,
    labels: [language === 'en' ? registerOf(e.text) : null].filter((l) => l !== null),
    source: { href: `https://tatoeba.org/en/sentences/show/${e.id}`, name: `${e.owner ?? 'Tatoeba'} · ${e.license}` },
  }));

  return (
    <div id="word-panel" role="tabpanel" aria-label="All together">
      <div className="head">
        <h1 id="word-heading" className="together" tabIndex={-1}>
          Your words together
        </h1>
        <button type="button" className="btn write" onClick={onWrite}>
          Write your own
        </button>
      </div>
      {lookup.state === 'loading' && <Loading what="Looking for sentences" lines={3} />}
      {lookup.state === 'failed' && (
        <Failed what="Sentences couldn’t load." problem={lookup.problem} onRetry={lookup.retry} />
      )}
      {found && rows.length > 0 && !found.all && (
        <p className="def none-found">No real sentence uses all {words.length} words, but these use two of them.</p>
      )}
      {found && !rows.length && (
        <div className="msg">
          <p>No real sentence in our source uses these words together.</p>
          <p>That often happens with less common words. Try writing the first one yourself.</p>
          <button type="button" className="btn" onClick={onWrite}>
            Write one now
          </button>
        </div>
      )}
      <SentenceList rows={rows} language={language} words={cores} speech={speech} onUse={onUse} />
    </div>
  );
}
