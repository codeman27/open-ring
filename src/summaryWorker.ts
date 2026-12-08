import { eventsByTag, setKv, syncState } from './db';
import { RingClock, SUMMARY_TAGS, summarize } from './timeline';

self.onmessage = async (e: MessageEvent<{ serial: string }>) => {
  const { serial } = e.data;
  try {
    const [events, sync] = await Promise.all([eventsByTag(serial, SUMMARY_TAGS), syncState(serial)]);
    const summary = summarize(events, RingClock.fromEvents(events, sync));
    let cacheError: string | null = null;
    try {
      await setKv(`summary:${serial}`, summary);
    } catch (err) {
      cacheError = String(err);
    }
    self.postMessage({ summary, sync, cacheError });
  } catch (err) {
    self.postMessage({ error: String(err) });
  }
};
