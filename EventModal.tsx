import { useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Search, X } from 'lucide-react';
import { BandEvent, EventSource, Song } from '../types/setlist';

interface EventModalProps {
  open: boolean;
  editingEvent: BandEvent | null;
  source: EventSource;
  songs: Song[];
  onClose: () => void;
  onSave: (payload: {
    editId: string | null;
    source: EventSource;
    name: string;
    date: string;
    notes: string;
    songIds: string[];
  }) => Promise<void>;
  onNotify: (text: string, tone?: 'info' | 'success' | 'error') => void;
}

export function EventModal({
  open,
  editingEvent,
  source,
  songs,
  onClose,
  onSave,
  onNotify,
}: EventModalProps) {
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  const [notes, setNotes] = useState('');
  const [search, setSearch] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setSearch('');
    setSaving(false);
    if (editingEvent) {
      setName(editingEvent.name || '');
      setDate(editingEvent.date || '');
      setNotes(editingEvent.notes || '');
      setSelectedOrder(Array.isArray(editingEvent.songIds) ? [...editingEvent.songIds] : []);
    } else {
      setName('');
      setDate('');
      setNotes('');
      setSelectedOrder([]);
    }
  }, [open, editingEvent]);

  const filteredSongs = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return songs;
    return songs.filter(
      (s) =>
        (s.title || '').toLowerCase().includes(q) ||
        (s.artist || '').toLowerCase().includes(q) ||
        (s.originalKey || '').toLowerCase().includes(q)
    );
  }, [songs, search]);

  if (!open) return null;

  const toggleSong = (songId: string) => {
    setSelectedOrder((prev) =>
      prev.includes(songId) ? prev.filter((id) => id !== songId) : [...prev, songId]
    );
  };

  const moveSong = (index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= selectedOrder.length) return;
    setSelectedOrder((prev) => {
      const next = [...prev];
      const temp = next[index];
      next[index] = next[target];
      next[target] = temp;
      return next;
    });
  };

  const removeSongAt = (index: number) => {
    setSelectedOrder((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSave = async () => {
    if (!name.trim()) {
      onNotify('Ingresa un nombre para el evento.', 'error');
      return;
    }
    setSaving(true);
    try {
      await onSave({
        editId: editingEvent ? editingEvent.id : null,
        source,
        name: name.trim(),
        date: date.trim(),
        notes: notes.trim(),
        songIds: selectedOrder,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-stage-card border border-stage-cardBorder rounded-2xl max-w-2xl w-full p-6 shadow-2xl flex flex-col gap-4 max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-stage-cardBorder pb-3">
          <h3 className="text-sm font-black uppercase tracking-wider text-white">
            {editingEvent
              ? source === 'band'
                ? 'Editar Evento de Banda'
                : 'Editar Evento'
              : 'Nuevo Evento'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-zinc-400 hover:text-white text-lg font-bold cursor-pointer"
          >
            &times;
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <div>
            <label className="text-zinc-400 font-semibold block mb-1">
              Nombre del Evento
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej. Culto Dominical"
              className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2.5 text-white focus:outline-none focus:border-indigo-500"
            />
          </div>
          <div>
            <label className="text-zinc-400 font-semibold block mb-1">
              Fecha / Hora
            </label>
            <input
              type="text"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              placeholder="Ej. Domingo 10:00 AM"
              className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2.5 text-white focus:outline-none focus:border-indigo-500"
            />
          </div>
        </div>

        <div className="text-xs">
          <label className="text-zinc-400 font-semibold block mb-1">
            Notas del Evento
          </label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Ej. Llegar 30 min antes"
            className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2.5 text-white focus:outline-none focus:border-indigo-500"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="space-y-2">
            <label className="text-zinc-400 font-semibold block">
              Buscar y tocar para agregar en orden
            </label>
            <div className="relative">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar canción, artista o tono..."
                className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 pl-9 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-indigo-500"
              />
              <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-2.5" />
            </div>

            <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-2.5 max-h-56 overflow-y-auto space-y-1.5">
              {filteredSongs.length === 0 ? (
                <p className="text-[11px] text-zinc-500 italic text-center py-6">
                  No hay canciones que coincidan con &ldquo;{search}&rdquo;.
                </p>
              ) : (
                filteredSongs.map((song) => {
                  const pos = selectedOrder.indexOf(song.id);
                  const isAdded = pos !== -1;
                  return (
                    <button
                      key={song.id}
                      type="button"
                      onClick={() => toggleSong(song.id)}
                      className={`w-full flex items-center justify-between gap-2 text-left px-2.5 py-2 rounded-lg border transition cursor-pointer ${
                        isAdded
                          ? 'bg-indigo-950/50 border-indigo-500/50 text-indigo-200'
                          : 'bg-zinc-950/60 hover:bg-zinc-800/80 border-zinc-800/80 text-zinc-200'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="truncate font-medium">{song.title}</div>
                        <div className="truncate text-[10px] text-zinc-500">
                          {song.artist || 'Sin artista'}
                          {song.originalKey ? ` • ${song.originalKey}` : ''}
                        </div>
                      </div>
                      <span
                        className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded shrink-0 ${
                          isAdded
                            ? 'bg-indigo-600 text-white'
                            : 'bg-zinc-800 text-zinc-400'
                        }`}
                      >
                        {isAdded ? `#${pos + 1} ✓` : '+ Agregar'}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-indigo-300 font-semibold block">
                Orden del Setlist ({selectedOrder.length})
              </label>
              <button
                type="button"
                onClick={() => setSelectedOrder([])}
                className="text-[10px] font-mono text-zinc-400 hover:text-red-400 transition cursor-pointer"
              >
                Limpiar
              </button>
            </div>
            <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-2.5 max-h-64 overflow-y-auto space-y-1.5">
              {selectedOrder.length === 0 ? (
                <p className="text-[11px] text-zinc-500 italic text-center py-6">
                  Toca canciones de la izquierda para armar tu setlist en orden.
                </p>
              ) : (
                selectedOrder.map((songId, idx) => {
                  const found = songs.find((s) => s.id === songId);
                  return (
                    <div
                      key={`${songId}-${idx}`}
                      className="flex items-center justify-between gap-2 bg-zinc-900 border border-zinc-800 rounded-lg px-2.5 py-1.5"
                    >
                      <span className="truncate font-medium text-white">
                        <strong className="text-indigo-400 font-mono mr-1.5">
                          {idx + 1}.
                        </strong>
                        {found ? found.title : 'Canción eliminada'}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => moveSong(idx, -1)}
                          disabled={idx === 0}
                          title="Subir"
                          className="p-1 rounded bg-zinc-800 hover:bg-zinc-700 disabled:opacity-30 text-zinc-200 cursor-pointer"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveSong(idx, 1)}
                          disabled={idx === selectedOrder.length - 1}
                          title="Bajar"
                          className="p-1 rounded bg-zinc-800 hover:bg-zinc-700 disabled:opacity-30 text-zinc-200 cursor-pointer"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeSongAt(idx)}
                          title="Quitar"
                          className="p-1 rounded bg-red-950/50 hover:bg-red-900/70 text-red-300 cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 text-xs border-t border-stage-cardBorder">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl bg-zinc-800 font-bold text-zinc-300 hover:bg-zinc-700 transition cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="px-5 py-2.5 rounded-xl bg-indigo-600 font-bold text-white hover:bg-indigo-500 disabled:opacity-60 transition shadow-sm cursor-pointer"
          >
            {saving ? 'Guardando...' : 'Guardar Evento'}
          </button>
        </div>
      </div>
    </div>
  );
}
