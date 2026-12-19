import { useMemo, useState } from 'react';
import { LogOut, Plus, Search } from 'lucide-react';
import {
  AppUser,
  BandData,
  BandEvent,
  EventSource,
  EventsScope,
  HomeTab,
  Song,
} from '../types/setlist';

interface HomeViewProps {
  user: AppUser;
  activeTab: HomeTab;
  eventsScope: EventsScope;
  songs: Song[];
  personalEvents: Record<string, BandEvent>;
  bandPublishedEvents: Record<string, BandEvent>;
  bandData: BandData | null;
  isLeader: boolean;
  onTabChange: (tab: HomeTab, scope?: EventsScope) => void;
  onEventsScopeChange: (scope: EventsScope) => void;
  onOpenCreateSong: () => void;
  onOpenCreateEvent: () => void;
  onLogout: () => void;
  onOpenSong: (songId: string) => void;
  onDeleteSong: (songId: string, isCustomized: boolean) => void;
  onStartEventPlaylist: (eventId: string, source: EventSource) => void;
  onOpenSongFromEvent: (eventId: string, source: EventSource, songIndex: number) => void;
  onEditEvent: (eventId: string, source: EventSource) => void;
  onDeleteEvent: (eventId: string) => void;
  onPublishEventToBand: (eventId: string) => void;
  onDeleteBandPublishedEvent: (eventId: string) => void;
  onCreateBand: (name: string, code: string) => Promise<void>;
  onJoinBand: (code: string) => Promise<void>;
  onUpdateMemberRole: (memberUid: string, role: 'leader' | 'musician') => Promise<void>;
  onLeaveBand: () => void;
}

