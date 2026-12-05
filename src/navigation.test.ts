import { describe, expect, it } from 'vitest';
import { createNavigation, type Route } from './navigation';

function browserHistory(initial: unknown = null) {
  const entries: unknown[] = [initial];
  let index = 0;
  const events = new EventTarget();
  const go = (delta: number) => {
    const next = index + delta;
    if (next < 0 || next >= entries.length) return;
    index = next;
    events.dispatchEvent(new Event('popstate'));
  };
  const browser = {
    history: {
      get state() { return entries[index]; },
      pushState: (state: unknown) => {
        entries.splice(index + 1);
        entries.push(state);
        index++;
      },
      replaceState: (state: unknown) => { entries[index] = state; },
      back: () => go(-1),
    },
    addEventListener: events.addEventListener.bind(events),
    removeEventListener: events.removeEventListener.bind(events),
  };
  return { browser, entries, go };
}

describe('native back navigation', () => {
  it('returns from exercise details to the list and restores details on forward', () => {
    const { browser, entries, go } = browserHistory({ otherState: 'preserved' });
    const changes: Route[] = [];
    const nav = createNavigation(browser, (route) => changes.push(route));
    const stop = nav.start();
    nav.selectTab('exercise');
    nav.openExercise('walk');
    nav.openExercise('walk');
    expect(entries).toHaveLength(2);
    expect(browser.history.state).toMatchObject({ otherState: 'preserved' });
    go(-1);
    expect(changes.at(-1)).toEqual({ tab: 'exercise', exerciseId: null });
    go(1);
    expect(changes.at(-1)).toEqual({ tab: 'exercise', exerciseId: 'walk' });
    nav.back();
    expect(changes.at(-1)).toEqual({ tab: 'exercise', exerciseId: null });
    stop();
  });

  it('restores the submenu after reload and removes its listener on unmount', () => {
    const { browser, go } = browserHistory();
    const nav = createNavigation(browser, () => {});
    const stop = nav.start();
    nav.selectTab('exercise');
    nav.openExercise('walk');
    stop();
    const changes: Route[] = [];
    const reloaded = createNavigation(browser, (route) => changes.push(route));
    expect(reloaded.initial).toEqual({ tab: 'exercise', exerciseId: 'walk' });
    const stopReloaded = reloaded.start();
    go(-1);
    expect(changes).toEqual([{ tab: 'exercise', exerciseId: null }]);
    stopReloaded();
    go(1);
    expect(changes).toHaveLength(1);
  });

  it('handles switching tabs from a detail without restoring it under the wrong tab', () => {
    const { browser, entries, go } = browserHistory();
    const changes: Route[] = [];
    const nav = createNavigation(browser, (route) => changes.push(route));
    const stop = nav.start();
    nav.selectTab('exercise');
    nav.openExercise('walk');
    nav.selectTab('exercise');
    expect(changes.at(-1)?.exerciseId).toBe('walk');
    nav.selectTab('sleep');
    expect(changes.at(-1)).toEqual({ tab: 'sleep', exerciseId: null });
    expect(entries).toHaveLength(2);
    go(-1);
    expect(changes.at(-1)).toEqual({ tab: 'exercise', exerciseId: null });
    stop();
  });

  it('returns from ring settings or the Today sleep shortcut to their parent', () => {
    for (const tab of ['ring', 'sleep'] as const) {
      const { browser } = browserHistory();
      const changes: Route[] = [];
      const nav = createNavigation(browser, (route) => changes.push(route));
      const stop = nav.start();
      nav.openTab(tab);
      nav.back();
      expect(changes.at(-1)).toEqual({ tab: 'today', exerciseId: null });
      stop();
    }
  });
});
