import { useCallback, useEffect, useState } from 'react';
import { ServiceError, type Problem } from '../api/http';

export type Lookup<T> =
  | { state: 'loading' }
  | { state: 'ready'; data: T }
  | { state: 'failed'; problem: Problem; retry: () => void };

/** Runs a lookup whenever its key changes. A null key waits. Late answers for an old key are ignored. */
export function useLookup<T>(key: string | null, load: () => Promise<T>): Lookup<T> {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ key: string; data?: T; problem?: Problem } | null>(null);
  const retry = useCallback(() => {
    setResult(null);
    setAttempt((n) => n + 1);
  }, []);

  useEffect(() => {
    if (key === null) return;
    let current = true;
    load().then(
      (data) => current && setResult({ key, data }),
      (error: unknown) => current && setResult({ key, problem: error instanceof ServiceError ? error.problem : 'down' }),
    );
    return () => {
      current = false;
    };
    // `load` is rebuilt on every render; `key` says when it really changes.
  }, [key, attempt]);

  if (key === null || result?.key !== key) return { state: 'loading' };
  if (result.problem) return { state: 'failed', problem: result.problem, retry };
  return { state: 'ready', data: result.data as T };
}