export function HomeView({
  user,
  activeTab,
  eventsScope,
  songs,
  personalEvents,
  bandPublishedEvents,
  bandData,
  isLeader,
  onTabChange,
  onEventsScopeChange,
  onOpenCreateSong,
  onOpenCreateEvent,
  onLogout,
  onOpenSong,
  onDeleteSong,
  onStartEventPlaylist,
  onOpenSongFromEvent,
  onEditEvent,
  onDeleteEvent,
  onPublishEventToBand,
  onDeleteBandPublishedEvent,
  onCreateBand,
  onJoinBand,
  onUpdateMemberRole,
  onLeaveBand,
}: HomeViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [newBandName, setNewBandName] = useState('');
  const [newBandCode, setNewBandCode] = useState('');
  const [joinBandCode, setJoinBandCode] = useState('');

  const filteredSongs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return songs;
    return songs.filter(
      (s) =>
        (s.title || '').toLowerCase().includes(q) ||
        (s.artist || '').toLowerCase().includes(q)
    );
  }, [songs, searchQuery]);

  const sortedBandEvents = useMemo(() => {
    return Object.values(bandPublishedEvents).sort((a, b) => {
      const ta = a.publishedAt?.seconds ?? 0;
      const tb = b.publishedAt?.seconds ?? 0;
      if (tb !== ta) return tb - ta;
      return (a.name || '').localeCompare(b.name || '');
    });
  }, [bandPublishedEvents]);

  const sortedPersonalEvents = useMemo(() => {
    return Object.values(personalEvents).sort((a, b) =>
      (a.name || '').localeCompare(b.name || '')
    );
  }, [personalEvents]);

  const sessionLabel = user.isOfflineLocal
    ? 'Sesión: MODO SIN CONEXIÓN'
    : `Sesión: ${user.email || user.displayName || 'Músico'}`;

  const renderEventCard = (ev: BandEvent, source: EventSource) => {
    const borderHover =
      source === 'band' ? 'hover:border-sky-500/50' : 'hover:border-indigo-500/50';
    const btnColor =
      source === 'band'
        ? 'bg-sky-600 hover:bg-sky-500'
        : 'bg-indigo-600 hover:bg-indigo-500';

    return (
      <div
        key={`${source}-${ev.id}`}
        className={`bg-stage-card border border-stage-cardBorder rounded-2xl p-5 ${borderHover} transition flex flex-col justify-between gap-4 shadow-sm`}
      >
        <div>
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-base font-bold text-white">{ev.name}</h3>
            {source === 'band' ? (
              <span className="text-[10px] font-mono font-bold bg-sky-950/80 text-sky-300 px-2 py-0.5 rounded-lg border border-sky-800/60 shrink-0">
                {ev.bandName || 'Banda'}
              </span>
            ) : (
              <span className="text-[10px] font-mono font-bold bg-indigo-950 text-indigo-400 px-2 py-0.5 rounded-lg border border-indigo-800 shrink-0">
                {ev.date || 'Personal'}
              </span>
            )}
          </div>
          <p className="text-xs text-zinc-400 mt-0.5">{ev.notes || 'Sin notas'}</p>

          {ev.songIds && ev.songIds.length > 0 ? (
            <div className="space-y-1 my-2 bg-zinc-900/50 p-2 rounded-xl border border-zinc-800 text-xs">
              {ev.songIds.map((sId, idx) => {
                const found = songs.find((s) => s.id === sId);
                return (
                  <button
                    key={`${ev.id}-${sId}-${idx}`}
                    type="button"
                    onClick={() => onOpenSongFromEvent(ev.id, source, idx)}
                    className="w-full flex items-center justify-between gap-2 text-left px-2 py-1.5 rounded-lg hover:bg-zinc-800/80 text-zinc-200 hover:text-white font-medium transition group cursor-pointer"
                  >
                    <span className="truncate">
                      <strong className="text-zinc-500 font-mono mr-1">
                        {idx + 1}.
                      </strong>
                      {found ? found.title : 'Canción eliminada'}
                    </span>
                    <span className="flex items-center gap-1.5 shrink-0">
                      {found?.originalKey && (
                        <span className="text-[10px] font-mono text-indigo-400 bg-zinc-950 px-1.5 py-0.5 rounded border border-zinc-800">
                          {found.originalKey}
                        </span>
                      )}
                      <span className="text-[10px] text-indigo-400 opacity-80 group-hover:opacity-100">
                        Abrir →
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="text-[11px] text-zinc-500 italic my-2">
              Sin canciones asignadas
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stage-cardBorder pt-3 text-xs">
          <button
            type="button"
            onClick={() => onStartEventPlaylist(ev.id, source)}
            className={`px-3 py-1.5 rounded-lg ${btnColor} text-white font-bold transition shadow-sm flex items-center gap-1.5 cursor-pointer`}
          >
            Iniciar Evento
          </button>

          {source === 'personal' ? (
            <div className="flex flex-wrap items-center gap-1.5">
              {bandData && isLeader && (
                <button
                  type="button"
                  onClick={() => onPublishEventToBand(ev.id)}
                  className="px-2.5 py-1 rounded-lg bg-sky-950/60 hover:bg-sky-900/70 text-sky-300 transition text-xs font-semibold border border-sky-800/60 cursor-pointer"
                >
                  Publicar a Banda
                </button>
              )}
              <button
                type="button"
                onClick={() => onEditEvent(ev.id, 'personal')}
                className="px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-300 transition text-xs font-medium border border-zinc-800 cursor-pointer"
              >
                Editar
              </button>
              <button
                type="button"
                onClick={() => onDeleteEvent(ev.id)}
                className="px-2.5 py-1 rounded-lg bg-red-950/30 hover:bg-red-900/50 text-red-400 transition text-xs font-medium border border-red-900/30 cursor-pointer"
              >
                Eliminar
              </button>
            </div>
          ) : isLeader ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => onEditEvent(ev.id, 'band')}
                className="px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-300 transition text-xs font-medium border border-zinc-800 cursor-pointer"
              >
                Editar
              </button>
              <button
                type="button"
                onClick={() => onDeleteBandPublishedEvent(ev.id)}
                className="px-2.5 py-1 rounded-lg bg-red-950/30 hover:bg-red-900/50 text-red-400 transition text-xs font-medium border border-red-900/30 cursor-pointer"
              >
                Quitar de Banda
              </button>
            </div>
          ) : (
            <span className="text-[10px] font-mono text-zinc-400">
              {ev.date || 'Evento de banda'}
            </span>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="flex-1 max-w-6xl w-full mx-auto p-4 md:p-8 flex flex-col gap-6">
      {/* Encabezado */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-stage-cardBorder pb-6">
        <div>
          <h1 className="text-3xl font-black tracking-tight text-white flex items-center gap-3">
            <span className="w-2.5 h-7 bg-indigo-500 rounded-full inline-block" />
            Setlist
          </h1>
          <p className="text-xs text-zinc-400 mt-1 uppercase tracking-wider font-medium">
            {sessionLabel}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="bg-stage-card border border-stage-cardBorder rounded-xl p-1 flex items-center gap-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => onTabChange('songs')}
              className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                activeTab === 'songs'
                  ? 'bg-indigo-600 text-white'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              Repertorio
            </button>
            <button
              type="button"
              onClick={() => onTabChange('events', 'all')}
              className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                activeTab === 'events'
                  ? 'bg-indigo-600 text-white'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              Eventos
            </button>
            <button
              type="button"
              onClick={() => onTabChange('band')}
              className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                activeTab === 'band'
                  ? 'bg-indigo-600 text-white'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              Banda
            </button>
          </div>

          <button
            type="button"
            onClick={activeTab === 'events' ? onOpenCreateEvent : onOpenCreateSong}
            className="flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-zinc-100 hover:bg-white text-xs font-bold text-zinc-900 transition shadow-sm active:scale-95 cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>{activeTab === 'events' ? 'Nuevo Evento' : 'Nueva Canción'}</span>
          </button>

          <button
            type="button"
            onClick={onLogout}
            title="Cerrar sesión"
            className="p-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white transition border border-zinc-700 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Repertorio */}
      {activeTab === 'songs' && (
        <>
          <div className="relative">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar por título o artista..."
              className="w-full bg-stage-card border border-stage-cardBorder rounded-xl px-4 py-3 pl-11 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-indigo-500 transition shadow-inner"
            />
            <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-3.5" />
          </div>

          {filteredSongs.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredSongs.map((song) => (
                <div
                  key={song.id}
                  className="bg-stage-card border border-stage-cardBorder rounded-2xl p-5 hover:border-indigo-500/50 transition flex flex-col justify-between gap-4 group shadow-sm"
                >
                  <button
                    type="button"
                    onClick={() => onOpenSong(song.id)}
                    className="text-left cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-base font-bold text-white group-hover:text-indigo-400 transition">
                        {song.title}
                      </h3>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {song.isCustomized && (
                          <span className="text-[9px] bg-indigo-950 text-indigo-400 px-1.5 py-0.5 rounded border border-indigo-800 font-bold">
                            Personalizada
                          </span>
                        )}
                        <span className="text-[11px] font-mono font-bold bg-zinc-900 text-indigo-400 px-2 py-0.5 rounded-lg border border-zinc-800">
                          {song.originalKey}
                        </span>
                      </div>
                    </div>
                    <p className="text-xs text-zinc-400 mt-1 uppercase tracking-wider">
                      {song.artist}
                    </p>
                  </button>

                  <div className="flex items-center justify-between border-t border-stage-cardBorder pt-3 text-xs">
                    <span className="text-zinc-500 font-mono">
                      {song.bpm ? `${song.bpm} BPM` : 'Sin tempo'}
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeleteSong(song.id, Boolean(song.isCustomized))}
                      className="px-2.5 py-1 rounded-lg bg-red-950/30 hover:bg-red-900/50 text-red-400 transition text-xs font-medium border border-red-900/30 cursor-pointer"
                    >
                      Eliminar
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="bg-stage-card/50 border border-dashed border-zinc-800 rounded-2xl p-10 text-center text-xs text-zinc-500">
              {searchQuery.trim()
                ? `No se encontraron canciones que coincidan con "${searchQuery.trim()}".`
                : 'Aún no hay canciones en el repertorio. Pulsa "Nueva Canción" para crear la primera.'}
            </div>
          )}
        </>
      )}

      {/* Eventos */}
      {activeTab === 'events' && (
        <div className="space-y-8">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-stage-card/70 border border-stage-cardBorder rounded-2xl px-4 py-3">
            <div className="flex items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => onEventsScopeChange('all')}
                className={`px-3 py-1.5 rounded-lg font-bold transition cursor-pointer ${
                  eventsScope === 'all'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-zinc-900 text-zinc-400 hover:text-white border border-zinc-800'
                }`}
              >
                Todos ({sortedBandEvents.length + sortedPersonalEvents.length})
              </button>
              <button
                type="button"
                onClick={() => onEventsScopeChange('band')}
                className={`px-3 py-1.5 rounded-lg font-bold transition cursor-pointer ${
                  eventsScope === 'band'
                    ? 'bg-sky-600 text-white'
                    : 'bg-zinc-900 text-zinc-400 hover:text-white border border-zinc-800'
                }`}
              >
                Solo Banda ({sortedBandEvents.length})
              </button>
            </div>
            {bandData ? (
              <span className="text-[11px] font-mono text-sky-400">
                Banda activa: <strong>{bandData.name || bandData.code}</strong>
              </span>
            ) : (
              <span className="text-[11px] font-mono text-zinc-500">
                Sin banda vinculada
              </span>
            )}
          </div>

          {eventsScope === 'all' && (
            <section className="space-y-4">
              <div className="flex items-center justify-between border-b border-indigo-900/40 pb-2.5">
                <div className="flex items-center gap-2.5">
                  <span className="w-2.5 h-5 bg-indigo-500 rounded-full inline-block" />
                  <h2 className="text-base font-black text-white uppercase tracking-wider">
                    Mis Eventos / Generales
                  </h2>
                  <span className="text-xs font-mono font-bold bg-indigo-950/80 text-indigo-300 px-2 py-0.5 rounded-md border border-indigo-800/60">
                    {sortedPersonalEvents.length}
                  </span>
                </div>
                <span className="text-[11px] font-mono text-zinc-400">
                  Orden alfabético (A–Z)
                </span>
              </div>
              {sortedPersonalEvents.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {sortedPersonalEvents.map((ev) => renderEventCard(ev, 'personal'))}
                </div>
              ) : (
                <div className="bg-stage-card/50 border border-dashed border-zinc-800 rounded-2xl p-6 text-center text-xs text-zinc-500">
                  No tienes eventos personales guardados todavía.
                </div>
              )}
            </section>
          )}

          <section className="space-y-4">
            <div className="flex items-center justify-between border-b border-sky-900/50 pb-2.5">
              <div className="flex items-center gap-2.5">
                <span className="w-2.5 h-5 bg-sky-500 rounded-full inline-block" />
                <h2 className="text-base font-black text-white uppercase tracking-wider">
                  Eventos de la Banda
                </h2>
                <span className="text-xs font-mono font-bold bg-sky-950/80 text-sky-300 px-2 py-0.5 rounded-md border border-sky-800/60">
                  {sortedBandEvents.length}
                </span>
              </div>
              <span className="text-[11px] font-mono text-zinc-400">
                Ordenados por publicación
              </span>
            </div>
            {sortedBandEvents.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {sortedBandEvents.map((ev) => renderEventCard(ev, 'band'))}
              </div>
            ) : (
              <div className="bg-stage-card/50 border border-dashed border-zinc-800 rounded-2xl p-6 text-center text-xs text-zinc-500">
                {bandData
                  ? 'Aún no hay eventos publicados en esta banda.'
                  : 'Únete o crea una banda para ver eventos compartidos aquí.'}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Banda */}
      {activeTab === 'band' && (
        <div className="space-y-6">
          {!bandData ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-stage-card border border-stage-cardBorder rounded-2xl p-6 space-y-4">
                <div>
                  <h3 className="text-base font-black text-white">
                    Crear Banda (Rol: Líder)
                  </h3>
                  <p className="text-xs text-zinc-400 mt-1">
                    Crea tu grupo y publica eventos para que todos ensayen.
                  </p>
                </div>
                <div className="space-y-3 text-xs">
                  <div>
                    <label
                      htmlFor="newBandName"
                      className="text-zinc-400 font-semibold block mb-1"
                    >
                      Nombre de la Banda
                    </label>
                    <input
                      id="newBandName"
                      type="text"
                      value={newBandName}
                      onChange={(e) => setNewBandName(e.target.value)}
                      placeholder="Ej. Alabanza Principal"
                      className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-white focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="newBandCode"
                      className="text-zinc-400 font-semibold block mb-1"
                    >
                      Código de Banda (opcional)
                    </label>
                    <input
                      id="newBandCode"
                      type="text"
                      value={newBandCode}
                      onChange={(e) =>
                        setNewBandCode(e.target.value.toUpperCase())
                      }
                      placeholder="Ej. BANDA2026"
                      maxLength={12}
                      className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-white font-mono uppercase focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await onCreateBand(newBandName, newBandCode);
                    setNewBandName('');
                    setNewBandCode('');
                  }}
                  className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-bold text-white transition shadow-sm cursor-pointer"
                >
                  Crear Banda
                </button>
              </div>

              <div className="bg-stage-card border border-stage-cardBorder rounded-2xl p-6 space-y-4">
                <div>
                  <h3 className="text-base font-black text-white">
                    Unirse a una Banda (Rol: Músico)
                  </h3>
                  <p className="text-xs text-zinc-400 mt-1">
                    Ingresa el código que te comparta el líder de tu grupo.
                  </p>
                </div>
                <div className="space-y-3 text-xs">
                  <div>
                    <label
                      htmlFor="joinBandCode"
                      className="text-zinc-400 font-semibold block mb-1"
                    >
                      Código de Banda
                    </label>
                    <input
                      id="joinBandCode"
                      type="text"
                      value={joinBandCode}
                      onChange={(e) =>
                        setJoinBandCode(e.target.value.toUpperCase())
                      }
                      placeholder="Ej. BANDA2026"
                      maxLength={12}
                      className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-white font-mono uppercase focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await onJoinBand(joinBandCode);
                    setJoinBandCode('');
                  }}
                  className="w-full py-2.5 rounded-xl bg-zinc-100 hover:bg-white text-xs font-bold text-zinc-900 transition shadow-sm cursor-pointer"
                >
                  Unirme a la Banda
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="bg-stage-card border border-stage-cardBorder rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-xl font-black text-white">
                      {bandData.name || bandData.code}
                    </h3>
                    <span className="text-xs font-mono font-bold bg-indigo-950 text-indigo-300 px-2.5 py-0.5 rounded-lg border border-indigo-800">
                      Código: {bandData.code}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-400 mt-1">
                    Tu rol:{' '}
                    <strong className={isLeader ? 'text-amber-400' : 'text-sky-400'}>
                      {isLeader ? 'Líder' : 'Músico'}
                    </strong>{' '}
                    • Eventos publicados:{' '}
                    <strong className="text-white">{sortedBandEvents.length}</strong>
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onTabChange('events', 'band')}
                    className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-xs font-bold text-white transition cursor-pointer"
                  >
                    Ver Eventos de la Banda
                  </button>
                  <button
                    type="button"
                    onClick={onLeaveBand}
                    className="px-3.5 py-2 rounded-xl bg-red-950/40 hover:bg-red-900/60 text-red-300 text-xs font-bold border border-red-900/40 transition cursor-pointer"
                  >
                    Salir
                  </button>
                </div>
              </div>

              <div className="bg-stage-card border border-stage-cardBorder rounded-2xl p-6 space-y-3">
                <h4 className="text-xs font-mono uppercase tracking-wider text-zinc-400 font-bold">
                  Integrantes de la Banda
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {Object.entries(bandData.members || {}).map(([uid, info]) => {
                    const roleLabel = info.role === 'leader' ? 'Líder' : 'Músico';
                    const badgeClass =
                      info.role === 'leader'
                        ? 'bg-amber-950/80 text-amber-300 border-amber-800/60'
                        : 'bg-sky-950/80 text-sky-300 border-sky-800/60';

                    return (
                      <div
                        key={uid}
                        className="flex items-center justify-between bg-zinc-900/70 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-xs"
                      >
                        <span className="text-zinc-200 font-medium truncate pr-2">
                          {info.email || uid}
                        </span>
                        {isLeader && uid !== user.uid ? (
                          <select
                            value={info.role === 'leader' ? 'leader' : 'musician'}
                            onChange={(e) =>
                              onUpdateMemberRole(
                                uid,
                                e.target.value as 'leader' | 'musician'
                              )
                            }
                            className="bg-zinc-900 text-zinc-200 border border-zinc-700 rounded-lg px-2 py-1 text-[11px] font-mono cursor-pointer"
                          >
                            <option value="musician">Músico</option>
                            <option value="leader">Líder</option>
                          </select>
                        ) : (
                          <span
                            className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-md border ${badgeClass}`}
                          >
                            {roleLabel}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
