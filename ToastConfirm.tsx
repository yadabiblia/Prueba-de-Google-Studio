import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { ConfirmState, ToastMessage } from '../types/setlist';

interface ToastContainerProps {
  toasts: ToastMessage[];
  onDismiss: (id: number) => void;
}

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  if (toasts.length === 0) return null;

  return (
    <div className="fixed top-4 right-4 z-[100] flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] pointer-events-none no-print">
      {toasts.map((toast) => {
        const classes =
          toast.tone === 'success'
            ? 'bg-emerald-950/95 border-emerald-700/70 text-emerald-100'
            : toast.tone === 'error'
              ? 'bg-red-950/95 border-red-700/70 text-red-100'
              : 'bg-zinc-900/95 border-zinc-700 text-zinc-100';

        const Icon =
          toast.tone === 'success'
            ? CheckCircle2
            : toast.tone === 'error'
              ? AlertCircle
              : Info;

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl border shadow-2xl backdrop-blur-md text-xs font-medium ${classes}`}
          >
            <Icon className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="flex-1 leading-relaxed">{toast.text}</span>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              className="opacity-70 hover:opacity-100 transition shrink-0"
              aria-label="Cerrar notificación"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

interface ConfirmDialogProps {
  state: ConfirmState | null;
  onCancel: () => void;
}

export function ConfirmDialog({ state, onCancel }: ConfirmDialogProps) {
  if (!state) return null;

  return (
    <div className="fixed inset-0 z-[110] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 no-print">
      <div className="bg-stage-card border border-stage-cardBorder rounded-2xl max-w-sm w-full p-6 shadow-2xl space-y-4">
        <div className="space-y-1.5">
          <h3 className="text-sm font-black uppercase tracking-wider text-white">
            {state.title}
          </h3>
          <p className="text-xs text-zinc-300 leading-relaxed">{state.message}</p>
        </div>
        <div className="flex items-center justify-end gap-2 pt-1 text-xs">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-bold transition"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => {
              state.onConfirm();
              onCancel();
            }}
            className={`px-4 py-2 rounded-xl font-bold text-white transition shadow-sm ${
              state.danger
                ? 'bg-red-600 hover:bg-red-500'
                : 'bg-indigo-600 hover:bg-indigo-500'
            }`}
          >
            {state.confirmLabel || 'Confirmar'}
          </button>
        </div>
      </div>
    </div>
  );
}
