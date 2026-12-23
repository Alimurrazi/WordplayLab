import type { Problem } from '../api/http';

const REASON: Record<Problem, string> = {
  offline: 'You’re offline. Connect to the internet, then try again.',
  busy: 'Too many lookups at once. Wait a minute, then try again.',
  down: 'The service isn’t answering. Everything else on this page still works.',
};

export function Failed({ what, problem, onRetry }: { what: string; problem: Problem; onRetry: () => void }) {
  return (
    <div className="msg" role="status">
      <p>{what}</p>
      <p>{REASON[problem]}</p>
      <button type="button" className="btn" onClick={onRetry}>
        Try again
      </button>
    </div>
  );
}

export function Loading({ what, lines }: { what: string; lines: number }) {
  return (
    <div role="status" aria-label={what}>
      {[72, 88, 60].slice(0, lines).map((width) => (
        <div className="skel" key={width} style={{ width: `${width}%` }} />
      ))}
    </div>
  );
}
