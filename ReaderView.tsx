import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  PointerEvent as ReactPointerEvent,
  MouseEvent as ReactMouseEvent,
} from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Dice5,
  Eraser,
  Highlighter,
  Music,
  Pause,
  Pencil,
  Play,
  Printer,
  SlidersHorizontal,
  SquarePen,
  Trash2,
} from 'lucide-react';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import {
  CHROMATIC_SCALE,
  getBadgeClasses,
  getCalculatedKey,
  getRootIndex,
  tokenizeChordLine,
  transposeChordLine,
} from '../lib/music';
import {
  enqueueOfflineAction,
  loadOfflineSnapshot,
  OFFLINE_KEYS,
  saveOfflineSnapshot,
} from '../lib/offline';
import {
  AppUser,
  DrawTool,
  FontWeightStyle,
  LiveRole,
  ReaderSettings,
  Song,
  TextSizeClass,
} from '../types/setlist';

const ANNOTATION_COLORS = [
  '#000000',
  '#ffffff',
  '#ef4444',
  '#3b82f6',
  '#facc15',
  '#10b981',
  '#a855f7',
  '#ec4899',
  '#f97316',
  '#9ca3af',
];

type OpenPopover = 'sync' | 'key' | 'capo' | 'scroll' | null;

interface ReaderViewProps {
  user: AppUser;
  song: Song;
  allSongs: Song[];
  eventPlaylist: string[] | null;
  eventIndex: number;
  liveRole: LiveRole;
  liveRoomCode: string;
  activeSectionId: string | null;
  remoteScrollTrigger: number;
  isApplyingRemoteSync: boolean;
  networkStatusText: string;
  networkStatusTone: 'online' | 'offline' | 'syncing' | 'pending';
  settings: ReaderSettings;
  onBackHome: () => void;
  onEditSong: () => void;
  onJumpToEventSong: (index: number) => void;
  onPrevEventSong: () => void;
  onNextEventSong: () => void;
  onLiveRoomInputChange: (code: string) => void;
  onGenerateRoomCode: () => void;
  onSetLiveRole: (role: LiveRole, roomCode: string) => void;
  onPushLiveState: (forceScroll: boolean) => void;
  onSectionActivate: (
    sectionId: string,
    sectionCode: string,
    sectionIndex: number
  ) => void;
  onSettingsChange: (next: ReaderSettings) => void;
  onUpdateNetworkBadge: () => void;
  onConfirm: (title: string, message: string, onConfirm: () => void, danger?: boolean) => void;
  onNotify: (text: string, tone?: 'info' | 'success' | 'error') => void;
}

interface FloatingTextBox {
  x: number;
  y: number;
  value: string;
}

