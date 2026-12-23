import type { Speech } from '../lib/speech';

interface Props {
  speech: Speech;
  id: string;
  text: string;
  /** What is being read, for screen readers. */
  label: string;
  /** Show the word "Listen" beside the icon. */
  wide?: boolean;
  /** A person saying it, used instead of the device voice. */
  recording?: string;
}

export function ListenButton({ speech, id, text, label, wide, recording }: Props) {
  if (!speech.voice && !recording) return null;
  const on = speech.speaking === id;
  return (
    <button
      type="button"
      className={`${wide ? 'btn' : 'play'}${on ? ' on' : ''}`}
      aria-label={`${on ? 'Stop' : 'Listen'}: ${label}`}
      disabled={!text.trim()}
      onClick={() => speech.toggle(id, text, recording)}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d={on ? 'M6 6h12v12H6z' : 'M7 4.5v15l12-7.5z'} />
      </svg>
      {wide && (on ? 'Stop' : 'Listen')}
    </button>
  );
}
