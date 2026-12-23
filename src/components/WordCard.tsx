import { useState } from 'react';
import { findRecording } from '../api/commons';
import type { DictionaryEntry, Recording, Sense } from '../api/dictionary';
import type { Idiom } from '../lib/idioms';
import type { Language } from '../lib/languages';
import { levelsOf, rank, type LevelEntry, type Pos } from '../lib/levels';
import { findRelated } from '../lib/related';
import type { Speech } from '../lib/speech';
import { useLookup, type Lookup } from '../lib/useLookup';
import type { WordData } from '../lib/wordData';
import { Failed, Loading } from './Failed';
import { ListenButton } from './ListenButton';
import { ReadAloudOptions } from './ReadAloudOptions';

interface Props {
  language: Language;
  word: string;
  idiom: Idiom | undefined;
  data: WordData | null;
  dictionary: Lookup<DictionaryEntry | null>;
  speech: Speech;
  onWrite: () => void;
  onExplore: (word: string) => void;
}

const FEW = 2;
const MANY = 12;

/** Commonest part of speech first, judged by its level: "run" is a verb before it is a noun. */
function sortSenses(entry: DictionaryEntry | null, levels: LevelEntry | null): Sense[] {
  if (!entry) return [];
  const listed = Object.keys(entry.synonyms);
  const order = (s: Sense) => {
    const level = levels?.[s.pos as Pos];
    return (level ? rank(level) : 9) * 100 + listed.indexOf(s.pos);
  };
  return [...entry.senses].sort((a, b) => order(a) - order(b));
}

function pickRecording(recordings: Recording[], lang: string | undefined): Recording | undefined {
  const region = /[-_]GB/i.test(lang ?? '') ? 'uk' : (lang?.split(/[-_]/)[1]?.toLowerCase() ?? 'us');
  return recordings.find((r) => r.region === region) ?? recordings[0];
}

export function WordCard({ language, word, idiom, data, dictionary, speech, onWrite, onExplore }: Props) {
  const [all, setAll] = useState(false);
  const entry = dictionary.state === 'ready' ? dictionary.data : null;
  const isPhrase = /\s/.test(word);
  const levels = data?.table && !isPhrase ? levelsOf(data.table, word) : null;
  const senses = idiom ? [] : sortSenses(entry, levels);
  const pos = senses[0]?.pos ?? '';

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

  return (
    <>
      <div className="head">
        <h1 lang={language} id="word-heading" tabIndex={-1}>{headword}</h1>
        <ListenButton speech={speech} id="word" text={word} label={word} recording={audio?.url} />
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
      {!idiom && dictionary.state === 'ready' && !senses.length && (
        <p className="def none-found">No meaning found. Check the spelling, or look up one word at a time.</p>
      )}
      {senses.length > 0 && (
        <ol className="senses">
          {senses.slice(0, all ? MANY : FEW).map((s, i) => (
            <li key={i}>
              <span className="def">{s.definition}</span> <span className="small">{s.pos}</span>
            </li>
          ))}
        </ol>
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
