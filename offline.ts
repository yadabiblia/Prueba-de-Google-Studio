import { OfflineQueueItem } from '../types/setlist';

export const OFFLINE_KEYS = {
  lastUid: 'setlist_last_uid',
  liveRole: 'setlist_live_role',
  liveRoom: 'setlist_live_room',
  chordColor: 'onstage_chord_color',
  onlyLyrics: 'onstage_only_lyrics',
  globalSongs: 'setlist_offline_global_songs',
  customSongs: (uid: string) => `setlist_offline_custom_songs_${uid || 'default'}`,
  events: (uid: string) => `setlist_offline_events_${uid || 'default'}`,
  annotations: (uid: string, songId: string) =>
    `setlist_offline_annotations_${uid || 'default'}_${songId}`,
  queue: (uid: string) => `setlist_offline_queue_${uid || 'default'}`,
};

export function saveOfflineSnapshot(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    console.warn('No se pudo guardar respaldo local:', e);
  }
}

export function loadOfflineSnapshot<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function getPendingQueue(uid: string | null | undefined): OfflineQueueItem[] {
  if (!uid) return [];
  return loadOfflineSnapshot<OfflineQueueItem[]>(OFFLINE_KEYS.queue(uid), []);
}

export function enqueueOfflineAction(
  uid: string | null | undefined,
  action: Omit<OfflineQueueItem, 'queuedAt'>
): number {
  if (!uid) return 0;
  const queue = getPendingQueue(uid);
  queue.push({ ...action, queuedAt: Date.now() });
  saveOfflineSnapshot(OFFLINE_KEYS.queue(uid), queue);
  return queue.length;
}
