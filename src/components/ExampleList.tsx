import { useEffect, useMemo } from 'react';
import type { DictionaryEntry } from '../api/dictionary';
import { findExamples } from '../api/tatoeba';
import type { Idiom } from '../lib/idioms';
import { LANGUAGES, type Language } from '../lib/languages';
import { highlight } from '../lib/forms';
import { rankSentences } from '../lib/rankSentences';
import { registerOf } from '../lib/register';
import { sentenceType, STRUCTURES, TENSES, type Structure, type Tense } from '../lib/sentenceType';
import type { ReviewExample } from '../lib/saved';
import type { Speech } from '../lib/speech';
import { useLookup, type Lookup } from '../lib/useLookup';
import type { WordData } from '../lib/wordData';
import type { Level } from '../lib/words';
import { Failed, Loading } from './Failed';
import { SentenceList, type Row } from './SentenceList';

interface Props {
  language: Language;
  word: string;
  level: Level;
  idiom: Idiom | undefined;
  data: WordData | null;
  dictionary: Lookup<DictionaryEntry | null>;
  speech: Speech;
  filters: Filters;
  onFilters: (filters: Filters) => void;
  onUse: (sentence: string) => void;
  /** Reports a sentence that works as a fill-in-the-blank question. */
  onExample: (example: ReviewExample) => void;
}

export interface Filters {
  tense: Tense | 'Any';
  structure: Structure | 'Any';
}

export function ExampleList({ language, word, level, idiom, data, dictionary, speech, filters, onFilters, onUse, onExample }: Props) {
  const search = idiom?.core ?? word;
  // Outside English, the dictionary's list of forms decides which sentences really use the word.
  const waiting = language !== 'en' && dictionary.state === 'loading';
  const forms = useMemo(() => (dictionary.state === 'ready' && dictionary.data?.forms) || [], [dictionary.state]);
  const lookup = useLookup(waiting ? null : `examples:${language}:${level}:${search}:${forms.length}`, () =>
    findExamples(search, level, language, forms),
  );

  const found = lookup.state === 'ready' ? lookup.data : null;
  const ranked = useMemo(() => (found && data ? rankSentences(found, search, level, data, forms) : null), [found, data, search, level, forms]);

  const rows: Row[] = ranked?.length
    ? ranked.map((e) => ({
        text: e.text,
        labels: language === 'en' ? [level === 'Mixed' ? `About ${e.level}` : null, registerOf(e.text)].filter((l) => l !== null) : [],
        source: { href: `https://tatoeba.org/en/sentences/show/${e.id}`, name: `${e.owner ?? 'Tatoeba'} · ${e.license}` },
      }))
    : idiom && (ranked || lookup.state === 'failed')
      ? [{ text: idiom.example, labels: [] }]
      : [];

  const filtering = language === 'en' && (filters.tense !== 'Any' || filters.structure !== 'Any');
  const matching = useMemo(() => {
    if (!filtering || !data?.table) return rows;
    const { table } = data;
    return rows.filter((r) => {
      const type = sentenceType(r.text, table);
      return (filters.tense === 'Any' || type.tense === filters.tense) && (filters.structure === 'Any' || type.structure === filters.structure);
    });
    // `rows` is rebuilt on every render from these.
  }, [ranked, lookup.state, filtering, filters, data]);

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
      {language === 'en' && ranked && ranked.length > 0 && (
        <div className="filters" role="group" aria-label="Sentence type">
          <label>
            Tense
            <select value={filters.tense} onChange={(e) => onFilters({ ...filters, tense: e.target.value as Filters['tense'] })}>
              <option>Any</option>
              {TENSES.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          <label>
            Sentence
            <select
              value={filters.structure}
              onChange={(e) => onFilters({ ...filters, structure: e.target.value as Filters['structure'] })}
            >
              <option>Any</option>
              {STRUCTURES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
        </div>
      )}
      {filtering && rows.length > 0 && (
        <p className="small" role="status">
          {matching.length
            ? `${matching.length} of ${rows.length} sentences match. This is worked out from the wording, so a few may be wrong.`
            : `None of these ${rows.length} sentences match. Choose “Any” to see them all.`}
        </p>
      )}
      <SentenceList
        key={`${filters.tense}:${filters.structure}`}
        rows={matching}
        language={language}
        words={[search]}
        forms={forms}
        speech={speech}
        onUse={onUse}
      />
    </>
  );
}
