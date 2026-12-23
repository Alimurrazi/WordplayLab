import { useRef } from 'react';

interface Props {
  words: string[];
  selected: string;
  onSelect: (word: string) => void;
}

/** Not a word anyone can type, because words are trimmed. */
export const TOGETHER = ' together ';

export function WordTabs({ words, selected, onSelect }: Props) {
  const tabs = [...words, TOGETHER];
  const list = useRef<HTMLDivElement>(null);
  return (
    <div
      className="tabs"
      role="tablist"
      aria-label="Your words"
      ref={list}
      onKeyDown={(e) => {
        const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
        if (!step) return;
        const next = (tabs.indexOf(selected) + step + tabs.length) % tabs.length;
        onSelect(tabs[next]!);
        (list.current?.children[next] as HTMLElement).focus();
      }}
    >
      {tabs.map((word) => (
        <button
          key={word}
          type="button"
          role="tab"
          aria-selected={word === selected}
          aria-controls="word-panel"
          tabIndex={word === selected ? 0 : -1}
          onClick={() => onSelect(word)}
        >
          {word === TOGETHER ? 'All together' : word}
        </button>
      ))}
    </div>
  );
}
