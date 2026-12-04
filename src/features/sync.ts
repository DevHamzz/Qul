import { applyRemote, localSyncState, markSessionsSynced, type RemoteBundle } from '@/data/userDb';
import { pendingPush, pickRemote } from '@/logic/syncMerge';
import { usePrefs } from '@/state/prefs';
import { authed } from './api';

const BATCH = 500; // server accepts at most 500 rows per list per request

/**
 * Syncs bookmarks, collections, notes (reflections), vocabulary, memorisation and reading/listening history.
 * Edits are last-write-wins per row; sessions are append-only. Rows the server rejects stay on this device.
 */
export async function syncNow() {
  const started = Date.now();
  const { lastSyncAt, lastPullAt } = usePrefs.getState();
  const local = await localSyncState();

  const edits = {
    collections: pendingPush(local.collections, lastSyncAt),
    bookmarks: pendingPush(local.bookmarks, lastSyncAt),
    notes: pendingPush(local.notes, lastSyncAt),
    vocab: pendingPush(local.vocab, lastSyncAt).map(({ id: _id, ...v }) => v),
    memorisation: pendingPush(local.memorisation, lastSyncAt).map(({ id: _id, ...m }) => m),
  };
  const sessions = { readingSessions: local.readingSessions, listeningSessions: local.listeningSessions };

  // Send in batches of BATCH rows per list.
  const rounds = Math.max(...[...Object.values(edits), ...Object.values(sessions)].map((l) => Math.ceil(l.length / BATCH)), 1);
  const empty = { collections: [], bookmarks: [], notes: [], vocab: [], memorisation: [], readingSessions: [], listeningSessions: [] };
  const rejected = new Set<string>();
  for (let i = 0; i < rounds; i++) {
    const body: Record<string, unknown[]> = { ...empty };
    for (const [k, v] of Object.entries({ ...edits, ...sessions })) body[k] = v.slice(i * BATCH, (i + 1) * BATCH);
    const res = (await authed('/sync/push', { method: 'POST', body: JSON.stringify(body) })) as { rejected: string[] };
    res.rejected.forEach((r) => rejected.add(r));
  }
  await markSessionsSynced(
    local.readingSessions.filter((s) => !rejected.has(s.id)).map((s) => s.id),
    local.listeningSessions.filter((s) => !rejected.has(s.id)).map((s) => s.id),
  );

  const pulled = (await authed(`/sync/pull?since=${lastPullAt}`)) as RemoteBundle & { serverTime: number };
  const remoteVocab = pulled.vocab.map((v) => ({ ...v, id: v.wordKey }));
  const remoteMem = pulled.memorisation.map((m) => ({ ...m, id: `${m.surahId}:${m.ayahNumber}` }));
  await applyRemote({
    collections: pickRemote(local.collections, pulled.collections),
    bookmarks: pickRemote(local.bookmarks, pulled.bookmarks),
    notes: pickRemote(local.notes, pulled.notes),
    vocab: pickRemote(local.vocab, remoteVocab),
    memorisation: pickRemote(local.memorisation, remoteMem),
    readingSessions: pulled.readingSessions, // INSERT OR IGNORE makes this idempotent
    listeningSessions: pulled.listeningSessions,
  });
  usePrefs.getState().update({ lastSyncAt: started, lastPullAt: pulled.serverTime });
  const pushed = Object.values(edits).reduce((a, l) => a + l.length, 0) + local.readingSessions.length + local.listeningSessions.length;
  return { pushed, rejected: rejected.size };
}
