import { useState } from 'react';
import type { SavedSet } from '../lib/history';

interface Props {
  history: SavedSet[];
  openId: number | null;
  onOpen: (set: SavedSet) => void;
  onClear: () => void;
  /** Set while cleared sets can still be brought back. */
  onUndoClear: (() => void) | null;
}

export function Sidebar({ history, openId, onOpen, onClear, onUndoClear }: Props) {
  const [menu, setMenu] = useState(false);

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
      </div>
    </aside>
  );
}
