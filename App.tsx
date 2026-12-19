import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { AuthView } from './components/AuthView';
import { EventModal } from './components/EventModal';
import { HomeView } from './components/HomeView';
import { ReaderView } from './components/ReaderView';
import { SongEditorModal } from './components/SongEditorModal';
import { ConfirmDialog, ToastContainer } from './components/ToastConfirm';
import { auth, db, googleProvider } from './lib/firebase';
import { parseChordProInput } from './lib/music';
import {
  enqueueOfflineAction,
  getPendingQueue,
  loadOfflineSnapshot,
  OFFLINE_KEYS,
  saveOfflineSnapshot,
} from './lib/offline';
import {
  AppUser,
  BandData,
  BandEvent,
  ConfirmState,
  EventSource,
  EventsScope,
  HomeTab,
  LiveRole,
  LiveRoomState,
  ReaderSettings,
  Song,
  ToastMessage,
} from './types/setlist';

function resolveSectionId(
  song: Song | null,
  sectionId?: string | null,
  sectionCode?: string | null,
  sectionIndex?: number | null
): string | null {
  const sections = song?.sections || [];
  if (sections.length === 0) return sectionId || null;

  if (sectionId) {
    const exact = sections.find((s, i) => (s.id || `sec-${i}-${s.code || 'S'}`) === sectionId);
    if (exact) return exact.id;
    const match = sectionId.match(/sec-(\d+)/);
    if (match) {
      const idx = parseInt(match[1], 10);
      if (sections[idx]) return sections[idx].id || `sec-${idx}-${sections[idx].code || 'S'}`;
    }
  }

  if (typeof sectionIndex === 'number' && sectionIndex >= 0 && sections[sectionIndex]) {
    return sections[sectionIndex].id || `sec-${sectionIndex}-${sections[sectionIndex].code || 'S'}`;
  }

  if (sectionCode) {
    const upper = sectionCode.trim().toUpperCase();
    const idx = sections.findIndex((s) => (s.code || '').toUpperCase() === upper);
    if (idx !== -1) return sections[idx].id || `sec-${idx}-${sections[idx].code || 'S'}`;
  }

  return sections[0].id || `sec-0-${sections[0].code || 'S'}`;
}

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<AppUser | null>(null);

  const [globalSongs, setGlobalSongs] = useState<Song[]>([]);
  const [userCustomSongs, setUserCustomSongs] = useState<Record<string, Omit<Song, 'id'>>>({});
  const [userEvents, setUserEvents] = useState<Record<string, BandEvent>>({});
  const [bandData, setBandData] = useState<BandData | null>(null);
  const [bandPublishedEvents, setBandPublishedEvents] = useState<Record<string, BandEvent>>({});

  const [homeTab, setHomeTab] = useState<HomeTab>('songs');
  const [eventsScope, setEventsScope] = useState<EventsScope>('all');
  const [currentSongId, setCurrentSongId] = useState<string | null>(null);
  const [activeEventPlaylist, setActiveEventPlaylist] = useState<string[] | null>(null);
  const [activeEventIndex, setActiveEventIndex] = useState(0);

  // Live sync state
  const [liveRole, setLiveRole] = useState<LiveRole>(
    () => (localStorage.getItem(OFFLINE_KEYS.liveRole) as LiveRole) || 'off'
  );
  const [liveRoomCode, setLiveRoomCode] = useState<string>(
    () => localStorage.getItem(OFFLINE_KEYS.liveRoom) || ''
  );
  const [activeSectionId, setActiveSectionId] = useState<string | null>(null);
  const [activeSectionCode, setActiveSectionCode] = useState<string | null>(null);
  const [activeSectionIndex, setActiveSectionIndex] = useState<number | null>(null);
  const [remoteScrollTrigger, setRemoteScrollTrigger] = useState(0);
  const [isApplyingRemoteSync, setIsApplyingRemoteSync] = useState(false);
  const lastHandledScrollStampRef = useRef(0);

  // Reader settings
  const [readerSettings, setReaderSettings] = useState<ReaderSettings>(() => ({
    onlyLyrics: localStorage.getItem(OFFLINE_KEYS.onlyLyrics) === 'true',
    chordColor: localStorage.getItem(OFFLINE_KEYS.chordColor) || '#ffffff',
    textSize: 'size-lg',
    lyricWeight: 'normal',
    chordWeight: 'bold',
  }));

  // Modals
  const [songModalOpen, setSongModalOpen] = useState(false);
  const [editingSong, setEditingSong] = useState<Song | null>(null);
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<BandEvent | null>(null);
  const [editingEventSource, setEditingEventSource] = useState<EventSource>('personal');

  // Feedback UI (replaces window.alert / window.confirm)
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);
  const toastIdRef = useRef(0);

  // Network badge
  const [networkStatusText, setNetworkStatusText] = useState('EN LÍNEA');
  const [networkStatusTone, setNetworkStatusTone] = useState<
    'online' | 'offline' | 'syncing' | 'pending'
  >('online');

  // Refs for latest state inside Firestore snapshot callbacks
  const userRef = useRef<AppUser | null>(null);
  const effectiveSongsRef = useRef<Song[]>([]);
  const currentSongIdRef = useRef<string | null>(null);
  const activeEventPlaylistRef = useRef<string[] | null>(null);
  const activeEventIndexRef = useRef(0);
  const activeSectionIdRef = useRef<string | null>(null);
  const liveRoleRef = useRef<LiveRole>(liveRole);
  const liveRoomCodeRef = useRef<string>(liveRoomCode);
  const bandUnsubRef = useRef<(() => void) | null>(null);
  const bandEventsUnsubRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    userRef.current = user;
  }, [user]);
  useEffect(() => {
    currentSongIdRef.current = currentSongId;
  }, [currentSongId]);
  useEffect(() => {
    activeEventPlaylistRef.current = activeEventPlaylist;
  }, [activeEventPlaylist]);
  useEffect(() => {
    activeEventIndexRef.current = activeEventIndex;
  }, [activeEventIndex]);
  useEffect(() => {
    activeSectionIdRef.current = activeSectionId;
  }, [activeSectionId]);
  useEffect(() => {
    liveRoleRef.current = liveRole;
  }, [liveRole]);
  useEffect(() => {
    liveRoomCodeRef.current = liveRoomCode;
  }, [liveRoomCode]);

  // Apply chord color CSS variable
  useEffect(() => {
    document.documentElement.style.setProperty('--chord-color', readerSettings.chordColor);
    localStorage.setItem(OFFLINE_KEYS.chordColor, readerSettings.chordColor);
    localStorage.setItem(OFFLINE_KEYS.onlyLyrics, String(readerSettings.onlyLyrics));
  }, [readerSettings.chordColor, readerSettings.onlyLyrics]);

  const notify = useCallback(
    (text: string, tone: 'info' | 'success' | 'error' = 'info') => {
      const id = ++toastIdRef.current;
      setToasts((prev) => [...prev, { id, text, tone }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4000);
    },
    []
  );

  const askConfirm = useCallback(
    (
      title: string,
      message: string,
      onConfirm: () => void,
      danger = false,
      confirmLabel?: string
    ) => {
      setConfirmState({ title, message, onConfirm, danger, confirmLabel });
    },
    []
  );

  const effectiveSongs = useMemo<Song[]>(() => {
    const baseSongs = globalSongs.map((song) => {
      const custom = userCustomSongs[song.id];
      if (custom) {
        return { ...song, ...custom, id: song.id, isCustomized: true };
      }
      return { ...song, isCustomized: false };
    });

    const extraCustom = Object.entries(userCustomSongs)
      .filter(([id]) => !globalSongs.some((g) => g.id === id))
      .map(([id, data]) => ({ ...data, id, isCustomized: true }));

    return [...baseSongs, ...extraCustom];
  }, [globalSongs, userCustomSongs]);

  useEffect(() => {
    effectiveSongsRef.current = effectiveSongs;
  }, [effectiveSongs]);

  const currentSong = useMemo(
    () => (currentSongId ? effectiveSongs.find((s) => s.id === currentSongId) || null : null),
    [currentSongId, effectiveSongs]
  );

  const isCurrentUserBandLeader = useMemo(() => {
    if (!user || !bandData) return false;
    if (bandData.leaderUid === user.uid) return true;
    return bandData.members?.[user.uid]?.role === 'leader';
  }, [user, bandData]);

  const updateNetworkBadge = useCallback((extraText = '') => {
    const online = navigator.onLine;
    const uid = userRef.current?.uid || localStorage.getItem(OFFLINE_KEYS.lastUid);
    const pendingCount = uid ? getPendingQueue(uid).length : 0;

    if (!online) {
      setNetworkStatusText(
        pendingCount > 0 ? `SIN CONEXIÓN (${pendingCount} pend.)` : 'SIN CONEXIÓN'
      );
      setNetworkStatusTone('offline');
    } else if (extraText) {
      setNetworkStatusText(extraText);
      setNetworkStatusTone('syncing');
    } else if (pendingCount > 0) {
      setNetworkStatusText(`EN LÍNEA (${pendingCount} pend.)`);
      setNetworkStatusTone('pending');
    } else {
      setNetworkStatusText('EN LÍNEA');
      setNetworkStatusTone('online');
    }
  }, []);

  const hydrateFromLocalSnapshots = useCallback((uid?: string | null) => {
    const cachedGlobal = loadOfflineSnapshot<Song[] | null>(OFFLINE_KEYS.globalSongs, null);
    if (Array.isArray(cachedGlobal) && cachedGlobal.length > 0) {
      setGlobalSongs(cachedGlobal);
    }
    const targetUid = uid || userRef.current?.uid || localStorage.getItem(OFFLINE_KEYS.lastUid);
    if (!targetUid) return;

    const cachedCustom = loadOfflineSnapshot<Record<string, Omit<Song, 'id'>> | null>(
      OFFLINE_KEYS.customSongs(targetUid),
      null
    );
    if (cachedCustom && typeof cachedCustom === 'object') {
      setUserCustomSongs((prev) => ({ ...cachedCustom, ...prev }));
    }

    const cachedEvents = loadOfflineSnapshot<Record<string, BandEvent> | null>(
      OFFLINE_KEYS.events(targetUid),
      null
    );
    if (cachedEvents && typeof cachedEvents === 'object') {
      setUserEvents((prev) => ({ ...cachedEvents, ...prev }));
    }
  }, []);

  const flushOfflineQueue = useCallback(async () => {
    const activeUser = userRef.current;
    if (!activeUser || activeUser.isOfflineLocal || !navigator.onLine) return;
    const uid = activeUser.uid;
    const queue = getPendingQueue(uid);
    if (queue.length === 0) {
      updateNetworkBadge();
      return;
    }

    updateNetworkBadge('SINCRONIZANDO...');
    const remaining = [];

    for (const item of queue) {
      try {
        if (item.type === 'custom_song' && item.docId && item.payload) {
          await setDoc(doc(db, 'users', uid, 'custom_songs', item.docId), item.payload);
        } else if (item.type === 'global_song_update' && item.docId && item.payload) {
          await updateDoc(doc(db, 'songs', item.docId), item.payload);
        } else if (item.type === 'global_song_add' && item.payload) {
          await addDoc(collection(db, 'songs'), item.payload);
        } else if (item.type === 'event_set' && item.docId && item.payload) {
          await setDoc(doc(db, 'users', uid, 'events', item.docId), item.payload);
        } else if (item.type === 'event_add' && item.payload) {
          await addDoc(collection(db, 'users', uid, 'events'), item.payload);
        } else if (item.type === 'annotation' && item.docId && item.imageData) {
          await setDoc(doc(db, 'users', uid, 'annotations', item.docId), {
            imageData: item.imageData,
            updatedAt: serverTimestamp(),
          });
        }
      } catch {
        remaining.push(item);
      }
    }

    saveOfflineSnapshot(OFFLINE_KEYS.queue(uid), remaining);
    updateNetworkBadge();
  }, [updateNetworkBadge]);

  // Network listeners
  useEffect(() => {
    const onOnline = () => {
      updateNetworkBadge();
      void flushOfflineQueue();
    };
    const onOffline = () => updateNetworkBadge();
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    updateNetworkBadge();
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [flushOfflineQueue, updateNetworkBadge]);

  // Auth listener with offline fallback
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      if (fbUser) {
        localStorage.setItem(OFFLINE_KEYS.lastUid, fbUser.uid);
        setUser({
          uid: fbUser.uid,
          email: fbUser.email,
          displayName: fbUser.displayName,
        });
      } else {
        const lastUid = localStorage.getItem(OFFLINE_KEYS.lastUid);
        const cachedGlobal = loadOfflineSnapshot<Song[] | null>(
          OFFLINE_KEYS.globalSongs,
          null
        );
        if (!navigator.onLine && lastUid && Array.isArray(cachedGlobal) && cachedGlobal.length > 0) {
          setUser({ uid: lastUid, email: 'SESIÓN LOCAL', isOfflineLocal: true });
        } else {
          setUser(null);
          setBandData(null);
          setBandPublishedEvents({});
          setCurrentSongId(null);
        }
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  const subscribeToBand = useCallback((code: string) => {
    const cleanCode = code.trim().toUpperCase();
    if (!cleanCode) return;

    bandUnsubRef.current?.();
    bandEventsUnsubRef.current?.();

    bandUnsubRef.current = onSnapshot(doc(db, 'bands', cleanCode), (snap) => {
      if (!snap.exists()) {
        setBandData(null);
        setBandPublishedEvents({});
      } else {
        setBandData({ ...(snap.data() as Omit<BandData, 'code'>), code: snap.id });
      }
    });

    bandEventsUnsubRef.current = onSnapshot(
      collection(db, 'bands', cleanCode, 'published_events'),
      (snapshot) => {
        const next: Record<string, BandEvent> = {};
        snapshot.forEach((d) => {
          next[d.id] = {
            ...(d.data() as Omit<BandEvent, 'id'>),
            id: d.id,
            isBandPublished: true,
          };
        });
        setBandPublishedEvents(next);
      }
    );
  }, []);

  // Firestore data subscriptions for signed-in user
  useEffect(() => {
    if (!user) return;
    hydrateFromLocalSnapshots(user.uid);
    if (user.isOfflineLocal) {
      updateNetworkBadge();
      return;
    }

    const unsubGlobal = onSnapshot(
      collection(db, 'songs'),
      (snapshot) => {
        const freshGlobal: Song[] = [];
        snapshot.forEach((d) => {
          freshGlobal.push({ ...(d.data() as Omit<Song, 'id'>), id: d.id });
        });
        if (!snapshot.metadata.fromCache || freshGlobal.length > 0) {
          setGlobalSongs(freshGlobal);
          saveOfflineSnapshot(OFFLINE_KEYS.globalSongs, freshGlobal);
        } else {
          hydrateFromLocalSnapshots(user.uid);
        }
      },
      () => {
        hydrateFromLocalSnapshots(user.uid);
        updateNetworkBadge();
      }
    );

    const unsubCustom = onSnapshot(
      collection(db, 'users', user.uid, 'custom_songs'),
      (snapshot) => {
        const freshCustom: Record<string, Omit<Song, 'id'>> = {};
        snapshot.forEach((d) => {
          freshCustom[d.id] = d.data() as Omit<Song, 'id'>;
        });
        if (!snapshot.metadata.fromCache || Object.keys(freshCustom).length > 0) {
          setUserCustomSongs(freshCustom);
          saveOfflineSnapshot(OFFLINE_KEYS.customSongs(user.uid), freshCustom);
        } else {
          const cached = loadOfflineSnapshot<Record<string, Omit<Song, 'id'>> | null>(
            OFFLINE_KEYS.customSongs(user.uid),
            null
          );
          if (cached) setUserCustomSongs(cached);
        }
      },
      () => {
        hydrateFromLocalSnapshots(user.uid);
        updateNetworkBadge();
      }
    );

    const unsubEvents = onSnapshot(
      collection(db, 'users', user.uid, 'events'),
      (snapshot) => {
        const freshEvents: Record<string, BandEvent> = {};
        snapshot.forEach((d) => {
          freshEvents[d.id] = { ...(d.data() as Omit<BandEvent, 'id'>), id: d.id };
        });
        if (!snapshot.metadata.fromCache || Object.keys(freshEvents).length > 0) {
          setUserEvents(freshEvents);
          saveOfflineSnapshot(OFFLINE_KEYS.events(user.uid), freshEvents);
        } else {
          const cached = loadOfflineSnapshot<Record<string, BandEvent> | null>(
            OFFLINE_KEYS.events(user.uid),
            null
          );
          if (cached) setUserEvents(cached);
        }
      },
      () => {
        hydrateFromLocalSnapshots(user.uid);
        updateNetworkBadge();
      }
    );

    if (navigator.onLine) {
      getDoc(doc(db, 'users', user.uid))
        .then((snap) => {
          const code = snap.exists() ? (snap.data().bandCode as string | null) : null;
          if (code) {
            subscribeToBand(code);
          } else {
            setBandData(null);
            setBandPublishedEvents({});
          }
        })
        .catch(() => {
          // Ignore offline error
        });
      void flushOfflineQueue();
    }

    return () => {
      unsubGlobal();
      unsubCustom();
      unsubEvents();
      bandUnsubRef.current?.();
      bandEventsUnsubRef.current?.();
      bandUnsubRef.current = null;
      bandEventsUnsubRef.current = null;
    };
  }, [user, hydrateFromLocalSnapshots, subscribeToBand, flushOfflineQueue, updateNetworkBadge]);

  // Live room push helper
  const pushLiveState = useCallback(
    async (
      forceScroll = false,
      overrides?: {
        songId?: string;
        playlist?: string[] | null;
        eventIndex?: number;
        sectionId?: string | null;
        sectionCode?: string | null;
        sectionIndex?: number | null;
      }
    ) => {
      const activeUser = userRef.current;
      const role = liveRoleRef.current;
      const room = liveRoomCodeRef.current;
      const songId = overrides?.songId ?? currentSongIdRef.current;
      if (!activeUser || activeUser.isOfflineLocal || role !== 'master' || !room || !songId) {
        return;
      }

      const scrollStamp = forceScroll ? Date.now() : lastHandledScrollStampRef.current;
      if (forceScroll) lastHandledScrollStampRef.current = scrollStamp;

      try {
        await setDoc(
          doc(db, 'liveRooms', room),
          {
            songId,
            activeEventPlaylist:
              overrides && 'playlist' in overrides
                ? overrides.playlist
                : activeEventPlaylistRef.current,
            activeEventIndex: overrides?.eventIndex ?? activeEventIndexRef.current,
            activeSectionId:
              overrides && 'sectionId' in overrides
                ? overrides.sectionId
                : activeSectionIdRef.current,
            activeSectionCode: overrides?.sectionCode ?? null,
            activeSectionIndex:
              typeof overrides?.sectionIndex === 'number' ? overrides.sectionIndex : null,
            scrollStamp,
            masterUid: activeUser.uid,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      } catch (e) {
        console.error('Error al sincronizar sala en vivo:', e);
      }
    },
    []
  );

  // Live room slave subscription
  useEffect(() => {
    if (!user || user.isOfflineLocal || liveRole !== 'slave' || !liveRoomCode) return;

    const unsub = onSnapshot(doc(db, 'liveRooms', liveRoomCode), (snap) => {
      if (!snap.exists() || liveRoleRef.current !== 'slave') return;
      const data = snap.data() as LiveRoomState | undefined;
      if (!data || !data.songId) return;

      setIsApplyingRemoteSync(true);
      const remotePlaylist = Array.isArray(data.activeEventPlaylist)
        ? data.activeEventPlaylist
        : null;
      const remoteIndex = data.activeEventIndex || 0;
      const songChanged = currentSongIdRef.current !== data.songId;

      setActiveEventPlaylist(remotePlaylist);
      setActiveEventIndex(remoteIndex);

      const targetSong =
        effectiveSongsRef.current.find((s) => s.id === data.songId) || null;
      const resolvedId = resolveSectionId(
        targetSong,
        data.activeSectionId,
        data.activeSectionCode,
        typeof data.activeSectionIndex === 'number' ? data.activeSectionIndex : null
      );

      if (songChanged) {
        setCurrentSongId(data.songId);
        setActiveSectionId(resolvedId);
        setActiveSectionCode(data.activeSectionCode || null);
        setActiveSectionIndex(
          typeof data.activeSectionIndex === 'number' ? data.activeSectionIndex : 0
        );
        if (data.scrollStamp) {
          lastHandledScrollStampRef.current = data.scrollStamp;
        }
        setRemoteScrollTrigger((n) => n + 1);
      } else {
        const stampChanged =
          Boolean(data.scrollStamp) &&
          data.scrollStamp !== lastHandledScrollStampRef.current;
        const sectionChanged =
          Boolean(resolvedId) && resolvedId !== activeSectionIdRef.current;

        if (resolvedId) {
          setActiveSectionId(resolvedId);
          setActiveSectionCode(data.activeSectionCode || null);
          setActiveSectionIndex(
            typeof data.activeSectionIndex === 'number' ? data.activeSectionIndex : null
          );
        }
        if (stampChanged || sectionChanged) {
          if (data.scrollStamp) lastHandledScrollStampRef.current = data.scrollStamp;
          setRemoteScrollTrigger((n) => n + 1);
        }
      }

      window.setTimeout(() => setIsApplyingRemoteSync(false), 350);
    });

    return () => unsub();
  }, [user, liveRole, liveRoomCode]);

  // Song navigation
  const openSongReader = useCallback(
    (
      songId: string,
      opts?: { playlist?: string[] | null; index?: number }
    ) => {
      const target = effectiveSongsRef.current.find((s) => s.id === songId);
      if (!target) {
        notify('La canción no se encontró en el repertorio.', 'error');
        return;
      }

      const nextPlaylist =
        opts && 'playlist' in opts ? opts.playlist ?? null : activeEventPlaylistRef.current;
      const nextIndex = opts?.index ?? activeEventIndexRef.current;
      const firstSec = target.sections?.[0] || null;
      const firstId = firstSec ? firstSec.id || `sec-0-${firstSec.code || 'S'}` : null;

      setCurrentSongId(songId);
      setActiveEventPlaylist(nextPlaylist);
      setActiveEventIndex(nextIndex);
      setActiveSectionId(firstId);
      setActiveSectionCode(firstSec?.code || null);
      setActiveSectionIndex(firstSec ? 0 : null);
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });

      if (liveRoleRef.current === 'master') {
        void pushLiveState(true, {
          songId,
          playlist: nextPlaylist,
          eventIndex: nextIndex,
          sectionId: firstId,
          sectionCode: firstSec?.code || null,
          sectionIndex: firstSec ? 0 : null,
        });
      }
    },
    [notify, pushLiveState]
  );

  // Auth handlers
  const handleGoogleLogin = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (e) {
      notify(`Error de Google: ${(e as Error).message}`, 'error');
    }
  };

  const handleEmailLogin = async (email: string, password: string) => {
    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch (e) {
      notify(`Error: ${(e as Error).message}`, 'error');
    }
  };

  const handleEmailRegister = async (email: string, password: string) => {
    try {
      await createUserWithEmailAndPassword(auth, email, password);
    } catch (e) {
      notify(`Error: ${(e as Error).message}`, 'error');
    }
  };

  const handleLogout = async () => {
    localStorage.removeItem(OFFLINE_KEYS.lastUid);
    if (user?.isOfflineLocal) {
      setUser(null);
      return;
    }
    await signOut(auth);
  };

  // Band actions
  const handleCreateBand = async (nameRaw: string, codeRaw: string) => {
    if (!user || user.isOfflineLocal) return;
    const name = nameRaw.trim();
    let code = codeRaw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!name) {
      notify('Escribe un nombre para tu banda o grupo.', 'error');
      return;
    }
    if (!code) {
      code = 'B' + Math.random().toString(36).substring(2, 6).toUpperCase();
    }

    try {
      const bandRef = doc(db, 'bands', code);
      const existing = await getDoc(bandRef);
      if (existing.exists() && existing.data().leaderUid !== user.uid) {
        notify('Ese código de banda ya está en uso. Prueba con otro.', 'error');
        return;
      }

      await setDoc(
        bandRef,
        {
          code,
          name,
          leaderUid: user.uid,
          members: {
            [user.uid]: {
              email: user.email || 'Líder',
              role: 'leader',
            },
          },
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      await setDoc(doc(db, 'users', user.uid), { bandCode: code }, { merge: true });
      subscribeToBand(code);
      notify(`Banda "${name}" creada con código: ${code}`, 'success');
    } catch (e) {
      notify(`Error al crear banda: ${(e as Error).message}`, 'error');
    }
  };

  const handleJoinBand = async (codeRaw: string) => {
    if (!user || user.isOfflineLocal) return;
    const code = codeRaw.trim().toUpperCase();
    if (!code) {
      notify('Ingresa el código de la banda.', 'error');
      return;
    }
    try {
      const bandRef = doc(db, 'bands', code);
      const snap = await getDoc(bandRef);
      if (!snap.exists()) {
        notify('No se encontró ninguna banda con ese código.', 'error');
        return;
      }

      await setDoc(
        bandRef,
        {
          members: {
            [user.uid]: {
              email: user.email || 'Músico',
              role: 'musician',
            },
          },
        },
        { merge: true }
      );
      await setDoc(doc(db, 'users', user.uid), { bandCode: code }, { merge: true });
      subscribeToBand(code);
      notify(`Te uniste a la banda "${snap.data().name || code}".`, 'success');
    } catch (e) {
      notify(`Error al unirte a la banda: ${(e as Error).message}`, 'error');
    }
  };

  const handleUpdateMemberRole = async (
    memberUid: string,
    newRole: 'leader' | 'musician'
  ) => {
    if (!user || !bandData || !isCurrentUserBandLeader) return;
    try {
      await setDoc(
        doc(db, 'bands', bandData.code),
        { members: { [memberUid]: { role: newRole } } },
        { merge: true }
      );
    } catch (e) {
      notify(`No se pudo actualizar el rol: ${(e as Error).message}`, 'error');
    }
  };

  const handleLeaveBand = () => {
    if (!user || !bandData) return;
    askConfirm(
      'Salir de la banda',
      `¿Deseas salir de "${bandData.name || bandData.code}"?`,
      async () => {
        try {
          await updateDoc(doc(db, 'bands', bandData.code), {
            [`members.${user.uid}`]: deleteField(),
          });
          await setDoc(doc(db, 'users', user.uid), { bandCode: null }, { merge: true });
          bandUnsubRef.current?.();
          bandEventsUnsubRef.current?.();
          setBandData(null);
          setBandPublishedEvents({});
          notify('Has salido de la banda.', 'info');
        } catch (e) {
          notify(`Error al salir de la banda: ${(e as Error).message}`, 'error');
        }
      },
      true,
      'Salir'
    );
  };

  // Song CRUD
  const handleSaveSong = async (payload: {
    editId: string | null;
    isCustomEdit: boolean;
    title: string;
    artist: string;
    originalKey: string;
    bpm: number;
    timeSig: string;
    content: string;
  }) => {
    if (!user) return;
    const songData = {
      title: payload.title,
      artist: payload.artist,
      originalKey: payload.originalKey || 'C',
      bpm: payload.bpm,
      timeSig: payload.timeSig || '4/4',
      sections: parseChordProInput(payload.content),
    };

    if (!navigator.onLine || user.isOfflineLocal) {
      if (payload.editId && payload.isCustomEdit) {
        const nextCustom = { ...userCustomSongs, [payload.editId]: songData };
        setUserCustomSongs(nextCustom);
        saveOfflineSnapshot(OFFLINE_KEYS.customSongs(user.uid), nextCustom);
        enqueueOfflineAction(user.uid, {
          type: 'custom_song',
          docId: payload.editId,
          payload: songData,
        });
      } else {
        const tempId = `local-${Date.now()}`;
        const nextCustom = { ...userCustomSongs, [tempId]: songData };
        setUserCustomSongs(nextCustom);
        saveOfflineSnapshot(OFFLINE_KEYS.customSongs(user.uid), nextCustom);
        enqueueOfflineAction(user.uid, { type: 'global_song_add', payload: songData });
      }
      setSongModalOpen(false);
      updateNetworkBadge();
      notify('Guardado localmente. Se sincronizará al volver la conexión.', 'info');
      return;
    }

    try {
      if (payload.editId && payload.isCustomEdit) {
        await setDoc(doc(db, 'users', user.uid, 'custom_songs', payload.editId), songData);
      } else if (payload.editId) {
        await updateDoc(doc(db, 'songs', payload.editId), songData);
      } else {
        await addDoc(collection(db, 'songs'), songData);
      }
      setSongModalOpen(false);
      notify('Canción guardada.', 'success');
    } catch (e) {
      notify(`Error: ${(e as Error).message}`, 'error');
    }
  };

  const handleDeleteSong = (songId: string, isCustomized: boolean) => {
    if (!user || user.isOfflineLocal) return;
    askConfirm(
      isCustomized ? 'Eliminar versión personal' : 'Eliminar canción global',
      isCustomized
        ? '¿Eliminar tu versión personalizada de esta canción?'
        : '¿Eliminar esta canción del repertorio global?',
      async () => {
        try {
          if (isCustomized) {
            await deleteDoc(doc(db, 'users', user.uid, 'custom_songs', songId));
          } else {
            await deleteDoc(doc(db, 'songs', songId));
          }
          notify('Canción eliminada.', 'info');
        } catch (e) {
          notify(`Error: ${(e as Error).message}`, 'error');
        }
      },
      true,
      'Eliminar'
    );
  };

  // Event CRUD
  const handleSaveEvent = async (payload: {
    editId: string | null;
    source: EventSource;
    name: string;
    date: string;
    notes: string;
    songIds: string[];
  }) => {
    if (!user) return;
    const data = {
      name: payload.name,
      date: payload.date,
      notes: payload.notes,
      songIds: payload.songIds,
    };

    try {
      if (payload.source === 'band') {
        if (!bandData || !isCurrentUserBandLeader || !payload.editId) {
          notify('Solo el Líder de la banda puede editar eventos publicados.', 'error');
          return;
        }
        await setDoc(
          doc(db, 'bands', bandData.code, 'published_events', payload.editId),
          { ...data, updatedAt: serverTimestamp() },
          { merge: true }
        );
      } else if (!navigator.onLine || user.isOfflineLocal) {
        if (payload.editId) {
          const next = { ...userEvents, [payload.editId]: { ...data, id: payload.editId } };
          setUserEvents(next);
          saveOfflineSnapshot(OFFLINE_KEYS.events(user.uid), next);
          enqueueOfflineAction(user.uid, {
            type: 'event_set',
            docId: payload.editId,
            payload: data,
          });
        } else {
          const tempId = `local-ev-${Date.now()}`;
          const next = { ...userEvents, [tempId]: { ...data, id: tempId } };
          setUserEvents(next);
          saveOfflineSnapshot(OFFLINE_KEYS.events(user.uid), next);
          enqueueOfflineAction(user.uid, { type: 'event_add', payload: data });
        }
        updateNetworkBadge();
        notify('Evento guardado localmente.', 'info');
        setEventModalOpen(false);
        return;
      } else {
        if (payload.editId) {
          await setDoc(doc(db, 'users', user.uid, 'events', payload.editId), data);
        } else {
          await addDoc(collection(db, 'users', user.uid, 'events'), data);
        }
      }
      setEventModalOpen(false);
      notify('Evento guardado.', 'success');
    } catch (e) {
      notify(`Error: ${(e as Error).message}`, 'error');
    }
  };

  const handleDeleteEvent = (eventId: string) => {
    if (!user || user.isOfflineLocal) return;
    askConfirm(
      'Eliminar evento',
      '¿Seguro que deseas eliminar este evento?',
      async () => {
        try {
          await deleteDoc(doc(db, 'users', user.uid, 'events', eventId));
          notify('Evento eliminado.', 'info');
        } catch (e) {
          notify(`Error: ${(e as Error).message}`, 'error');
        }
      },
      true,
      'Eliminar'
    );
  };

  const handlePublishEventToBand = async (eventId: string) => {
    if (!user || user.isOfflineLocal) return;
    if (!bandData) {
      notify('Primero crea o únete a una banda en la pestaña Banda.', 'error');
      return;
    }
    if (!isCurrentUserBandLeader) {
      notify('Solo el Líder de la banda puede publicar eventos al grupo.', 'error');
      return;
    }
    const ev = userEvents[eventId];
    if (!ev) return;

    try {
      await setDoc(
        doc(db, 'bands', bandData.code, 'published_events', eventId),
        {
          name: ev.name,
          date: ev.date || '',
          notes: ev.notes || '',
          songIds: ev.songIds || [],
          publishedBy: user.email || user.uid,
          bandName: bandData.name || bandData.code,
          publishedAt: serverTimestamp(),
        },
        { merge: true }
      );
      notify(
        `Evento "${ev.name}" publicado para "${bandData.name || bandData.code}".`,
        'success'
      );
    } catch (e) {
      notify(`Error al publicar evento: ${(e as Error).message}`, 'error');
    }
  };

  const handleDeleteBandPublishedEvent = (eventId: string) => {
    if (!user || !bandData || !isCurrentUserBandLeader) {
      notify('Solo el Líder de la banda puede quitar eventos publicados.', 'error');
      return;
    }
    const ev = bandPublishedEvents[eventId];
    if (!ev) return;
    askConfirm(
      'Quitar evento de la banda',
      `¿Quitar "${ev.name}" de los eventos de la banda?`,
      async () => {
        try {
          await deleteDoc(doc(db, 'bands', bandData.code, 'published_events', eventId));
          notify('Evento quitado de la banda.', 'info');
        } catch (e) {
          notify(`Error: ${(e as Error).message}`, 'error');
        }
      },
      true,
      'Quitar'
    );
  };

  // Live role & room controls
  const handleLiveRoomChange = (code: string) => {
    setLiveRoomCode(code);
    localStorage.setItem(OFFLINE_KEYS.liveRoom, code);
  };

  const handleGenerateRoomCode = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 5; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setLiveRoomCode(code);
    localStorage.setItem(OFFLINE_KEYS.liveRoom, code);
    notify(`Sala generada: ${code}`, 'info');
  };

  const handleSetLiveRole = (role: LiveRole, roomCodeInput: string) => {
    const code = roomCodeInput.trim().toUpperCase();
    if (role !== 'off' && !code) {
      notify('Escribe o genera un código de sala rápido primero (ej. BANDA1).', 'error');
      return;
    }
    setLiveRoomCode(code);
    setLiveRole(role);
    localStorage.setItem(OFFLINE_KEYS.liveRoom, code);
    localStorage.setItem(OFFLINE_KEYS.liveRole, role);
    if (role === 'master' && currentSongId) {
      window.setTimeout(() => {
        void pushLiveState(true, {
          songId: currentSongId,
          sectionId: activeSectionIdRef.current,
          sectionCode: activeSectionCode,
          sectionIndex: activeSectionIndex,
        });
      }, 0);
    }
  };

  // Event playlist helpers
  const startEventPlaylist = (eventId: string, source: EventSource, startIndex = 0) => {
    const ev = source === 'band' ? bandPublishedEvents[eventId] : userEvents[eventId];
    if (!ev || !ev.songIds || ev.songIds.length === 0) {
      notify('Este evento no tiene canciones asignadas.', 'info');
      return;
    }
    const clampedIdx = Math.max(0, Math.min(startIndex, ev.songIds.length - 1));
    openSongReader(ev.songIds[clampedIdx], { playlist: ev.songIds, index: clampedIdx });
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-stage-bg flex items-center justify-center text-zinc-400 text-xs font-mono uppercase tracking-widest">
        Cargando Setlist...
      </div>
    );
  }

  return (
    <>
      {!user ? (
        <AuthView
          onGoogleLogin={handleGoogleLogin}
          onEmailLogin={handleEmailLogin}
          onEmailRegister={handleEmailRegister}
        />
      ) : currentSong ? (
        <ReaderView
          user={user}
          song={currentSong}
          allSongs={effectiveSongs}
          eventPlaylist={activeEventPlaylist}
          eventIndex={activeEventIndex}
          liveRole={liveRole}
          liveRoomCode={liveRoomCode}
          activeSectionId={activeSectionId}
          remoteScrollTrigger={remoteScrollTrigger}
          isApplyingRemoteSync={isApplyingRemoteSync}
          networkStatusText={networkStatusText}
          networkStatusTone={networkStatusTone}
          settings={readerSettings}
          onBackHome={() => {
            setCurrentSongId(null);
            setActiveEventPlaylist(null);
            setActiveEventIndex(0);
            setActiveSectionId(null);
            setActiveSectionCode(null);
            setActiveSectionIndex(null);
          }}
          onEditSong={() => {
            setEditingSong(currentSong);
            setSongModalOpen(true);
          }}
          onJumpToEventSong={(idx) => {
            if (!activeEventPlaylist || idx < 0 || idx >= activeEventPlaylist.length) return;
            openSongReader(activeEventPlaylist[idx], {
              playlist: activeEventPlaylist,
              index: idx,
            });
          }}
          onPrevEventSong={() => {
            if (!activeEventPlaylist || activeEventIndex <= 0) return;
            const prevIdx = activeEventIndex - 1;
            openSongReader(activeEventPlaylist[prevIdx], {
              playlist: activeEventPlaylist,
              index: prevIdx,
            });
          }}
          onNextEventSong={() => {
            if (!activeEventPlaylist) return;
            if (activeEventIndex < activeEventPlaylist.length - 1) {
              const nextIdx = activeEventIndex + 1;
              openSongReader(activeEventPlaylist[nextIdx], {
                playlist: activeEventPlaylist,
                index: nextIdx,
              });
            } else {
              notify('¡Has llegado al final del evento!', 'info');
            }
          }}
          onLiveRoomInputChange={handleLiveRoomChange}
          onGenerateRoomCode={handleGenerateRoomCode}
          onSetLiveRole={handleSetLiveRole}
          onPushLiveState={(force) => {
            void pushLiveState(force, {
              sectionCode: activeSectionCode,
              sectionIndex: activeSectionIndex,
            });
          }}
          onSectionActivate={(secId, secCode, secIndex) => {
            setActiveSectionId(secId);
            setActiveSectionCode(secCode);
            setActiveSectionIndex(secIndex);
            if (liveRoleRef.current === 'master' && !isApplyingRemoteSync) {
              void pushLiveState(true, {
                sectionId: secId,
                sectionCode: secCode,
                sectionIndex: secIndex,
              });
            }
          }}
          onSettingsChange={setReaderSettings}
          onUpdateNetworkBadge={() => updateNetworkBadge()}
          onConfirm={(title, message, onConfirm, danger) =>
            askConfirm(title, message, onConfirm, danger)
          }
          onNotify={notify}
        />
      ) : (
        <HomeView
          user={user}
          activeTab={homeTab}
          eventsScope={eventsScope}
          songs={effectiveSongs}
          personalEvents={userEvents}
          bandPublishedEvents={bandPublishedEvents}
          bandData={bandData}
          isLeader={isCurrentUserBandLeader}
          onTabChange={(tab, scope) => {
            setHomeTab(tab);
            setEventsScope(tab === 'events' ? scope || 'all' : 'all');
          }}
          onEventsScopeChange={setEventsScope}
          onOpenCreateSong={() => {
            setEditingSong(null);
            setSongModalOpen(true);
          }}
          onOpenCreateEvent={() => {
            setEditingEvent(null);
            setEditingEventSource('personal');
            setEventModalOpen(true);
          }}
          onLogout={handleLogout}
          onOpenSong={(songId) =>
            openSongReader(songId, { playlist: null, index: 0 })
          }
          onDeleteSong={handleDeleteSong}
          onStartEventPlaylist={(id, source) => startEventPlaylist(id, source, 0)}
          onOpenSongFromEvent={(id, source, idx) => startEventPlaylist(id, source, idx)}
          onEditEvent={(id, source) => {
            const ev = source === 'band' ? bandPublishedEvents[id] : userEvents[id];
            if (!ev) return;
            setEditingEvent(ev);
            setEditingEventSource(source);
            setEventModalOpen(true);
          }}
          onDeleteEvent={handleDeleteEvent}
          onPublishEventToBand={handlePublishEventToBand}
          onDeleteBandPublishedEvent={handleDeleteBandPublishedEvent}
          onCreateBand={handleCreateBand}
          onJoinBand={handleJoinBand}
          onUpdateMemberRole={handleUpdateMemberRole}
          onLeaveBand={handleLeaveBand}
        />
      )}

      <SongEditorModal
        open={songModalOpen}
        editingSong={editingSong}
        onClose={() => setSongModalOpen(false)}
        onSave={handleSaveSong}
        onNotify={notify}
      />

      <EventModal
        open={eventModalOpen}
        editingEvent={editingEvent}
        source={editingEventSource}
        songs={effectiveSongs}
        onClose={() => setEventModalOpen(false)}
        onSave={handleSaveEvent}
        onNotify={notify}
      />

      <ToastContainer
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />

      <ConfirmDialog state={confirmState} onCancel={() => setConfirmState(null)} />
    </>
  );
}