export function ReaderView({
  user,
  song,
  allSongs,
  eventPlaylist,
  eventIndex,
  liveRole,
  liveRoomCode,
  activeSectionId,
  remoteScrollTrigger,
  isApplyingRemoteSync,
  networkStatusText,
  networkStatusTone,
  settings,
  onBackHome,
  onEditSong,
  onJumpToEventSong,
  onPrevEventSong,
  onNextEventSong,
  onLiveRoomInputChange,
  onGenerateRoomCode,
  onSetLiveRole,
  onPushLiveState,
  onSectionActivate,
  onSettingsChange,
  onUpdateNetworkBadge,
  onConfirm,
  onNotify,
}: ReaderViewProps) {
  const [transpose, setTranspose] = useState(0);
  const [capo, setCapo] = useState(0);
  const [openPopover, setOpenPopover] = useState<OpenPopover>(null);
  const [syncMenuTop, setSyncMenuTop] = useState(80);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [printOpen, setPrintOpen] = useState(false);

  // Auto-scroll
  const [isScrolling, setIsScrolling] = useState(false);
  const [scrollSpeed, setScrollSpeed] = useState(2);
  const scrollIntervalRef = useRef<number | null>(null);

  // Annotations
  const [toolbarOpen, setToolbarOpen] = useState(false);
  const [activeTool, setActiveTool] = useState<DrawTool>(null);
  const [configOpen, setConfigOpen] = useState(false);
  const [drawColor, setDrawColor] = useState('#facc15');
  const [penSize, setPenSize] = useState(3);
  const [highlighterSize, setHighlighterSize] = useState(18);
  const [fontSize, setFontSize] = useState(18);
  const [textBox, setTextBox] = useState<FloatingTextBox | null>(null);

  const headerRef = useRef<HTMLElement | null>(null);
  const readerContainerRef = useRef<HTMLElement | null>(null);
  const printSheetRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mainBufferRef = useRef<HTMLCanvasElement | null>(null);
  const currentStrokeRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const strokePointsRef = useRef<{ x: number; y: number }[]>([]);
  const saveTimeoutRef = useRef<number | null>(null);
  const hasUnsavedRef = useRef(false);
  const textInputRef = useRef<HTMLInputElement | null>(null);
  const activeSongIdRef = useRef(song.id);

  useEffect(() => {
    activeSongIdRef.current = song.id;
  }, [song.id]);

  // Create offscreen canvas buffers lazily once
  const ensureBuffers = useCallback(() => {
    if (!mainBufferRef.current) {
      mainBufferRef.current = document.createElement('canvas');
    }
    if (!currentStrokeRef.current) {
      currentStrokeRef.current = document.createElement('canvas');
    }
    return {
      mainBuffer: mainBufferRef.current,
      strokeBuffer: currentStrokeRef.current,
    };
  }, []);

  const renderCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    const { mainBuffer } = ensureBuffers();
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (mainBuffer.width > 0 && mainBuffer.height > 0) {
      ctx.drawImage(mainBuffer, 0, 0);
    }
  }, [ensureBuffers]);

  const resizeCanvas = useCallback(
    (preserveContent = true) => {
      const container = readerContainerRef.current;
      const canvas = canvasRef.current;
      if (!container || !canvas) return;

      const w = container.offsetWidth;
      const h = container.offsetHeight;
      if (w === 0 || h === 0) return;

      const { mainBuffer, strokeBuffer } = ensureBuffers();
      let tempSaved: HTMLCanvasElement | null = null;
      if (preserveContent && mainBuffer.width > 0 && mainBuffer.height > 0) {
        tempSaved = document.createElement('canvas');
        tempSaved.width = mainBuffer.width;
        tempSaved.height = mainBuffer.height;
        tempSaved.getContext('2d')?.drawImage(mainBuffer, 0, 0);
      }

      canvas.width = w;
      canvas.height = h;
      mainBuffer.width = w;
      mainBuffer.height = h;
      strokeBuffer.width = w;
      strokeBuffer.height = h;

      if (tempSaved) {
        mainBuffer.getContext('2d')?.drawImage(tempSaved, 0, 0);
      }
      renderCanvas();
    },
    [ensureBuffers, renderCanvas]
  );

  const saveAnnotations = useCallback(
    async (immediate = false, targetSongId?: string) => {
      const uid = user.uid || localStorage.getItem(OFFLINE_KEYS.lastUid);
      const sId = targetSongId || activeSongIdRef.current;
      if (!uid || !sId) return;
      const { mainBuffer } = ensureBuffers();
      if (mainBuffer.width === 0 || mainBuffer.height === 0) return;

      hasUnsavedRef.current = true;

      const execute = async () => {
        if (!hasUnsavedRef.current) return;
        let imageData = mainBuffer.toDataURL('image/png');
        if (imageData.length > 900000) {
          imageData = mainBuffer.toDataURL('image/webp', 0.85);
        }

        saveOfflineSnapshot(OFFLINE_KEYS.annotations(uid, sId), { imageData });

        if (!navigator.onLine || user.isOfflineLocal) {
          enqueueOfflineAction(uid, {
            type: 'annotation',
            docId: sId,
            imageData,
          });
          onUpdateNetworkBadge();
          return;
        }

        try {
          await setDoc(doc(db, 'users', uid, 'annotations', sId), {
            imageData,
            updatedAt: serverTimestamp(),
          });
          hasUnsavedRef.current = false;
          onUpdateNetworkBadge();
        } catch {
          enqueueOfflineAction(uid, {
            type: 'annotation',
            docId: sId,
            imageData,
          });
          onUpdateNetworkBadge();
        }
      };

      if (saveTimeoutRef.current) window.clearTimeout(saveTimeoutRef.current);
      if (immediate) {
        await execute();
      } else {
        saveTimeoutRef.current = window.setTimeout(() => {
          void execute();
        }, 300);
      }
    },
    [ensureBuffers, onUpdateNetworkBadge, user.isOfflineLocal, user.uid]
  );

  const loadSongAnnotations = useCallback(
    async (songId: string) => {
      const uid = user.uid || localStorage.getItem(OFFLINE_KEYS.lastUid);
      if (!uid || !songId) return;
      resizeCanvas(false);
      const { mainBuffer } = ensureBuffers();
      mainBuffer.getContext('2d')?.clearRect(0, 0, mainBuffer.width, mainBuffer.height);
      renderCanvas();

      const drawFromDataUrl = (dataUrl: string) => {
        const img = new Image();
        img.onload = () => {
          if (activeSongIdRef.current !== songId) return;
          resizeCanvas(false);
          const { mainBuffer: mb } = ensureBuffers();
          const mCtx = mb.getContext('2d');
          mCtx?.clearRect(0, 0, mb.width, mb.height);
          mCtx?.drawImage(img, 0, 0);
          renderCanvas();
        };
        img.src = dataUrl;
      };

      const localSaved = loadOfflineSnapshot<{ imageData?: string } | null>(
        OFFLINE_KEYS.annotations(uid, songId),
        null
      );
      if (localSaved?.imageData) {
        drawFromDataUrl(localSaved.imageData);
      }

      if (navigator.onLine && !user.isOfflineLocal) {
        try {
          const snap = await getDoc(doc(db, 'users', uid, 'annotations', songId));
          if (snap.exists()) {
            const remoteData = snap.data().imageData as string | undefined;
            if (remoteData && (!localSaved || localSaved.imageData !== remoteData)) {
              saveOfflineSnapshot(OFFLINE_KEYS.annotations(uid, songId), {
                imageData: remoteData,
              });
              drawFromDataUrl(remoteData);
            }
          }
        } catch {
          console.warn('Usando anotaciones locales por falta de red.');
        }
      }
      onUpdateNetworkBadge();
    },
    [ensureBuffers, onUpdateNetworkBadge, renderCanvas, resizeCanvas, user.isOfflineLocal, user.uid]
  );

  // Reset transpose, capo, annotations when switching song
  useEffect(() => {
    setTranspose(0);
    setCapo(0);
    setTextBox(null);
    hasUnsavedRef.current = false;

    const timer = window.setTimeout(() => {
      void loadSongAnnotations(song.id);
    }, 90);

    return () => {
      window.clearTimeout(timer);
    };
  }, [song.id, loadSongAnnotations]);

  // Keep canvas sized on window resize
  useEffect(() => {
    const onResize = () => resizeCanvas(true);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [resizeCanvas]);

  // Close popovers on outside click
  useEffect(() => {
    const closeAll = () => {
      setOpenPopover(null);
      setConfigOpen(false);
    };
    window.addEventListener('click', closeAll);
    return () => window.removeEventListener('click', closeAll);
  }, []);

  // Auto-scroll effect
  useEffect(() => {
    if (!isScrolling || scrollSpeed === 0) {
      if (scrollIntervalRef.current) {
        window.clearInterval(scrollIntervalRef.current);
        scrollIntervalRef.current = null;
      }
      return;
    }

    const intervalTime = Math.max(15, 100 - scrollSpeed * 15);
    scrollIntervalRef.current = window.setInterval(() => {
      window.scrollBy(0, 1);
      if (window.innerHeight + window.scrollY >= document.body.offsetHeight - 5) {
        setIsScrolling(false);
      }
    }, intervalTime);

    return () => {
      if (scrollIntervalRef.current) {
        window.clearInterval(scrollIntervalRef.current);
        scrollIntervalRef.current = null;
      }
    };
  }, [isScrolling, scrollSpeed]);

  // Scroll helper
  const scrollToSection = useCallback(
    (sectionId: string | null, instant = false) => {
      if (!sectionId) return;
      const el = document.getElementById(sectionId);
      if (!el) return;
      const headerHeight = headerRef.current
        ? headerRef.current.getBoundingClientRect().height + 16
        : 96;
      const elementTop = el.getBoundingClientRect().top + window.scrollY;
      const targetY = Math.max(0, elementTop - headerHeight);
      window.scrollTo({
        top: targetY,
        behavior: instant ? 'auto' : 'smooth',
      });
    },
    []
  );

  // React to remote live sync scroll trigger
  useEffect(() => {
    if (!activeSectionId || remoteScrollTrigger === 0) return;
    const t1 = window.setTimeout(() => {
      resizeCanvas(true);
      scrollToSection(activeSectionId, true);
    }, 100);
    const t2 = window.setTimeout(() => scrollToSection(activeSectionId, true), 280);
    const t3 = window.setTimeout(() => scrollToSection(activeSectionId, true), 550);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [activeSectionId, remoteScrollTrigger, resizeCanvas, scrollToSection]);

  // Focus floating text input
  useEffect(() => {
    if (textBox && textInputRef.current) {
      textInputRef.current.focus();
    }
  }, [textBox]);

  const togglePopover = (popover: OpenPopover, e: ReactMouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    setConfigOpen(false);
    if (popover === 'sync' && openPopover !== 'sync') {
      const rect = e.currentTarget.getBoundingClientRect();
      setSyncMenuTop(Math.max(70, Math.round(rect.bottom + 8)));
    }
    setOpenPopover((prev) => (prev === popover ? null : popover));
  };

  const toggleAutoScroll = () => {
    if (!isScrolling && scrollSpeed === 0) {
      setScrollSpeed(2);
    }
    setIsScrolling((prev) => !prev);
  };

  const handleBackClick = async () => {
    setIsScrolling(false);
    if (hasUnsavedRef.current) {
      await saveAnnotations(true, song.id);
    }
    onBackHome();
  };

  const handleToggleToolbar = () => {
    setToolbarOpen((prev) => {
      const next = !prev;
      if (!next) {
        setConfigOpen(false);
        setActiveTool(null);
        setTextBox(null);
      } else {
        resizeCanvas(true);
        if (!activeTool) setActiveTool('pen');
      }
      return next;
    });
  };

  const handleSelectTool = (tool: DrawTool) => {
    setActiveTool((prev) => (prev === tool ? null : tool));
    if (tool !== 'text') setTextBox(null);
  };

  const getPointerPos = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!activeTool || activeTool === 'text') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (canvas.width === 0 || canvas.height === 0) resizeCanvas(true);

    const { mainBuffer } = ensureBuffers();
    const mCtx = mainBuffer.getContext('2d');
    if (!mCtx) return;

    isDrawingRef.current = true;
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // Ignore pointer capture errors
    }

    const pos = getPointerPos(e);
    strokePointsRef.current = [pos];

    if (activeTool !== 'highlighter') {
      mCtx.beginPath();
      mCtx.moveTo(pos.x, pos.y);
      mCtx.lineTo(pos.x + 0.1, pos.y + 0.1);
      mCtx.strokeStyle = drawColor;
      mCtx.lineWidth = activeTool === 'eraser' ? penSize * 3 : penSize;
      mCtx.lineCap = 'round';
      mCtx.globalCompositeOperation =
        activeTool === 'eraser' ? 'destination-out' : 'source-over';
      mCtx.stroke();
      renderCanvas();
    }
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !activeTool || activeTool === 'text') return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    const { mainBuffer, strokeBuffer } = ensureBuffers();
    const mCtx = mainBuffer.getContext('2d');
    const sCtx = strokeBuffer.getContext('2d');
    if (!canvas || !ctx || !mCtx || !sCtx) return;

    const pos = getPointerPos(e);
    strokePointsRef.current.push(pos);

    if (activeTool === 'eraser') {
      mCtx.globalCompositeOperation = 'destination-out';
      mCtx.lineWidth = penSize * 3;
      mCtx.globalAlpha = 1.0;
      mCtx.lineCap = 'round';
      mCtx.lineJoin = 'round';
      mCtx.lineTo(pos.x, pos.y);
      mCtx.stroke();
      renderCanvas();
    } else if (activeTool === 'highlighter') {
      const pts = strokePointsRef.current;
      sCtx.clearRect(0, 0, strokeBuffer.width, strokeBuffer.height);
      sCtx.beginPath();
      sCtx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) sCtx.lineTo(pts[i].x, pts[i].y);
      sCtx.strokeStyle = drawColor;
      sCtx.lineWidth = highlighterSize;
      sCtx.lineCap = 'round';
      sCtx.lineJoin = 'round';
      sCtx.stroke();

      renderCanvas();
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 0.35;
      ctx.drawImage(strokeBuffer, 0, 0);
      ctx.restore();
    } else {
      mCtx.globalCompositeOperation = 'source-over';
      mCtx.strokeStyle = drawColor;
      mCtx.lineWidth = penSize;
      mCtx.globalAlpha = 1.0;
      mCtx.lineCap = 'round';
      mCtx.lineJoin = 'round';
      mCtx.lineTo(pos.x, pos.y);
      mCtx.stroke();
      renderCanvas();
    }
  };

  const handlePointerUp = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    const canvas = canvasRef.current;
    try {
      canvas?.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }

    if (activeTool === 'highlighter') {
      const { mainBuffer, strokeBuffer } = ensureBuffers();
      const mCtx = mainBuffer.getContext('2d');
      const sCtx = strokeBuffer.getContext('2d');
      if (mCtx && sCtx) {
        mCtx.save();
        mCtx.globalCompositeOperation = 'source-over';
        mCtx.globalAlpha = 0.35;
        mCtx.drawImage(strokeBuffer, 0, 0);
        mCtx.restore();
        sCtx.clearRect(0, 0, strokeBuffer.width, strokeBuffer.height);
        renderCanvas();
      }
    }

    isDrawingRef.current = false;
    strokePointsRef.current = [];
    void saveAnnotations(true);
  };

  const handleContainerClick = (e: ReactMouseEvent<HTMLElement>) => {
    if (activeTool !== 'text') return;
    if ((e.target as HTMLElement).closest('.user-text-wrapper')) return;
    const container = readerContainerRef.current;
    if (!container) return;
    e.stopPropagation();

    const rect = container.getBoundingClientRect();
    const x = Math.max(8, Math.min(e.clientX - rect.left, Math.max(8, rect.width - 240)));
    const y = Math.max(8, Math.min(e.clientY - rect.top, Math.max(8, rect.height - 60)));
    setTextBox({ x, y, value: '' });
  };

  const commitTextBox = () => {
    if (!textBox) return;
    const val = textBox.value.trim();
    if (val !== '') {
      resizeCanvas(true);
      const { mainBuffer } = ensureBuffers();
      const mCtx = mainBuffer.getContext('2d');
      if (mCtx) {
        mCtx.save();
        mCtx.globalCompositeOperation = 'source-over';
        mCtx.globalAlpha = 1.0;
        mCtx.font = `bold ${fontSize}px sans-serif`;
        mCtx.fillStyle = drawColor;
        mCtx.textBaseline = 'top';
        mCtx.fillText(val, textBox.x + 6, textBox.y + 4);
        mCtx.restore();
        renderCanvas();
        void saveAnnotations(true);
      }
    }
    setTextBox(null);
  };

  const handleClearAnnotations = () => {
    onConfirm(
      'Limpiar anotaciones',
      '¿Deseas borrar todos los trazos y notas de esta canción?',
      () => {
        const { mainBuffer } = ensureBuffers();
        mainBuffer.getContext('2d')?.clearRect(0, 0, mainBuffer.width, mainBuffer.height);
        renderCanvas();
        setTextBox(null);
        void saveAnnotations(true);
      },
      true
    );
  };

  const netTranspose = transpose - capo;
  const origRootIndex = useMemo(() => getRootIndex(song.originalKey), [song.originalKey]);
  const calculatedKey = useMemo(
    () => getCalculatedKey(song.originalKey, transpose),
    [song.originalKey, transpose]
  );

  const currentSliderValue =
    activeTool === 'text'
      ? fontSize
      : activeTool === 'highlighter'
        ? highlighterSize
        : penSize;

  const currentSliderTitle =
    activeTool === 'text'
      ? 'Tamaño Texto'
      : activeTool === 'highlighter'
        ? 'Grosor Resaltador'
        : 'Grosor Trazo';

  const networkBadgeClasses =
    networkStatusTone === 'offline'
      ? 'bg-amber-950/80 text-amber-300 border-amber-700/60'
      : networkStatusTone === 'syncing'
        ? 'bg-sky-950/80 text-sky-300 border-sky-700/60'
        : networkStatusTone === 'pending'
          ? 'bg-indigo-950/80 text-indigo-300 border-indigo-700/60'
          : 'bg-emerald-950/70 text-emerald-400 border-emerald-800/60';

  const handleDownloadPDF = async () => {
    if (!printSheetRef.current) return;
    try {
      const html2pdfMod = await import('html2pdf.js');
      const html2pdfFn = (html2pdfMod.default || html2pdfMod) as unknown as () => {
        set: (opts: Record<string, unknown>) => {
          from: (el: HTMLElement) => { save: () => Promise<void> | void };
        };
      };
      await html2pdfFn()
        .set({
          margin: [10, 10, 10, 10],
          filename: `${song.title}.pdf`,
          html2canvas: { scale: 2 },
        })
        .from(printSheetRef.current)
        .save();
    } catch {
      onNotify('No se pudo generar el PDF. Usa imprimir del navegador.', 'error');
    }
  };

  const handleDownloadImage = () => {
    const out = document.createElement('canvas');
    out.width = 1200;
    out.height = Math.max(1600, 320 + (song.sections?.length || 1) * 260);
    const ctx = out.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, out.width, out.height);

    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 38px monospace';
    ctx.fillText(song.title, 80, 110);
    ctx.fillStyle = '#64748B';
    ctx.font = 'bold 22px monospace';
    ctx.fillText(song.artist, 80, 145);

    let cursorY = 220;
    (song.sections || []).forEach((sec) => {
      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold 18px monospace';
      ctx.fillText(`${sec.code} - ${sec.label}`, 95, cursorY);
      cursorY += 40;
      (sec.lines || []).forEach((lineText) => {
        const transposedLine = transposeChordLine(lineText, netTranspose);
        if (!settings.onlyLyrics || !transposedLine.includes('{')) {
          ctx.fillText(transposedLine.replace(/\{(.*?)\}/g, '$1'), 95, cursorY);
          cursorY += 30;
        }
      });
      cursorY += 20;
    });

    const a = document.createElement('a');
    a.href = out.toDataURL('image/png');
    a.download = `${song.title}.png`;
    a.click();
  };

  const syncDotClass =
    liveRole === 'master'
      ? 'bg-amber-400 animate-pulse'
      : liveRole === 'slave'
        ? 'bg-sky-400 animate-pulse'
        : 'bg-zinc-500';

  const syncBadgeLabel =
    liveRole === 'master'
      ? liveRoomCode
        ? `MAESTRO · ${liveRoomCode}`
        : 'MAESTRO'
      : liveRole === 'slave'
        ? liveRoomCode
          ? `ESCLAVO · ${liveRoomCode}`
          : 'ESCLAVO'
        : 'LIBRE';

  const syncBadgeTextClass =
    liveRole === 'master'
      ? 'text-amber-400'
      : liveRole === 'slave'
        ? 'text-sky-400'
        : 'text-zinc-300';

  return (
    <div className="flex-1 flex flex-col relative">
      {/* Encabezado Sticky */}
      <header
        ref={headerRef}
        className="sticky top-0 z-40 bg-stage-bg/90 backdrop-blur-md border-b border-stage-cardBorder px-4 py-2.5 shadow-sm no-print"
      >
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={handleBackClick}
              title="Regresar al repertorio"
              className="p-2 rounded-xl bg-stage-card border border-stage-cardBorder text-zinc-400 hover:text-white transition cursor-pointer shrink-0"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            {eventPlaylist && eventPlaylist.length > 0 && (
              <div className="flex items-center gap-1.5 bg-stage-card border border-stage-cardBorder px-2.5 py-1 rounded-xl text-xs shrink-0">
                <button
                  type="button"
                  onClick={onPrevEventSong}
                  className="p-1 hover:text-indigo-400 transition cursor-pointer"
                  title="Canción Anterior"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <select
                  value={eventIndex}
                  onChange={(e) => onJumpToEventSong(parseInt(e.target.value, 10))}
                  className="bg-zinc-900 text-zinc-200 border border-zinc-800 rounded-lg px-2 py-0.5 font-mono text-[11px] max-w-[150px] sm:max-w-[200px] focus:outline-none focus:border-indigo-500 cursor-pointer"
                >
                  {eventPlaylist.map((sId, idx) => {
                    const found = allSongs.find((s) => s.id === sId);
                    return (
                      <option key={`${sId}-${idx}`} value={idx}>
                        {idx + 1}. {found ? found.title : `Canción ${idx + 1}`}
                      </option>
                    );
                  })}
                </select>
                <span className="font-mono text-zinc-400 text-[11px] px-1">
                  {eventIndex + 1} / {eventPlaylist.length}
                </span>
                <button
                  type="button"
                  onClick={onNextEventSong}
                  className="p-1 hover:text-indigo-400 transition cursor-pointer"
                  title="Siguiente Canción"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1 scroll-smooth max-w-xs sm:max-w-sm md:max-w-md">
              {(song.sections || []).map((sec, index) => {
                const secDomId = sec.id || `sec-${index}-${sec.code || 'S'}`;
                return (
                  <button
                    key={secDomId}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSectionActivate(secDomId, sec.code, index);
                      scrollToSection(secDomId, isApplyingRemoteSync);
                    }}
                    className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold transition transform active:scale-95 whitespace-nowrap shadow-sm cursor-pointer ${getBadgeClasses(
                      sec.type
                    )}`}
                  >
                    <span>{sec.code}</span>
                    {sec.count && (
                      <span className="opacity-75 text-[10px] bg-black/20 px-1 rounded">
                        × {sec.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Controles Superiores */}
          <div className="flex flex-wrap items-center gap-1.5 shrink-0 bg-stage-card border border-stage-cardBorder rounded-xl p-1 relative">
            {/* Sync Maestro / Esclavo */}
            <div className="relative">
              <button
                type="button"
                onClick={(e) => togglePopover('sync', e)}
                title="Sincronización Maestro / Esclavo"
                className="px-2.5 py-1.5 bg-zinc-900/90 hover:bg-zinc-800 border border-zinc-800 rounded-lg flex items-center gap-1.5 transition text-xs font-mono font-bold shadow-sm cursor-pointer"
              >
                <span className={`w-2 h-2 rounded-full ${syncDotClass}`} />
                <span className={syncBadgeTextClass}>{syncBadgeLabel}</span>
              </button>

              {openPopover === 'sync' && (
                <div
                  style={{ top: `${syncMenuTop}px` }}
                  onClick={(e) => e.stopPropagation()}
                  className="fixed left-1/2 -translate-x-1/2 bg-gray-950/95 backdrop-blur-xl border border-white/10 rounded-xl p-3.5 shadow-2xl z-50 w-64 max-w-[92vw] space-y-3 text-xs"
                >
                  <div className="flex items-center justify-between border-b border-white/10 pb-1.5">
                    <span className="text-[10px] font-mono tracking-wider text-zinc-400 uppercase font-bold">
                      Modo en Vivo
                    </span>
                    <span className="text-[10px] font-mono text-sky-400 font-bold">
                      {liveRoomCode ? `Sala: ${liveRoomCode}` : 'Sin sala'}
                    </span>
                  </div>

                  <div>
                    <label className="text-[10px] font-mono text-zinc-400 uppercase block mb-1">
                      Código de Sala Rápido
                    </label>
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={liveRoomCode}
                        onChange={(e) =>
                          onLiveRoomInputChange(e.target.value.toUpperCase())
                        }
                        placeholder="EJ. BANDA1"
                        maxLength={12}
                        className="flex-1 min-w-0 bg-zinc-900 border border-zinc-800 rounded-lg px-2.5 py-1.5 font-mono font-bold text-white uppercase focus:outline-none focus:border-sky-500"
                      />
                      <button
                        type="button"
                        onClick={onGenerateRoomCode}
                        title="Generar código"
                        className="px-2 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-lg border border-zinc-700 shrink-0 cursor-pointer"
                      >
                        <Dice5 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      onClick={() => onSetLiveRole('master', liveRoomCode)}
                      className={`py-1.5 rounded-lg font-mono font-bold text-[10px] transition border cursor-pointer ${
                        liveRole === 'master'
                          ? 'bg-amber-500 text-black border-amber-400'
                          : 'bg-zinc-900 text-zinc-300 border-zinc-800 hover:bg-zinc-800'
                      }`}
                    >
                      MAESTRO
                    </button>
                    <button
                      type="button"
                      onClick={() => onSetLiveRole('slave', liveRoomCode)}
                      className={`py-1.5 rounded-lg font-mono font-bold text-[10px] transition border cursor-pointer ${
                        liveRole === 'slave'
                          ? 'bg-sky-500 text-black border-sky-400'
                          : 'bg-zinc-900 text-zinc-300 border-zinc-800 hover:bg-zinc-800'
                      }`}
                    >
                      ESCLAVO
                    </button>
                    <button
                      type="button"
                      onClick={() => onSetLiveRole('off', liveRoomCode)}
                      className={`py-1.5 rounded-lg font-mono font-bold text-[10px] transition border cursor-pointer ${
                        liveRole === 'off'
                          ? 'bg-zinc-700 text-white border-zinc-600'
                          : 'bg-zinc-900 text-zinc-400 border-zinc-800 hover:bg-zinc-800'
                      }`}
                    >
                      LIBRE
                    </button>
                  </div>

                  {liveRole === 'master' && (
                    <button
                      type="button"
                      onClick={() => onPushLiveState(true)}
                      className="w-full py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-black font-mono font-black text-[10px] uppercase transition shadow-sm cursor-pointer"
                    >
                      Enviar Canción Actual
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="h-4 w-px bg-zinc-800 mx-0.5" />

            {/* Anotar */}
            <button
              type="button"
              onClick={handleToggleToolbar}
              title="Modo Anotar"
              className="btn-futuristic p-2 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 rounded-lg flex items-center justify-center shadow-sm cursor-pointer"
            >
              <Pencil className="w-4 h-4" />
            </button>

            <div className="h-4 w-px bg-zinc-800 mx-0.5" />

            {/* Control de Tono */}
            <div className="relative">
              <button
                type="button"
                onClick={(e) => togglePopover('key', e)}
                title="Cambiar Tono"
                className="px-2.5 py-1.5 bg-zinc-900/80 hover:bg-zinc-800 border border-zinc-800 rounded-lg flex items-center gap-1.5 transition text-xs shadow-sm cursor-pointer"
              >
                <Music className="w-3.5 h-3.5 text-indigo-400" />
                <span
                  className={`font-mono font-bold ${
                    transpose !== 0 ? 'text-amber-400' : 'text-indigo-400'
                  }`}
                >
                  {calculatedKey}
                </span>
              </button>

              {openPopover === 'key' && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="absolute right-0 top-full mt-2 bg-gray-950/95 backdrop-blur-xl border border-white/10 rounded-xl p-3 shadow-2xl z-50 w-52 space-y-2"
                >
                  <div className="flex items-center justify-between border-b border-white/10 pb-1.5">
                    <span className="text-[10px] font-mono tracking-wider text-zinc-400 uppercase font-semibold">
                      Tonalidad
                    </span>
                    <span className="text-[9px] font-mono text-indigo-300">
                      Orig: {song.originalKey}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {CHROMATIC_SCALE.map((note, idx) => {
                      const steps = idx - origRootIndex;
                      const isSelected =
                        ((transpose % 12) + 12) % 12 === ((steps % 12) + 12) % 12;
                      return (
                        <button
                          key={note}
                          type="button"
                          onClick={() => {
                            setTranspose(steps);
                            setOpenPopover(null);
                          }}
                          className={`py-1.5 text-xs font-mono font-bold rounded-lg border transition cursor-pointer ${
                            isSelected
                              ? 'bg-indigo-600 text-white border-indigo-500 shadow-sm'
                              : 'bg-zinc-900/90 text-zinc-300 hover:text-white hover:bg-zinc-800 border-zinc-800'
                          }`}
                        >
                          {note}
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setTranspose(0);
                      setOpenPopover(null);
                    }}
                    className="w-full py-1 text-[10px] font-mono font-bold bg-zinc-800/80 hover:bg-zinc-700 text-zinc-300 hover:text-white rounded-lg border border-zinc-700/50 transition cursor-pointer"
                  >
                    Restablecer Original
                  </button>
                </div>
              )}
            </div>

            {/* Control de Capo */}
            <div className="relative">
              <button
                type="button"
                onClick={(e) => togglePopover('capo', e)}
                title="Cejilla / Capodastro"
                className="px-2.5 py-1.5 bg-zinc-900/80 hover:bg-zinc-800 border border-zinc-800 rounded-lg flex items-center gap-1.5 transition text-xs shadow-sm cursor-pointer"
              >
                <span className="text-[10px] font-mono font-bold text-amber-400">
                  C
                </span>
                <span className="font-mono font-bold text-amber-400">{capo}</span>
              </button>

              {openPopover === 'capo' && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="absolute right-0 top-full mt-2 bg-gray-950/95 backdrop-blur-xl border border-white/10 rounded-xl p-3 shadow-2xl z-50 w-36 space-y-2"
                >
                  <div className="border-b border-white/10 pb-1.5">
                    <span className="text-[10px] font-mono tracking-wider text-zinc-400 uppercase font-semibold">
                      Traste Capo
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[0, 1, 2, 3, 4, 5].map((val) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => {
                          setCapo(val);
                          setOpenPopover(null);
                        }}
                        className={`py-1 text-xs font-mono font-bold rounded-lg border cursor-pointer transition ${
                          capo === val
                            ? 'bg-amber-500 text-black border-amber-400'
                            : 'bg-zinc-900 text-white border-zinc-800 hover:bg-zinc-800'
                        }`}
                      >
                        {val}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="h-4 w-px bg-zinc-800 mx-0.5" />

            {/* Editar */}
            <button
              type="button"
              onClick={onEditSong}
              title="Editar Canción"
              className="p-2 rounded-lg bg-zinc-900/50 hover:bg-zinc-800 text-zinc-300 hover:text-white transition flex items-center justify-center border border-zinc-800 cursor-pointer"
            >
              <SquarePen className="w-4 h-4 text-amber-400" />
            </button>

            {/* Imprimir / PDF */}
            <button
              type="button"
              onClick={() => setPrintOpen(true)}
              title="Imprimir / PDF"
              className="p-2 rounded-lg bg-zinc-900/50 hover:bg-zinc-800 text-zinc-300 hover:text-white transition flex items-center justify-center border border-zinc-800 cursor-pointer"
            >
              <Printer className="w-4 h-4 text-emerald-400" />
            </button>

            {/* Ajustes */}
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              title="Ajustes"
              className="p-2 rounded-lg bg-zinc-900/50 hover:bg-zinc-800 text-zinc-300 hover:text-white transition flex items-center justify-center border border-zinc-800 cursor-pointer"
            >
              <SlidersHorizontal className="w-4 h-4 text-indigo-400" />
            </button>

            <div className="h-4 w-px bg-zinc-800 mx-0.5" />

            {/* Auto-scroll toggle */}
            <button
              type="button"
              onClick={(e) => togglePopover('scroll', e)}
              title="Desplazamiento Automático"
              className="p-2 rounded-lg bg-zinc-900/50 hover:bg-zinc-800 text-zinc-300 hover:text-white transition flex items-center justify-center border border-zinc-800 cursor-pointer"
            >
              <ChevronDown className="w-4 h-4 text-blue-400" />
            </button>
          </div>
        </div>
      </header>

      {/* Contenido Principal del Atril */}
      <main
        ref={readerContainerRef}
        onClick={handleContainerClick}
        className={`flex-1 max-w-5xl w-full mx-auto p-4 md:p-6 pb-40 space-y-4 relative ${
          settings.chordWeight === 'bold' ? 'chords-bold' : 'chords-normal'
        } ${settings.lyricWeight === 'bold' ? 'lyrics-bold' : 'lyrics-normal'} ${
          settings.textSize
        } ${settings.onlyLyrics ? 'lyrics-only' : ''}`}
      >
        <div className="flex flex-wrap items-center justify-between gap-4 mb-2 px-1">
          <div>
            <h1 className="text-2xl md:text-3xl font-black tracking-tight text-white">
              {song.title}
            </h1>
            <p className="text-xs font-semibold text-zinc-400 mt-0.5 uppercase tracking-wider">
              {song.artist}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-400 font-mono bg-stage-card px-3 py-1.5 rounded-xl border border-stage-cardBorder">
            <span>
              Tempo:{' '}
              <strong className="text-white">{song.bpm || '--'} BPM</strong>
            </span>
            <span>•</span>
            <span>
              Compás:{' '}
              <strong className="text-white">{song.timeSig || '4/4'}</strong>
            </span>
            <span>•</span>
            <span>
              Tono: <strong className="text-white">{song.originalKey}</strong>
            </span>
            <span>•</span>
            <span className="font-mono text-[11px]">
              ESTADO:{' '}
              {activeTool ? (
                <strong className="text-indigo-400 font-medium">
                  {activeTool.toUpperCase()}
                </strong>
              ) : (
                <strong className="text-emerald-400 font-medium">LECTURA</strong>
              )}
            </span>
            <span
              className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-bold border ${networkBadgeClasses}`}
            >
              {networkStatusText}
            </span>
          </div>
        </div>

        {/* Secciones */}
        <div className="space-y-4 relative">
          {(song.sections || []).map((sec, index) => {
            const secDomId = sec.id || `sec-${index}-${sec.code || 'S'}`;
            const isActive = activeSectionId === secDomId;
            return (
              <div
                key={secDomId}
                id={secDomId}
                data-sec-code={sec.code || ''}
                data-sec-index={index}
                onClick={(e) => {
                  if (activeTool === 'text') return;
                  e.stopPropagation();
                  if (liveRole === 'master' && !isApplyingRemoteSync) {
                    onSectionActivate(secDomId, sec.code, index);
                  }
                }}
                className={`section-card ${
                  isActive ? 'section-active-live' : ''
                } bg-stage-card border border-stage-cardBorder rounded-2xl p-4 md:p-5 shadow-sm scroll-mt-20 transition-all`}
              >
                <div
                  className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold ${getBadgeClasses(
                    sec.type
                  )} mb-3 shadow-sm`}
                >
                  <span>{sec.code}</span>
                  <span className="font-medium opacity-90">{sec.label}</span>
                  {sec.count && (
                    <span className="opacity-80 text-[11px] ml-0.5 bg-black/15 px-1 rounded">
                      × {sec.count}
                    </span>
                  )}
                </div>

                <div className="space-y-1">
                  {(sec.lines || []).map((lineText, lineIdx) => {
                    const transposed = transposeChordLine(lineText, netTranspose);
                    const tokens = tokenizeChordLine(transposed);
                    return (
                      <div key={lineIdx} className="chord-lyric-block">
                        {tokens.map((tok, tIdx) =>
                          tok.type === 'chord' ? (
                            <span key={tIdx} className="chord-item">
                              {tok.text}
                            </span>
                          ) : (
                            <span key={tIdx} className="lyric-item">
                              {tok.text}
                            </span>
                          )
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* Canvas de Anotaciones */}
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          style={{
            touchAction: activeTool && activeTool !== 'text' ? 'none' : 'auto',
          }}
          className={`absolute inset-0 w-full h-full z-30 ${
            activeTool && activeTool !== 'text'
              ? 'pointer-events-auto cursor-crosshair'
              : 'pointer-events-none'
          }`}
        />

        {/* Caja de texto flotante */}
        {textBox && (
          <div
            className="user-text-wrapper absolute z-[70] flex items-center gap-1.5"
            style={{ left: `${textBox.x}px`, top: `${textBox.y}px` }}
            onClick={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
          >
            <input
              ref={textInputRef}
              type="text"
              value={textBox.value}
              onChange={(e) =>
                setTextBox((prev) =>
                  prev ? { ...prev, value: e.target.value } : null
                )
              }
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  commitTextBox();
                } else if (e.key === 'Escape') {
                  setTextBox(null);
                }
              }}
              placeholder="Escribe nota..."
              autoComplete="off"
              className="user-text-input outline-none font-sans font-bold"
              style={{ color: drawColor, fontSize: `${fontSize}px` }}
            />
            <button
              type="button"
              onClick={commitTextBox}
              className="px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow-lg cursor-pointer"
            >
              ✓
            </button>
            <button
              type="button"
              onClick={() => setTextBox(null)}
              className="px-2.5 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-bold text-xs shadow-lg cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}
      </main>

      {/* Menú Emergente de Auto-Scroll */}
      {openPopover === 'scroll' && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="fixed bottom-6 left-1/2 -translate-x-1/2 bg-gray-950/95 backdrop-blur-xl border border-white/10 rounded-2xl px-5 py-3 shadow-[0_10px_30px_rgba(0,0,0,0.8)] z-50 flex items-center gap-4 no-print"
        >
          <div className="flex flex-col gap-1">
            <span className="text-[9px] uppercase tracking-wider text-zinc-400 font-mono font-semibold">
              Velocidad
            </span>
            <select
              value={scrollSpeed}
              onChange={(e) => setScrollSpeed(parseInt(e.target.value, 10))}
              className="bg-zinc-800 text-xs text-white rounded-lg px-2 py-1.5 focus:outline-none border border-zinc-700 font-semibold cursor-pointer"
            >
              <option value={0}>0 (Parado)</option>
              <option value={1}>1</option>
              <option value={2}>2</option>
              <option value={3}>3</option>
              <option value={4}>4</option>
              <option value={5}>5 (Rápido)</option>
            </select>
          </div>
          <div className="h-8 w-px bg-zinc-800" />
          <div className="flex flex-col gap-1">
            <span className="text-[9px] uppercase tracking-wider text-zinc-400 font-mono font-semibold">
              Estado
            </span>
            <button
              type="button"
              onClick={toggleAutoScroll}
              title="Reproducir / Pausar"
              className={`flex items-center justify-center p-2 rounded-xl text-white transition shadow-sm cursor-pointer ${
                isScrolling
                  ? 'bg-red-600 hover:bg-red-500'
                  : 'bg-indigo-600 hover:bg-indigo-500'
              }`}
            >
              {isScrolling ? (
                <Pause className="w-5 h-5" />
              ) : (
                <Play className="w-5 h-5" />
              )}
            </button>
          </div>
        </div>
      )}

      {/* Barra Flotante de Anotaciones */}
      {toolbarOpen && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="fixed bottom-6 left-1/2 -translate-x-1/2 bg-gray-950/80 backdrop-blur-xl border border-white/10 px-3 py-2 rounded-full shadow-[0_0_25px_rgba(0,0,0,0.5)] flex items-center space-x-1.5 z-50 transition-all duration-300 no-print"
        >
          <button
            type="button"
            onClick={() => handleSelectTool('pen')}
            title="Lápiz"
            className={`btn-futuristic p-2 rounded-full transition-colors cursor-pointer ${
              activeTool === 'pen'
                ? 'bg-indigo-500/20 text-indigo-400 border border-indigo-500/40'
                : 'text-gray-400 hover:text-white'
            }`}
          >
            <Pencil className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => handleSelectTool('highlighter')}
            title="Marcador"
            className={`btn-futuristic p-2 rounded-full transition-colors cursor-pointer ${
              activeTool === 'highlighter'
                ? 'bg-indigo-500/20 text-indigo-400 border border-indigo-500/40'
                : 'text-gray-400 hover:text-white'
            }`}
          >
            <Highlighter className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => handleSelectTool('text')}
            title="Texto"
            className={`btn-futuristic px-2.5 py-1.5 rounded-full transition-colors font-mono font-bold text-xs cursor-pointer ${
              activeTool === 'text'
                ? 'bg-indigo-500/20 text-indigo-400 border border-indigo-500/40'
                : 'text-gray-400 hover:text-white'
            }`}
          >
            T
          </button>
          <button
            type="button"
            onClick={() => handleSelectTool('eraser')}
            title="Goma"
            className={`btn-futuristic p-2 rounded-full transition-colors cursor-pointer ${
              activeTool === 'eraser'
                ? 'bg-indigo-500/20 text-indigo-400 border border-indigo-500/40'
                : 'text-gray-400 hover:text-white'
            }`}
          >
            <Eraser className="w-4 h-4" />
          </button>

          <div className="h-4 w-px bg-white/10 mx-1" />

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setConfigOpen((prev) => !prev);
            }}
            style={{ backgroundColor: drawColor }}
            title="Color"
            className="btn-futuristic w-5 h-5 rounded-full border border-white/40 shadow-sm transition-transform hover:scale-110 cursor-pointer"
          />
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setConfigOpen((prev) => !prev);
            }}
            className="btn-futuristic font-mono text-[10px] font-medium bg-white/5 hover:bg-white/10 px-2 py-1 rounded-full text-gray-300 border border-white/5 cursor-pointer"
          >
            {currentSliderValue}px
          </button>

          <div className="h-4 w-px bg-white/10 mx-1" />

          <button
            type="button"
            onClick={handleClearAnnotations}
            title="Limpiar todo"
            className="btn-futuristic p-2 rounded-full text-red-400/70 hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Menú de Configuración de Trazos */}
      {toolbarOpen && configOpen && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="fixed bottom-20 left-1/2 -translate-x-1/2 bg-gray-950/90 backdrop-blur-xl border border-white/10 rounded-2xl p-4 shadow-[0_10px_30px_rgba(0,0,0,0.8)] z-50 w-64 space-y-4 no-print"
        >
          <div>
            <label className="block text-[10px] font-mono tracking-widest text-gray-400 mb-2 uppercase">
              Color
            </label>
            <div className="grid grid-cols-5 gap-2">
              {ANNOTATION_COLORS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => {
                    setDrawColor(hex);
                    setConfigOpen(false);
                  }}
                  style={{ backgroundColor: hex }}
                  className="w-6 h-6 rounded-full border border-white/25 cursor-pointer transition-transform hover:scale-110"
                />
              ))}
            </div>
          </div>
          <div>
            <div className="flex justify-between text-[10px] font-mono text-gray-400 mb-1">
              <span>{currentSliderTitle}</span>
              <span>{currentSliderValue} pt</span>
            </div>
            <input
              type="range"
              min={activeTool === 'text' ? 12 : activeTool === 'highlighter' ? 10 : 1}
              max={activeTool === 'text' ? 60 : activeTool === 'highlighter' ? 50 : 40}
              value={currentSliderValue}
              onChange={(e) => {
                const v = parseInt(e.target.value, 10);
                if (activeTool === 'text') setFontSize(v);
                else if (activeTool === 'highlighter') setHighlighterSize(v);
                else setPenSize(v);
              }}
              className="w-full h-1 bg-gray-800 rounded-lg appearance-none cursor-pointer accent-indigo-500"
            />
          </div>
        </div>
      )}

      {/* Modal Ajustes */}
      {settingsOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 no-print">
          <div className="bg-stage-card border border-stage-cardBorder rounded-2xl max-w-sm w-full p-6 shadow-2xl flex flex-col gap-5 text-zinc-200">
            <div className="flex items-center justify-between border-b border-stage-cardBorder pb-3">
              <h3 className="text-sm font-black uppercase tracking-wider text-white">
                Ajustes de visualización
              </h3>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="text-zinc-400 hover:text-white text-lg font-bold cursor-pointer"
              >
                &times;
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between bg-zinc-900/50 px-3.5 py-3 rounded-xl border border-zinc-800">
                <span className="font-medium">Solo letra (Cantantes)</span>
                <input
                  type="checkbox"
                  checked={settings.onlyLyrics}
                  onChange={(e) =>
                    onSettingsChange({ ...settings, onlyLyrics: e.target.checked })
                  }
                  className="w-4 h-4 rounded bg-zinc-900 border-zinc-700 accent-indigo-600 cursor-pointer"
                />
              </div>

              <div className="flex items-center justify-between bg-zinc-900/50 px-3.5 py-3 rounded-xl border border-zinc-800">
                <span className="font-medium">Color de Acordes</span>
                <input
                  type="color"
                  value={settings.chordColor}
                  onChange={(e) =>
                    onSettingsChange({ ...settings, chordColor: e.target.value })
                  }
                  className="w-7 h-7 rounded-lg bg-transparent cursor-pointer border border-zinc-700"
                />
              </div>

              <div className="flex items-center justify-between bg-zinc-900/50 px-3.5 py-3 rounded-xl border border-zinc-800">
                <span className="font-medium">Tamaño de texto</span>
                <select
                  value={settings.textSize}
                  onChange={(e) =>
                    onSettingsChange({
                      ...settings,
                      textSize: e.target.value as TextSizeClass,
                    })
                  }
                  className="bg-zinc-800 text-xs text-white rounded-lg px-2.5 py-1.5 focus:outline-none border border-zinc-700 font-semibold cursor-pointer"
                >
                  <option value="size-sm">Pequeño</option>
                  <option value="size-base">Mediano</option>
                  <option value="size-lg">Grande</option>
                  <option value="size-xl">Muy Grande</option>
                  <option value="size-2xl">Gigante</option>
                </select>
              </div>

              <div className="flex items-center justify-between bg-zinc-900/50 px-3.5 py-3 rounded-xl border border-zinc-800">
                <span className="font-medium">Estilo de Letra</span>
                <select
                  value={settings.lyricWeight}
                  onChange={(e) =>
                    onSettingsChange({
                      ...settings,
                      lyricWeight: e.target.value as FontWeightStyle,
                    })
                  }
                  className="bg-zinc-800 text-xs text-white rounded-lg px-2.5 py-1.5 focus:outline-none border border-zinc-700 font-semibold cursor-pointer"
                >
                  <option value="normal">Regular</option>
                  <option value="bold">Negrita</option>
                </select>
              </div>

              <div className="flex items-center justify-between bg-zinc-900/50 px-3.5 py-3 rounded-xl border border-zinc-800">
                <span className="font-medium">Estilo de Acordes</span>
                <select
                  value={settings.chordWeight}
                  onChange={(e) =>
                    onSettingsChange({
                      ...settings,
                      chordWeight: e.target.value as FontWeightStyle,
                    })
                  }
                  className="bg-zinc-800 text-xs text-white rounded-lg px-2.5 py-1.5 focus:outline-none border border-zinc-700 font-semibold cursor-pointer"
                >
                  <option value="normal">Regular</option>
                  <option value="bold">Negrita</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-bold text-white transition shadow-sm cursor-pointer"
              >
                Guardar y Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Imprimir / Exportar */}
      {printOpen && (
        <div
          id="printPreviewModal"
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-2 sm:p-4"
        >
          <div className="bg-white text-black rounded-2xl max-w-3xl w-full p-6 shadow-2xl flex flex-col max-h-[95vh]">
            <div className="flex items-center justify-between border-b border-zinc-200 pb-3 mb-4 no-print">
              <div>
                <h3 className="text-base font-black text-zinc-900">
                  Vista Previa de Exportación
                </h3>
                <p className="text-[11px] text-zinc-500">
                  Documento optimizado para impresión
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadPDF}
                  className="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-xs font-bold text-white transition shadow-sm cursor-pointer"
                >
                  PDF
                </button>
                <button
                  type="button"
                  onClick={handleDownloadImage}
                  className="px-3 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-xs font-bold text-white transition shadow-sm cursor-pointer"
                >
                  Imagen
                </button>
                <button
                  type="button"
                  onClick={() => setPrintOpen(false)}
                  className="p-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-700 font-bold text-xs ml-2 cursor-pointer"
                >
                  &times;
                </button>
              </div>
            </div>

            <div
              ref={printSheetRef}
              className="print-sheet flex-1 overflow-y-auto bg-white border border-zinc-200 rounded-xl p-6 space-y-4 font-mono text-sm text-zinc-900 shadow-inner"
            >
              <div className="border-b border-zinc-200 pb-3 mb-4 flex flex-wrap justify-between items-end gap-2">
                <div>
                  <h2 className="text-2xl font-black text-black">{song.title}</h2>
                  <p className="text-xs font-bold text-zinc-600 uppercase tracking-wider">
                    {song.artist}
                  </p>
                </div>
                <div className="text-[11px] font-bold text-zinc-700 bg-zinc-100 px-3 py-1 rounded-xl border border-zinc-200">
                  Tono: {song.originalKey} | Capo: {capo} | {song.bpm || '--'} BPM
                </div>
              </div>

              <div className="space-y-4">
                {(song.sections || []).map((sec) => (
                  <div
                    key={sec.id}
                    className="bg-white border border-zinc-200 rounded-xl p-3.5 shadow-sm"
                  >
                    <div className="text-[10px] font-black text-black uppercase bg-zinc-100 px-2.5 py-1 rounded-lg inline-block mb-2 border border-zinc-200">
                      {sec.code} - {sec.label}
                    </div>
                    <div className="space-y-1">
                      {(sec.lines || []).map((lineText, idx) => {
                        const transposed = transposeChordLine(lineText, netTranspose);
                        if (settings.onlyLyrics && transposed.includes('{')) {
                          return null;
                        }
                        const tokens = tokenizeChordLine(transposed);
                        return (
                          <div
                            key={idx}
                            className="chord-lyric-block text-sm whitespace-pre-wrap"
                          >
                            {tokens.map((tok, tIdx) =>
                              tok.type === 'chord' ? (
                                <span
                                  key={tIdx}
                                  style={{ color: '#000000', fontWeight: 900 }}
                                >
                                  {tok.text}
                                </span>
                              ) : (
                                <span key={tIdx} style={{ color: '#1e293b' }}>
                                  {tok.text}
                                </span>
                              )
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
