const PREFIX = 'wordplay-cache:';
const WEEK = 7 * 24 * 60 * 60 * 1000;
const MAX_ENTRIES = 120;
const running = new Map<string, Promise<unknown>>();

interface Entry<T> {
  at: number;
  value: T;
}

function read<T>(key: string): Entry<T> | null {
  try {
    const entry = JSON.parse(localStorage.getItem(PREFIX + key) ?? 'null') as Entry<T> | null;
    return entry && Date.now() - entry.at < WEEK ? entry : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown) {
  try {
    const keys = Object.keys(localStorage).filter((k) => k.startsWith(PREFIX));
    if (keys.length >= MAX_ENTRIES) {
      const age = (k: string) => Number(/"at":(\d+)/.exec(localStorage.getItem(k) ?? '')?.[1] ?? 0);
      keys.sort((a, b) => age(a) - age(b)).slice(0, 30).forEach((k) => localStorage.removeItem(k));
    }
    localStorage.setItem(PREFIX + key, JSON.stringify({ at: Date.now(), value }));
  } catch {
    // Storage is full or blocked: the lookup is simply repeated next time.
  }
}

/** Remembers answers for a week and never sends the same request twice at once. Errors are not kept. */
export function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  const hit = read<T>(key);
  if (hit) return Promise.resolve(hit.value);
  const existing = running.get(key) as Promise<T> | undefined;
  if (existing) return existing;
  const promise = load()
    .then((value) => {
      write(key, value);
      return value;
    })
    .finally(() => running.delete(key));
  running.set(key, promise);
  return promise;
}
