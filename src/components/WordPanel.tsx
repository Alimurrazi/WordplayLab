import { useEffect, useState } from 'react';
import { findIdiom } from '../lib/idioms';
import type { Language } from '../lib/languages';
import type { Speech } from '../lib/speech';
import { useLookup } from '../lib/useLookup';
import { loadWordData, type WordData } from '../lib/wordData';
import type { Level } from '../lib/words';
import { lookUp } from '../api/dictionary';
import { ExampleList } from './ExampleList';
import { WordCard } from './WordCard';

interface Props {
  language: Language;
  word: string;
  level: Level;
  speech: Speech;
  /** Whether word tabs are shown above. */
  tabbed: boolean;
  onUse: (sentence: string) => void;
  onWrite: () => void;
  onExplore: (word: string) => void;
}

export function WordPanel({ language, word, level, speech, tabbed, onUse, onWrite, onExplore }: Props) {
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

  return (
    <div id="word-panel" role={tabbed ? 'tabpanel' : 'region'} aria-label={word}>
      <WordCard
        language={language}
        word={word}
        idiom={idiom}
        data={data}
        dictionary={dictionary}
        speech={speech}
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
        onUse={onUse}
      />
    </div>
  );
}
