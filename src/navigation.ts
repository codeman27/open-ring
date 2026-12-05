import { useLayoutEffect, useState } from 'preact/hooks';

export type Tab = 'today' | 'sleep' | 'exercise' | 'trends' | 'ring';
export interface Route {
  tab: Tab;
  exerciseId: string | null;
}

interface NavigationBrowser {
  history: Pick<History, 'state' | 'pushState' | 'replaceState' | 'back'>;
  addEventListener: (type: string, listener: EventListener) => void;
  removeEventListener: (type: string, listener: EventListener) => void;
}

function readRoute(state: unknown): Route {
  if (state && typeof state === 'object' && 'openRingNavigation' in state) {
    const route = state.openRingNavigation;
    if (route && typeof route === 'object' && 'tab' in route && 'exerciseId' in route) {
      const { tab, exerciseId } = route;
      if (
        (tab === 'today' || tab === 'sleep' || tab === 'exercise' || tab === 'trends' || tab === 'ring') &&
        (exerciseId === null || (tab === 'exercise' && typeof exerciseId === 'string'))
      ) return { tab, exerciseId };
    }
  }
  return { tab: 'today', exerciseId: null };
}

export function createNavigation(browser: NavigationBrowser, onChange: (route: Route) => void) {
  let route = readRoute(browser.history.state);
  const stateFor = (next: Route) => ({
    ...(browser.history.state && typeof browser.history.state === 'object' ? browser.history.state : {}),
    openRingNavigation: next,
  });
  const navigate = (next: Route, replace = false) => {
    if (next.tab === route.tab && next.exerciseId === route.exerciseId) return;
    if (replace) browser.history.replaceState(stateFor(next), '');
    else browser.history.pushState(stateFor(next), '');
    route = next;
    onChange(route);
  };
  const onPopState = () => {
    route = readRoute(browser.history.state);
    onChange(route);
  };
  return {
    initial: route,
    start: () => {
      browser.history.replaceState(stateFor(route), '');
      browser.addEventListener('popstate', onPopState);
      return () => browser.removeEventListener('popstate', onPopState);
    },
    selectTab: (tab: Tab) => {
      if (tab !== route.tab) navigate({ tab, exerciseId: null }, true);
    },
    openTab: (tab: Tab) => navigate({ tab, exerciseId: null }),
    openExercise: (exerciseId: string) => navigate({ tab: 'exercise', exerciseId }),
    back: () => browser.history.back(),
  };
}

export function useNavigation() {
  const [route, setRoute] = useState(() => readRoute(window.history.state));
  const [navigation] = useState(() => createNavigation(window, setRoute));
  useLayoutEffect(() => navigation.start(), [navigation]);
  return { route, ...navigation };
}
