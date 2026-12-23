import { highlight } from '../lib/forms';
import type { Language } from '../lib/languages';

interface Props {
  text: string;
  word: string;
  language: Language;
  forms?: string[];
}

export function Highlighted({ text, word, language, forms }: Props) {
  return highlight(text, word, language, forms).map((part, i) => (part.hit ? <mark key={i}>{part.text}</mark> : part.text));
}
