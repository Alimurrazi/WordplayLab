import { useState } from 'react';
import type { SavedSet } from '../lib/history';
import { Icon } from './Icon';
import { isDue, type SavedWord } from '../lib/saved';

interface Props {
  saved: SavedWord[];
  onOpenSaved: (word: string) => void;
  onReview: () => void;
  /** Hides the word lists, which would show the answers. */
  reviewing: boolean;
  history: SavedSet[];
  openId: number | null;
  onOpen: (set: SavedSet) => void;
  onClear: () => void;
  /** Set while cleared sets can still be brought back. */
  onUndoClear: (() => void) | null;
}

export function Sidebar({ saved, onOpenSaved, onReview, reviewing, history, openId, onOpen, onClear, onUndoClear }: Props) {
  const [menu, setMenu] = useState(false);
  const due = saved.filter((s) => isDue(s)).length;

  if (reviewing) {
    return (
      <aside className="side">
        <div className="brand">Wordplay Lab</div>
      </aside>
    );
  }

  return (
    <aside className={`side${menu ? ' open' : ''}`}>
      <div className="brand">Wordplay Lab</div>
      <button type="button" className="btn menu" aria-expanded={menu} aria-controls="drawer" onClick={() => setMenu(!menu)}>
        Menu
      </button>
      <div className="drawer" id="drawer">
        <section className="recent" aria-label="Saved words">
          <div className="recent-head">
            <h2>Saved words</h2>
          </div>
          {due > 0 && (
            <button
              type="button"
              className="btn due"
              onClick={() => {
                setMenu(false);
                onReview();
              }}
            >
              Review {due} {due === 1 ? 'word' : 'words'}
            </button>
          )}
          {saved.length > 0 && due === 0 && <p className="small none">Nothing to review today.</p>}
          {saved.length ? (
            <ul>
              {saved.map((s) => (
                <li key={s.word}>
                  <button
                    type="button"
                    lang={s.language}
                    onClick={() => {
                      setMenu(false);
                      onOpenSaved(s.word);
                    }}
                  >
                    {s.word}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="small none">Choose <Icon name="star" /> beside a word to practise it later.</p>
          )}
        </section>
        <section className="recent" aria-label="Recent sets">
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
      </div>
    </aside>
  );
}
