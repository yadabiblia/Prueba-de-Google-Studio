import { useEffect, useRef, useState } from 'react';
import { Eye, Sparkles } from 'lucide-react';
import {
  autoFormatChordPro,
  CHORD_MENUS_CONFIG,
  getBadgeClasses,
  isChordOnlyLine,
  parseChordProInput,
  parseInlineChordStacks,
  SECTION_MENUS_CONFIG,
  songSectionsToRawText,
  tokenizeChordLine,
} from '../lib/music';
import { Song } from '../types/setlist';

interface SongEditorModalProps {
  open: boolean;
  editingSong: Song | null;
  onClose: () => void;
  onSave: (payload: {
    editId: string | null;
    isCustomEdit: boolean;
    title: string;
    artist: string;
    originalKey: string;
    bpm: number;
    timeSig: string;
    content: string;
  }) => Promise<void>;
  onNotify: (text: string, tone?: 'info' | 'success' | 'error') => void;
}

export function SongEditorModal({
  open,
  editingSong,
  onClose,
  onSave,
  onNotify,
}: SongEditorModalProps) {
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [origKey, setOrigKey] = useState('');
  const [bpm, setBpm] = useState('');
  const [timeSig, setTimeSig] = useState('4/4');
  const [content, setContent] = useState('');
  const [saving, setSaving] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!open) return;
    if (editingSong) {
      setTitle(editingSong.title || '');
      setArtist(editingSong.artist || '');
      setOrigKey(editingSong.originalKey || 'C');
      setBpm(editingSong.bpm ? String(editingSong.bpm) : '');
      setTimeSig(editingSong.timeSig || '4/4');
      setContent(songSectionsToRawText(editingSong.sections));
    } else {
      setTitle('');
      setArtist('');
      setOrigKey('');
      setBpm('');
      setTimeSig('4/4');
      setContent('');
    }
    setSaving(false);
    setPreviewOpen(false);
  }, [open, editingSong]);

  if (!open) return null;

  const insertAtCursor = (insertion: string, cursorOffset = insertion.length) => {
    const textarea = textareaRef.current;
    const start = textarea ? textarea.selectionStart : content.length;
    const end = textarea ? textarea.selectionEnd : content.length;
    const next = content.substring(0, start) + insertion + content.substring(end);
    setContent(next);
    requestAnimationFrame(() => {
      if (textarea) {
        textarea.focus();
        textarea.selectionStart = textarea.selectionEnd = start + cursorOffset;
      }
    });
  };

  const handleAutoFormat = () => {
    if (!content.trim()) {
      onNotify('Primero pega la letra y los acordes en el cuadro de texto.', 'info');
      return;
    }
    setContent(autoFormatChordPro(content));
    onNotify('Acordes formateados.', 'success');
  };

  const handleSave = async () => {
    if (!title.trim() || !artist.trim()) {
      onNotify('Título y Artista requeridos.', 'error');
      return;
    }
    setSaving(true);
    try {
      await onSave({
        editId: editingSong ? editingSong.id : null,
        isCustomEdit: Boolean(editingSong),
        title: title.trim(),
        artist: artist.trim(),
        originalKey: origKey.trim() || 'C',
        bpm: parseInt(bpm, 10) || 70,
        timeSig: timeSig.trim() || '4/4',
        content,
      });
    } finally {
      setSaving(false);
    }
  };

  const previewSections = previewOpen ? parseChordProInput(content) : [];

  return (
    <>
      <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4">
        <div className="bg-stage-card border border-stage-cardBorder rounded-2xl max-w-6xl w-full p-5 md:p-6 shadow-2xl flex flex-col gap-4 max-h-[95vh] overflow-y-auto">
          <div className="flex items-center justify-between border-b border-stage-cardBorder pb-3">
            <h3 className="text-sm font-black uppercase tracking-wider text-white">
              {editingSong ? `Editando: ${editingSong.title}` : 'Nueva Canción'}
            </h3>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPreviewOpen(true)}
                className="px-3 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-bold text-zinc-200 transition border border-zinc-700 flex items-center gap-1.5 shadow-sm cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                Previsualizar
              </button>
              <button
                type="button"
                onClick={onClose}
                className="text-zinc-400 hover:text-white text-lg font-bold px-2 cursor-pointer"
              >
                &times;
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Panel izquierdo: Secciones y Acordes */}
            <div className="lg:col-span-5 flex flex-col gap-4">
              <div className="bg-zinc-900/70 border border-zinc-800 rounded-xl p-4 flex flex-col gap-2.5">
                <span className="text-[10px] font-mono tracking-wider text-indigo-400 uppercase font-bold">
                  1. Secciones de la canción
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {SECTION_MENUS_CONFIG.map((group) => (
                    <select
                      key={group.placeholder}
                      defaultValue=""
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val) {
                          insertAtCursor(`[${val}]\n`);
                          e.target.selectedIndex = 0;
                        }
                      }}
                      className="py-2 px-1.5 bg-zinc-800 hover:bg-indigo-600 text-zinc-200 hover:text-white rounded-lg text-xs font-bold transition border border-zinc-700/50 cursor-pointer focus:outline-none"
                    >
                      <option value="" disabled>
                        {group.placeholder}
                      </option>
                      {group.options.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  ))}
                </div>
              </div>

              <div className="bg-zinc-900/70 border border-zinc-800 rounded-xl p-4 flex flex-col gap-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono tracking-wider text-amber-400 uppercase font-bold">
                    2. Acordes y Llaves
                  </span>
                  <span className="text-[9px] text-zinc-400">6 variaciones c/u</span>
                </div>
                <button
                  type="button"
                  onClick={() => insertAtCursor('{}', 1)}
                  className="w-full py-2 bg-amber-600/20 hover:bg-amber-600/30 text-amber-300 rounded-lg text-xs font-mono font-bold transition border border-amber-500/40 text-center shadow-sm cursor-pointer"
                >
                  {'{}'} (Llaves vacías)
                </button>
                <div className="grid grid-cols-4 gap-1.5 pt-1">
                  {CHORD_MENUS_CONFIG.map((group) => (
                    <select
                      key={group.label}
                      defaultValue=""
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val) {
                          insertAtCursor(`{${val}}`);
                          e.target.selectedIndex = 0;
                        }
                      }}
                      className="py-1.5 px-1 bg-zinc-800 hover:bg-zinc-700 text-white rounded-lg text-xs font-mono font-bold transition border border-zinc-700/50 cursor-pointer focus:outline-none text-center"
                    >
                      <option value="" disabled>
                        {group.label}
                      </option>
                      {group.options.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  ))}
                </div>
              </div>
            </div>

            {/* Panel derecho: Metadatos y Editor */}
            <div className="lg:col-span-7 flex flex-col gap-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="text-zinc-400 font-semibold block mb-1">
                    Título
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Ej. Glorioso Día"
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="text-zinc-400 font-semibold block mb-1">
                    Artista / Grupo
                  </label>
                  <input
                    type="text"
                    value={artist}
                    onChange={(e) => setArtist(e.target.value)}
                    placeholder="Ej. Passion"
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="text-zinc-400 font-semibold block mb-1">
                    Tono Original
                  </label>
                  <input
                    type="text"
                    value={origKey}
                    onChange={(e) => setOrigKey(e.target.value)}
                    placeholder="Ej. D"
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-zinc-400 font-semibold block mb-1">
                      BPM
                    </label>
                    <input
                      type="number"
                      value={bpm}
                      onChange={(e) => setBpm(e.target.value)}
                      placeholder="118"
                      className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-white focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="text-zinc-400 font-semibold block mb-1">
                      Compás
                    </label>
                    <input
                      type="text"
                      value={timeSig}
                      onChange={(e) => setTimeSig(e.target.value)}
                      placeholder="4/4"
                      className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-white focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>
              </div>

              <div className="text-xs flex-1 flex flex-col">
                <div className="flex items-center justify-between mb-1.5 gap-2">
                  <label className="text-zinc-400 font-semibold block">
                    Contenido (Soporta {'{D}'} arriba o {'{D}'}aquí en línea)
                  </label>
                  <button
                    type="button"
                    onClick={handleAutoFormat}
                    className="px-2.5 py-1 bg-indigo-600/20 hover:bg-indigo-600/40 text-indigo-300 rounded-lg text-[10px] font-mono font-bold transition border border-indigo-500/40 flex items-center gap-1 shadow-sm cursor-pointer shrink-0"
                  >
                    <Sparkles className="w-3 h-3" />
                    Autoformatear Acordes
                  </button>
                </div>
                <textarea
                  ref={textareaRef}
                  rows={14}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder={'[V1]\n{D}\nAquí estás...'}
                  className="w-full flex-1 bg-zinc-900 border border-zinc-800 rounded-xl p-4 font-mono text-sm leading-relaxed text-white focus:outline-none focus:border-indigo-500"
                />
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
              {saving ? 'Guardando...' : 'Guardar Cambios'}
            </button>
          </div>
        </div>
      </div>

      {/* Modal Previsualización */}
      {previewOpen && (
        <div className="fixed inset-0 z-[60] bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-6">
          <div className="bg-stage-card border border-stage-cardBorder rounded-2xl max-w-3xl w-full p-6 shadow-2xl flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between border-b border-stage-cardBorder pb-3 mb-4">
              <div>
                <h3 className="text-base font-black text-white">
                  Previsualización de Canción
                </h3>
                <p className="text-[11px] text-zinc-400">
                  Verificación de pares acorde/letra en línea
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                className="text-zinc-400 hover:text-white text-lg font-bold px-2 py-1 cursor-pointer"
              >
                &times;
              </button>
            </div>

            <div className="flex-1 overflow-y-auto bg-zinc-950 border border-zinc-800 rounded-xl p-5 space-y-4">
              <div className="border-b border-zinc-800 pb-3 mb-4">
                <h2 className="text-xl font-black text-white">
                  {title.trim() || 'Sin Título'}
                </h2>
                <p className="text-xs font-bold text-zinc-400 uppercase tracking-wider">
                  {artist.trim() || 'Sin Artista'} • Tono: {origKey.trim() || 'C'} •{' '}
                  {bpm.trim() || '--'} BPM
                </p>
              </div>

              <div className="space-y-4">
                {previewSections.map((sec) => (
                  <div
                    key={sec.id}
                    className="bg-stage-card border border-stage-cardBorder rounded-xl p-4"
                  >
                    <div
                      className={`inline-flex items-center gap-2 px-2.5 py-1 rounded-full text-xs font-bold ${getBadgeClasses(
                        sec.type
                      )} mb-2.5`}
                    >
                      <span>{sec.code}</span>
                      <span className="font-medium">{sec.label}</span>
                    </div>
                    <div className="space-y-1">
                      {sec.lines.map((lineText, idx) => {
                        const hasBraces = /\{[^}]*\}/.test(lineText);
                        if (!hasBraces || isChordOnlyLine(lineText)) {
                          const tokens = tokenizeChordLine(lineText);
                          return (
                            <div key={idx} className="editor-mono-block">
                              {tokens.map((tok, tIdx) =>
                                tok.type === 'chord' ? (
                                  <span key={tIdx} className="chord-inline">
                                    {tok.text}
                                  </span>
                                ) : (
                                  <span key={tIdx}>{tok.text}</span>
                                )
                              )}
                            </div>
                          );
                        }
                        const segments = parseInlineChordStacks(lineText);
                        return (
                          <div key={idx} className="chord-inline-line">
                            {segments.map((seg, sIdx) => (
                              <span key={sIdx} className="chord-stack">
                                <span className="chord-inline">
                                  {seg.chord !== '' ? seg.chord : '\u00A0'}
                                </span>
                                <span className="lyric-inline">
                                  {seg.lyric !== '' ? seg.lyric : '\u00A0'}
                                </span>
                              </span>
                            ))}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end pt-4 border-t border-stage-cardBorder mt-4">
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-bold text-white transition cursor-pointer"
              >
                Continuar Editando
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
