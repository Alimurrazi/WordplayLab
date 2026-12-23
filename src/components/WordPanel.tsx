import { useEffect, useState } from 'react';
import { findIdiom } from '../lib/idioms';
import type { Language } from '../lib/languages';
import { levelsOf } from '../lib/levels';
import type { ReviewExample, SavedDetails, SavedWord } from '../lib/saved';
import { sortSenses } from '../lib/senses';
import type { Speech } from '../lib/speech';
import { useLookup } from '../lib/useLookup';
import { loadWordData, type WordData } from '../lib/wordData';
import type { Level } from '../lib/words';
import { lookUp } from '../api/dictionary';
import { ExampleList, type Filters } from './ExampleList';
import { WordCard } from './WordCard';

interface Props {
  language: Language;
  word: string;
  level: Level;
  speech: Speech;
  /** Whether word tabs are shown above. */
  tabbed: boolean;
  onUse: (sentence: string) => void;
  filters: Filters;
  onFilters: (filters: Filters) => void;
  /** Replaces a misspelled word in the set. */
  onCorrect: (word: string) => void;
  saved: SavedWord | undefined;
  onSave: (details: SavedDetails) => void;
  /** Adds what was still loading when the word was saved. */
  onComplete: (details: SavedDetails) => void;
  onWrite: () => void;
  onExplore: (word: string) => void;
}

export function WordPanel({ language, word, level, speech, tabbed, onUse, filters, onFilters, onCorrect, saved, onSave, onComplete, onWrite, onExplore }: Props) {
  const [data, setData] = useState<WordData | null>(null);
  const idiom = language === 'en' ? findIdiom(word) : undefined;
  const dictionary = useLookup(`dictionary:${language}:${word}`, () => lookUp(word, language));

  useEffect(() => {
    let current = true;
    loadWordData(language).then((d) => current && setData(d));
    return () => {
      current = false;
    };
  }, [language]);

  const [example, setExample] = useState<ReviewExample>();
  const entry = dictionary.state === 'ready' ? dictionary.data : null;
  const levels = data?.table ? levelsOf(data.table, word) : null;
  const meaning = idiom?.meaning ?? (data ? sortSenses(entry, levels)[0]?.definition : undefined);

  useEffect(() => {
    if (saved && ((!saved.meaning && meaning) || (!saved.example && example))) {
      onComplete({ meaning: saved.meaning ?? meaning, example: saved.example ?? example });
    }
  }, [saved, meaning, example]);

  return (
    <div id="word-panel" role={tabbed ? 'tabpanel' : 'region'} aria-label={word}>
      <WordCard
        language={language}
        word={word}
        idiom={idiom}
        data={data}
        dictionary={dictionary}
        speech={speech}
        saved={saved !== undefined}
        onSave={() => onSave({ meaning, example })}
        onCorrect={onCorrect}
        onWrite={onWrite}
        onExplore={onExplore}
      />
      <ExampleList
        language={language}
        word={word}
        level={level}
        idiom={idiom}
        data={data}
        dictionary={dictionary}
        speech={speech}
        filters={filters}
        onFilters={onFilters}
        onUse={onUse}
        onExample={setExample}
      />
    </div>
  );
}
