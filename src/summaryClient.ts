import { eventsByTag, syncState, type SyncState } from './db';
import { RingClock, SUMMARY_TAGS, summarize, type Summary } from './timeline';

export function loadSummaryOffThread(serial: string): Promise<{ summary: Summary; sync: SyncState }> {
  const onMain = async () => {
    const [events, sync] = await Promise.all([eventsByTag(serial, SUMMARY_TAGS), syncState(serial)]);
    return { summary: summarize(events, RingClock.fromEvents(events, sync)), sync };
  };
  if (typeof Worker === 'undefined') return onMain();
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./summaryWorker.ts', import.meta.url), { type: 'module' });
    const fail = () => {
      worker.terminate();
      onMain().then(resolve, reject);
    };
    worker.onerror = fail;
    worker.onmessageerror = fail;
    worker.onmessage = (e: MessageEvent<{ summary?: Summary; sync?: SyncState; error?: string }>) => {
      worker.terminate();
      const { summary, sync, error } = e.data;
      if (error !== undefined || summary === undefined || sync === undefined) {
        reject(new Error(error ?? 'Summary worker returned an invalid response'));
      } else {
        resolve({ summary, sync });
      }
    };
    worker.postMessage({ serial });
  });
}
