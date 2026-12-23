import { useState, type ReactNode } from 'react';
import { correctedParts, type GrammarResult } from '../lib/grammar';
import { LANGUAGES, type Language } from '../lib/languages';
import type { Speech } from '../lib/speech';
import { Highlighted } from './Highlighted';
import { ListenButton } from './ListenButton';

const PROBLEM = {
  busy: 'LanguageTool is busy, so only the basic checks ran. Wait a minute, then check again.',
  unreachable: 'LanguageTool couldn’t be reached, so only the basic checks ran. Check your connection and try again.',
};

interface Props {
  language: Language;
  result: GrammarResult;
  word: string;
  speech: Speech;
  onUse: (text: string) => void;
}

export function Feedback({ language, result, word, speech, onUse }: Props) {
  const { text, issues, onlineProblem } = result;
  const [picks, setPicks] = useState<Record<number, string>>({});
  const problem = onlineProblem && <p>{PROBLEM[onlineProblem]}</p>;

  if (!issues.length) {
    return (
      <div className="feedback">
        <h3>{onlineProblem ? 'The basic checks found nothing' : 'No mistakes found'}</h3>
        {problem || <p>Automatic checks can still miss things, such as the wrong tense.</p>}
      </div>
    );
  }

  const undecided = issues.some((issue, i) => issue.options && picks[i] === undefined);
  const parts = correctedParts(text, issues.map((issue, i) => ({ ...issue, replacement: picks[i] ?? issue.replacement })));
  const corrected = parts.map((p) => p.text).join('');

  const marked: ReactNode[] = [];
  let at = 0;
  issues.forEach((issue, i) => {
    marked.push(<Highlighted key={`t${i}`} text={text.slice(at, issue.offset)} word={word} language={language} />);
    at = issue.offset + issue.length;
    marked.push(
      <span className="wrong" key={`w${i}`}>
        {text.slice(issue.offset, at) || '\u00a0\u00a0'}
        <sup>{i + 1}</sup>
      </span>,
    );
  });
  marked.push(<Highlighted key="end" text={text.slice(at)} word={word} language={language} />);

  return (
    <div className="feedback">
      <h3>{issues.length === 1 ? '1 thing to look at' : `${issues.length} things to look at`}</h3>
      {problem}
      <p className="marked" lang={language}>
        {marked}
      </p>
      <ul className="why">
        {issues.map((issue, i) => (
          <li key={i}>
            <span className="n">{i + 1}</span>
            <div>
              {issue.kind ? (
                <>
                  <p>
                    <b>{issue.kind}.</b>{' '}
                    {issue.options ? 'Choose the one you mean:' : issue.replacement && <>Use “{issue.replacement}”.</>}
                  </p>
                  {issue.options && (
                    <div className="options" lang={language}>
                      {issue.options.map((option) => (
                        <button
                          type="button"
                          className="btn"
                          key={option}
                          aria-pressed={picks[i] === option}
                          onClick={() => setPicks({ ...picks, [i]: option })}
                        >
                          {option}
                        </button>
                      ))}
                    </div>
                  )}
                  <p className="small" lang={language}>
                    {issue.message}
                  </p>
                </>
              ) : (
                issue.message
              )}
            </div>
          </li>
        ))}
      </ul>
      {language !== 'en' && issues.some((i) => i.kind) && (
        <p className="small">The longer explanations come from LanguageTool, in {LANGUAGES[language].name}.</p>
      )}
      {!undecided && corrected !== text && (
        <>
          <div className="fixed">
            <ListenButton speech={speech} id="corrected" text={corrected} label="the corrected sentence" />
            <div>
              <h4>Corrected</h4>
              <p lang={language}>{parts.map((p, i) => (p.changed ? <ins key={i}>{p.text}</ins> : p.text))}</p>
            </div>
          </div>
          <div className="actions">
            <button type="button" className="btn" onClick={() => onUse(corrected)}>
              Use this version
            </button>
          </div>
        </>
      )}
    </div>
  );
}
