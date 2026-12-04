export type InitialLoadGate = 'loading' | 'error' | 'ready';

export function initialLoadGate(initialLoading: boolean, initialError: string | null): InitialLoadGate {
  if (initialLoading) return 'loading';
  if (initialError) return 'error';
  return 'ready';
}

export function refreshOutcome(
  activeRingError: string | null,
  dbError: string | null,
  initialLoad: boolean,
): { initialError: string | null; error: string | null } {
  const err = activeRingError ?? dbError;
  if (!err) return { initialError: null, error: null };
  return { initialError: initialLoad ? err : null, error: err };
}
