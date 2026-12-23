import { Fragment, useState } from 'react';
import { findRecording } from '../api/commons';
import { suggestSpelling } from '../api/spelling';
import type { DictionaryEntry, Recording, Sense } from '../api/dictionary';
import type { Idiom } from '../lib/idioms';
import type { Language } from '../lib/languages';
import { levelsOf } from '../lib/levels';
import { findRelated } from '../lib/related';
import { sortSenses } from '../lib/senses';
import type { Speech } from '../lib/speech';
import { useLookup, type Lookup } from '../lib/useLookup';
import type { WordData } from '../lib/wordData';
import { Failed, Loading } from './Failed';
import { Icon } from './Icon';
import { ListenButton } from './ListenButton';
import { ReadAloudOptions } from './ReadAloudOptions';

interface Props {
  language: Language;
  word: string;
  idiom: Idiom | undefined;
  data: WordData | null;
  dictionary: Lookup<DictionaryEntry | null>;
  speech: Speech;
  saved: boolean;
  onSave: () => void;
  onCorrect: (word: string) => void;
  onWrite: () => void;
  onExplore: (word: string) => void;
}

const FEW = 2;
const MANY = 12;

function pickRecording(recordings: Recording[], lang: string | undefined): Recording | undefined {
  const region = /[-_]GB/i.test(lang ?? '') ? 'uk' : (lang?.split(/[-_]/)[1]?.toLowerCase() ?? 'us');
  return recordings.find((r) => r.region === region) ?? recordings[0];
}

