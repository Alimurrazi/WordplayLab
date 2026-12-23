import { useRef } from 'react';

interface Props {
  words: string[];
  selected: string;
  onSelect: (word: string) => void;
}

export function WordTabs({ words, selected, onSelect }: Props) {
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
        const next = (words.indexOf(selected) + step + words.length) % words.length;
        onSelect(words[next]!);
        (list.current?.children[next] as HTMLElement).focus();
      }}
    >
      {words.map((word) => (
        <button
          key={word}
          type="button"
          role="tab"
          aria-selected={word === selected}
          aria-controls="word-panel"
          tabIndex={word === selected ? 0 : -1}
          onClick={() => onSelect(word)}
        >
          {word}
        </button>
      ))}
    </div>
  );
}
