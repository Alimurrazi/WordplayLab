import { useEffect, useState } from 'react';
import type { Language } from '../lib/languages';
import type { Speech } from '../lib/speech';
import { Highlighted } from './Highlighted';
import { Icon } from './Icon';
import { ListenButton } from './ListenButton';

const PAGE = 5;

export interface Row {
  text: string;
  /** Short facts about the sentence, such as "Informal". */
  labels: string[];
  source?: { href: string; name: string };
}

interface Props {
  rows: Row[];
  language: Language;
  words: string[];
  forms?: string[];
  speech: Speech;
  onUse: (sentence: string) => void;
}

export function SentenceList({ rows, language, words, forms, speech, onUse }: Props) {
  const [shown, setShown] = useState(PAGE);
  const [copied, setCopied] = useState<{ text: string; ok: boolean } | null>(null);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(null), 2500);
    return () => clearTimeout(timer);
  }, [copied]);

  const copy = async (text: string) => {
    const ok = await navigator.clipboard.writeText(text).then(() => true, () => false);
    setCopied({ text, ok });
  };

  return (
    <>
      {rows.length > 0 && (
        <p className="small">
          Choose <Icon name="pencil" /> to practise with a sentence.
        </p>
      )}
      <ul className="ex">
        {rows.slice(0, shown).map(({ text, labels, source }) => (
          <li key={text}>
            <ListenButton speech={speech} id={`example:${text}`} text={text} label={text} />
            <div className="said">
              <p lang={language}>
                <Highlighted text={text} words={words} language={language} forms={forms} />
              </p>
              {(source || labels.length > 0) && (
                <span className="small credit">
                  {labels.map((label) => (
                    <span className="label" key={label}>
                      {label}
                    </span>
                  ))}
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
