export type Problem = 'offline' | 'busy' | 'down';

export class ServiceError extends Error {
  constructor(readonly problem: Problem) {
    super(problem);
  }
}

/** Returns null for "not found". Throws ServiceError for everything else that goes wrong. */
export async function getJson<T>(url: string, timeoutMs = 12_000): Promise<T | null> {
  let response: Response;
  try {
    response = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
    if (response.ok) return (await response.json()) as T;
  } catch {
    throw new ServiceError(navigator.onLine === false ? 'offline' : 'down');
  }
  if (response.status === 404) return null;
  throw new ServiceError(response.status === 429 ? 'busy' : 'down');
}