export function WordCard({ language, word, idiom, data, dictionary, speech, saved, onSave, onCorrect, onWrite, onExplore }: Props) {
  const [all, setAll] = useState(false);
  const entry = dictionary.state === 'ready' ? dictionary.data : null;
  const isPhrase = /\s/.test(word);
  const levels = data?.table && !isPhrase ? levelsOf(data.table, word) : null;
  const senses = idiom ? [] : sortSenses(entry, levels);
  const pos = senses[0]?.pos ?? '';

  // Some misspellings have their own entry: "Misspelling of receive."
  const noted = /^(?:common )?misspelling of ([\p{L}' -]+)/iu.exec(entry?.senses[0]?.definition ?? '')?.[1]?.trim();
  const unknown = !idiom && dictionary.state === 'ready' && !entry?.senses.length;
  const spelling = useLookup(unknown ? `spelling:${language}:${word}` : null, () => suggestSpelling(word, language));
  const suggestions = noted ? [noted] : unknown && spelling.state === 'ready' ? spelling.data : [];

  const recording = pickRecording(entry?.recordings ?? [], speech.voice?.lang);
  const audioLookup = useLookup(recording ? `audio:${recording.pageId}` : null, () => findRecording(recording!.pageId));
  const audio = audioLookup.state === 'ready' ? audioLookup.data : null;

  const relatedLookup = useLookup(data && dictionary.state !== 'loading' && pos ? `related:${language}:${word}:${pos}` : null, () =>
    findRelated(word, pos, entry, data!),
  );
  const related = relatedLookup.state === 'ready' ? relatedLookup.data : null;

  const levelText = idiom
    ? [[idiom.level, 'expression'] as const]
    : Object.entries(levels ?? {}).map(([p, l]) => [l, p === 'other' ? '' : p] as const);
  const headword = entry?.headword.toLowerCase() === word.toLowerCase() && language !== 'en' ? entry.headword : word;
  const extra = idiom && idiom.phrase.toLowerCase() !== word.toLowerCase() ? idiom.phrase : null;

  const shown = senses.slice(0, all ? MANY : FEW);
  const groups: { pos: string; from: number; items: Sense[] }[] = [];
  shown.forEach((s, i) => {
    const last = groups.at(-1);
    if (last?.pos === s.pos) last.items.push(s);
    else groups.push({ pos: s.pos, from: i + 1, items: [s] });
  });
  // "A2 noun" is already shown under the word, so a "noun" heading would only repeat it.
  const named = language === 'en' ? levelText.map(([, name]) => name) : [pos];
  const obvious = groups.length === 1 && named.length === 1 && named[0] === pos;

  return (
    <>
      <div className="head">
        <h1 lang={language} id="word-heading" tabIndex={-1}>{headword}</h1>
        <ListenButton speech={speech} id="word" text={word} label={word} recording={audio?.url} />
        <button
          type="button"
          className="icon-button save"
          data-tip={saved ? 'Saved' : 'Save'}
          aria-pressed={saved}
          aria-label={`Save ${word}`}
          onClick={onSave}
        >
          <Icon name="star" />
        </button>
        <ReadAloudOptions language={language} speech={speech} recorded={audio !== null} />
        <button type="button" className="btn write" onClick={onWrite}>
          Write your own
        </button>
      </div>
      <p className="facts">
        {levelText.length
          ? levelText.map(([level, name], i) => (
              <span key={name}>
                {i > 0 && ' '}
                <b className="badge">{level}</b> {name}
              </span>
            ))
          : language === 'en'
            ? data && 'Level not listed'
            : entry && (
                <>
                  {data?.commonness(word) && <b className="badge">{data.commonness(word)}</b>} {[isPhrase ? 'expression' : pos, senses[0]?.gender].filter(Boolean).join(', ')}
                </>
              )}
        {entry?.ipa && <span className="ipa"> {entry.ipa}</span>}
      </p>

      {idiom && (
        <p className="def">
          {extra && `${extra}: `}
          {idiom.meaning}
        </p>
      )}
      {!idiom && dictionary.state === 'loading' && <Loading what="Loading meaning" lines={1} />}
      {!idiom && dictionary.state === 'failed' && (
        <Failed what="The meaning couldn’t load." problem={dictionary.problem} onRetry={dictionary.retry} />
      )}
      <div role="status">
        {suggestions.length > 0 && (
          <div className="did-you-mean">
            <span>Did you mean</span>
            {suggestions.map((s) => (
              <button type="button" className="btn" lang={language} key={s} onClick={() => onCorrect(s)}>
                {s}
              </button>
            ))}
          </div>
        )}
        {unknown && spelling.state !== 'loading' && !suggestions.length && (
          <p className="def none-found">No meaning found. Check the spelling, or look up one word at a time.</p>
        )}
      </div>
      {senses.length > 0 && (
        <div className="senses">
          {groups.map(({ pos: name, from, items }) => (
            <Fragment key={name}>
              {!obvious && <h2 className="pos">{name}</h2>}
              <ol start={from}>
                {items.map((s) => (
                  <li key={s.definition}>{s.definition}</li>
                ))}
              </ol>
            </Fragment>
          ))}
        </div>
      )}
      {senses.length > FEW && (
        <button type="button" className="link" aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? 'Show fewer meanings' : 'Show more meanings'}
        </button>
      )}

      {related && (related.similar.length > 0 || related.pairs.length > 0) && (
        <dl className="related">
          {related.similar.length > 0 && (
            <div>
              <dt>Similar</dt>
              <dd lang={language} className="similar">
                {related.similar.map((s) => (
                  <button type="button" className="link" key={s} onClick={() => onExplore(s)}>
                    {s}
                  </button>
                ))}
              </dd>
            </div>
          )}
          {related.pairs.length > 0 && (
            <div>
              <dt>Often used</dt>
              <dd>{related.pairs.join(', ')}</dd>
            </div>
          )}
        </dl>
      )}
      {(audio || senses.length > 0) && (
        <p className="small sources">
          {senses.length > 0 && (
            <>
              Meaning: <a href={entry!.sourceUrl}>Wiktionary</a>, {entry!.license}.{' '}
            </>
          )}
          {audio && (
            <>
              Recording: <a href={audio.page}>{audio.artist}</a>, {audio.license}.
            </>
          )}
        </p>
      )}
    </>
  );
}
