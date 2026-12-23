import { useState } from 'react';
import type { SavedSet } from '../lib/history';
import { LANGUAGES, type Language } from '../lib/languages';
import { voiceLabel, type Speech } from '../lib/speech';

interface Props {
  language: Language;
  history: SavedSet[];
  openId: number | null;
  onOpen: (set: SavedSet) => void;
  onClear: () => void;
  /** Set while cleared sets can still be brought back. */
  onUndoClear: (() => void) | null;
  speech: Speech;
}

export function Sidebar({ language, history, openId, onOpen, onClear, onUndoClear, speech }: Props) {
  const [menu, setMenu] = useState(false);
  const local = speech.voices.filter((v) => v.localService);
  const online = speech.voices.filter((v) => !v.localService);
  const options = (voices: SpeechSynthesisVoice[]) =>
    voices.map((v) => (
      <option key={v.voiceURI} value={v.voiceURI}>
        {voiceLabel(v)}
      </option>
    ));

  return (
    <aside className={`side${menu ? ' open' : ''}`}>
      <div className="brand">Wordplay Lab</div>
      <button type="button" className="btn menu" aria-expanded={menu} aria-controls="drawer" onClick={() => setMenu(!menu)}>
        Menu
      </button>
      <div className="drawer" id="drawer">
        <section className="recent">
          <div className="recent-head">
            <h2>Recent sets</h2>
            {history.length > 0 && (
              <button type="button" className="link clear" onClick={onClear} aria-label="Clear recent sets">
                Clear
              </button>
            )}
          </div>
          <div role="status">
            {onUndoClear && (
              <p className="undo none">
                Recent sets cleared.{' '}
                <button type="button" className="link" onClick={onUndoClear}>
                  Undo
                </button>
              </p>
            )}
          </div>
          {history.length ? (
            <ul>
              {history.map((set) => (
                <li key={set.id}>
                  <button
                    type="button"
                    aria-current={set.id === openId ? 'true' : undefined}
                    onClick={() => {
                      setMenu(false);
                      onOpen(set);
                    }}
                  >
                    {set.words.join(', ')}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            !onUndoClear && <p className="small none">Sets you make will appear here.</p>
          )}
        </section>
        <section className="settings" aria-label="Read-aloud settings">
          {speech.voice ? (
            <>
              <label>
                Voice
                <select value={speech.voice.voiceURI} onChange={(e) => speech.setVoice(e.target.value)}>
                  {local.length > 0 && <optgroup label="On this device">{options(local)}</optgroup>}
                  {online.length > 0 && <optgroup label="Online">{options(online)}</optgroup>}
                </select>
              </label>
              {!speech.voice.localService && (
                <p className="small none">This voice sends the sentence to your browser’s maker to be read.</p>
              )}
              <label>
                Speed
                <select value={speech.rate} onChange={(e) => speech.setRate(Number(e.target.value))}>
                  <option value={1}>Normal</option>
                  <option value={0.7}>Slow</option>
                </select>
              </label>
            </>
          ) : (
            <p className="small none">Read-aloud needs {language === 'en' ? 'an' : 'a'} {LANGUAGES[language].name} voice, and this device has none.</p>
          )}
        </section>
      </div>
    </aside>
  );
}
