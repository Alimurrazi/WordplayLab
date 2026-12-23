import { useEffect, useMemo, useState } from 'react';
import type { DictionaryEntry } from '../api/dictionary';
import { findExamples } from '../api/tatoeba';
import type { Idiom } from '../lib/idioms';
import { LANGUAGES, type Language } from '../lib/languages';
import { highlight } from '../lib/forms';
import { rankSentences } from '../lib/rankSentences';
import type { ReviewExample } from '../lib/saved';
import type { Speech } from '../lib/speech';
import { useLookup, type Lookup } from '../lib/useLookup';
import type { WordData } from '../lib/wordData';
import type { Level } from '../lib/words';
import { Failed, Loading } from './Failed';
import { Icon } from './Icon';
import { Highlighted } from './Highlighted';
import { ListenButton } from './ListenButton';

const PAGE = 5;

interface Props {
  language: Language;
  word: string;
  level: Level;
  idiom: Idiom | undefined;
  data: WordData | null;
  dictionary: Lookup<DictionaryEntry | null>;
  speech: Speech;
  onUse: (sentence: string) => void;
  /** Reports a sentence that works as a fill-in-the-blank question. */
  onExample: (example: ReviewExample) => void;
}

interface Row {
  text: string;
  level?: string;
  source?: { href: string; name: string };
}

export function ExampleList({ language, word, level, idiom, data, dictionary, speech, onUse, onExample }: Props) {
  const search = idiom?.core ?? word;
  // Outside English, the dictionary's list of forms decides which sentences really use the word.
  const waiting = language !== 'en' && dictionary.state === 'loading';
  const forms = useMemo(() => (dictionary.state === 'ready' && dictionary.data?.forms) || [], [dictionary.state]);
  const lookup = useLookup(waiting ? null : `examples:${language}:${level}:${search}:${forms.length}`, () =>
    findExamples(search, level, language, forms),
  );
  const [shown, setShown] = useState(PAGE);
  const [copied, setCopied] = useState<{ text: string; ok: boolean } | null>(null);

  const found = lookup.state === 'ready' ? lookup.data : null;
  const ranked = useMemo(() => (found && data ? rankSentences(found, search, level, data, forms) : null), [found, data, search, level, forms]);

  const copy = async (text: string) => {
    const ok = await navigator.clipboard.writeText(text).then(() => true, () => false);
    setCopied({ text, ok });
  };
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(null), 2500);
    return () => clearTimeout(timer);
  }, [copied]);

  const rows: Row[] = ranked?.length
    ? ranked.map((e) => ({
        text: e.text,
        level: level === 'Mixed' && language === 'en' ? `About ${e.level}` : undefined,
        source: { href: `https://tatoeba.org/en/sentences/show/${e.id}`, name: `${e.owner ?? 'Tatoeba'} · ${e.license}` },
      }))
    : idiom && (ranked || lookup.state === 'failed')
      ? [{ text: idiom.example }]
      : [];

  const best = rows.find((r) => r.text.split(/\s+/).length >= search.split(/\s+/).length + 3) ?? rows[0];
  useEffect(() => {
    const answer = best && highlight(best.text, search, language, forms).find((p) => p.hit)?.text;
    if (best && answer) onExample({ text: best.text, answer, source: best.source });
    // `rows` is rebuilt on every render; the sentence itself says when it changes.
  }, [best?.text]);

  return (
    <>
      <h2 className="sec">In real sentences</h2>
      {lookup.state === 'failed' && (
        <Failed what="Examples couldn’t load." problem={lookup.problem} onRetry={lookup.retry} />
      )}
      {lookup.state !== 'failed' && !ranked && <Loading what="Loading examples" lines={3} />}
      {ranked && !rows.length && (
        <div className="msg">
          <p>No sentences found for “{word}”.</p>
          <p>Check the spelling and that {LANGUAGES[language].name} is the right language, or try the word’s basic form.</p>
        </div>
      )}
      {ranked && ranked.length > 0 && level !== 'Mixed' && (
        <p className="small">Sorted to suit {level}. This is an estimate{language !== 'en' && ', based on how common the words are'}.</p>
      )}
      {rows.length > 0 && (
        <p className="small">
          Choose <Icon name="pencil" /> to practise with a sentence.
        </p>
      )}
      <ul className="ex">
        {rows.slice(0, shown).map(({ text, level: estimate, source }) => (
          <li key={text}>
            <ListenButton speech={speech} id={`example:${text}`} text={text} label={text} />
            <div className="said">
              <p lang={language}>
                <Highlighted text={text} word={search} language={language} forms={forms} />
              </p>
              {(source || estimate) && (
                <span className="small credit">
                  {estimate}
                  {estimate && source && '. '}
                  {source && (
                    <a href={source.href} target="_blank" rel="noreferrer">
                      {source.name}
                    </a>
                  )}
                </span>
              )}
            </div>
            <span className="row-actions">
              <IconButton
                icon={copied?.text !== text ? 'copy' : copied.ok ? 'done' : 'failed'}
                tip={copied?.text !== text ? 'Copy' : copied.ok ? 'Copied' : 'Couldn’t copy'}
                active={copied?.text === text}
                about={text}
                onClick={() => copy(text)}
              />
              <IconButton icon="pencil" tip="Practise with this" about={text} onClick={() => onUse(text)} />
            </span>
          </li>
        ))}
      </ul>
      {shown < rows.length && (
        <button type="button" className="link" onClick={() => setShown(shown + PAGE)}>
          Show more sentences
        </button>
      )}
    </>
  );
}

interface IconButtonProps {
  icon: Parameters<typeof Icon>[0]['name'];
  /** Shown on hover and keyboard focus. */
  tip: string;
  /** Keeps the tip visible, to confirm what just happened. */
  active?: boolean;
  about: string;
  onClick: () => void;
}

function IconButton({ icon, tip, active, about, onClick }: IconButtonProps) {
  return (
    <button type="button" className={`icon-button${active ? ' active' : ''}`} data-tip={tip} aria-label={`${tip}: ${about}`} onClick={onClick}>
      <Icon name={icon} />
    </button>
  );
}
