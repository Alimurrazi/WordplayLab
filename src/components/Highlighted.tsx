import { highlight } from '../lib/forms';
import type { Language } from '../lib/languages';

interface Props {
  text: string;
  words: string[];
  language: Language;
  forms?: string[];
}

export function Highlighted({ text, words, language, forms }: Props) {
  let parts = [{ text, hit: false }];
  for (const word of words) {
    parts = parts.flatMap((part) => (part.hit ? [part] : highlight(part.text, word, language, forms)));
  }
  return parts.map((part, i) => (part.hit ? <mark key={i}>{part.text}</mark> : part.text));
}
