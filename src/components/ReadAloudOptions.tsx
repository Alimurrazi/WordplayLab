import { useEffect, useRef, useState } from 'react';
import { LANGUAGES, type Language } from '../lib/languages';
import { voiceLabel, type Speech } from '../lib/speech';

/** A "Slow" switch and a small panel for choosing the voice, shown beside the word. */
export function ReadAloudOptions({ language, speech, recorded }: { language: Language; speech: Speech; recorded: boolean }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);

  const local = speech.voices.filter((v) => v.localService);
  const online = speech.voices.filter((v) => !v.localService);
  const options = (voices: SpeechSynthesisVoice[]) =>
    voices.map((v) => (
      <option key={v.voiceURI} value={v.voiceURI}>
        {voiceLabel(v)}
      </option>
    ));
  const slow = speech.rate !== 1;

  return (
    <div
      className="aloud"
      ref={root}
      onKeyDown={(e) => {
        if (e.key !== 'Escape' || !open) return;
        setOpen(false);
        button.current?.focus();
      }}
    >
      {(speech.voice || recorded) && (
        <button type="button" className="btn toggle" aria-pressed={slow} onClick={() => speech.setRate(slow ? 1 : 0.7)}>
          Slow
        </button>
      )}
      <button ref={button} type="button" className="btn" aria-expanded={open} aria-controls="voice-panel" onClick={() => setOpen(!open)}>
        {!speech.voice ? 'No voice' : speech.voice.localService ? 'Voice' : 'Online voice'}
      </button>
      {open && (
        <div className="popover" id="voice-panel">
          {speech.voice ? (
            <>
              <label>
                Voice
                <select autoFocus value={speech.voice.voiceURI} onChange={(e) => speech.setVoice(e.target.value)}>
                  {local.length > 0 && <optgroup label="On this device">{options(local)}</optgroup>}
                  {online.length > 0 && <optgroup label="Online">{options(online)}</optgroup>}
                </select>
              </label>
              <p className="small">
                {speech.voice.localService
                  ? 'This voice works on your device. Nothing is sent.'
                  : 'This voice sends the sentence to your browser’s maker to be read.'}
              </p>
            </>
          ) : (
            <p>
              Reading sentences aloud needs {language === 'en' ? 'an' : 'a'} {LANGUAGES[language].name} voice, and this
              device has none.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
