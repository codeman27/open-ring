import { describe, expect, it } from 'vitest';
import { initialLoadGate, refreshOutcome } from './loadState';

describe('initialLoadGate', () => {
  it('shows loading while the initial load is in flight', () => {
    expect(initialLoadGate(true, null)).toBe('loading');
    expect(initialLoadGate(true, 'boom')).toBe('loading');
  });

  it('shows the error state when the initial load failed', () => {
    expect(initialLoadGate(false, 'boom')).toBe('error');
  });

  it('shows ready when the initial load succeeded', () => {
    expect(initialLoadGate(false, null)).toBe('ready');
  });
});

describe('refreshOutcome', () => {
  it('returns no error when the refresh succeeds', () => {
    expect(refreshOutcome(null, null, true)).toEqual({ initialError: null, error: null });
  });

  it('surfaces an activeRing failure as an initial error on first load', () => {
    expect(refreshOutcome('no ring', null, true)).toEqual({ initialError: 'no ring', error: 'no ring' });
  });

  it('surfaces a later DB failure as a visible error but not an initial error', () => {
    expect(refreshOutcome(null, 'db down', true)).toEqual({ initialError: 'db down', error: 'db down' });
    expect(refreshOutcome(null, 'db down', false)).toEqual({ initialError: null, error: 'db down' });
  });

  it('keeps existing data visible on subsequent refresh errors (no initial error)', () => {
    expect(refreshOutcome('no ring', null, false)).toEqual({ initialError: null, error: 'no ring' });
  });
});
