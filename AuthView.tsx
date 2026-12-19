import { useState, FormEvent } from 'react';

interface AuthViewProps {
  onGoogleLogin: () => Promise<void>;
  onEmailLogin: (email: string, password: string) => Promise<void>;
  onEmailRegister: (email: string, password: string) => Promise<void>;
}

export function AuthView({
  onGoogleLogin,
  onEmailLogin,
  onEmailRegister,
}: AuthViewProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return;
    setBusy(true);
    try {
      await onEmailLogin(email.trim(), password);
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async () => {
    if (!email.trim() || !password) return;
    setBusy(true);
    try {
      await onEmailRegister(email.trim(), password);
    } finally {
      setBusy(false);
    }
  };

  const handleGoogle = async () => {
    setBusy(true);
    try {
      await onGoogleLogin();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-stage-bg flex items-center justify-center p-4">
      <div className="bg-stage-card border border-stage-cardBorder rounded-2xl max-w-md w-full p-6 md:p-8 shadow-2xl flex flex-col gap-6">
        <div className="text-center space-y-1">
          <h1 className="text-2xl font-black tracking-tight text-white flex items-center justify-center gap-2">
            <span className="w-2.5 h-6 bg-indigo-500 rounded-full inline-block" />
            Setlist
          </h1>
          <p className="text-xs text-zinc-400 uppercase tracking-wider font-medium">
            Inicia sesión para acceder al atril
          </p>
        </div>

        <div className="space-y-4">
          <button
            type="button"
            disabled={busy}
            onClick={handleGoogle}
            className="w-full flex items-center justify-center gap-3 py-3 px-4 rounded-xl bg-white hover:bg-zinc-100 disabled:opacity-60 text-zinc-900 text-xs font-bold transition shadow-sm active:scale-95 cursor-pointer"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.66-5.17 3.66-8.17z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.19v3.15C3.17 21.32 7.22 24 12 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.19C.43 8.12 0 9.87 0 11.7s.43 3.58 1.19 5.12l4.09-3.15z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.22 0 3.17 2.68 1.19 6.58l4.09 3.15c.95-2.83 3.6-4.98 6.72-4.98z"
              />
            </svg>
            Continuar con Google
          </button>

          <div className="relative flex py-2 items-center">
            <div className="flex-grow border-t border-stage-cardBorder" />
            <span className="flex-shrink mx-4 text-[10px] text-zinc-500 uppercase tracking-wider font-semibold">
              o con correo
            </span>
            <div className="flex-grow border-t border-stage-cardBorder" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-3 text-xs">
              <div>
                <label
                  htmlFor="authEmail"
                  className="text-zinc-400 font-semibold block mb-1"
                >
                  Correo electrónico
                </label>
                <input
                  type="email"
                  id="authEmail"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="musico@setlist.com"
                  required
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-white focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label
                  htmlFor="authPassword"
                  className="text-zinc-400 font-semibold block mb-1"
                >
                  Contraseña
                </label>
                <input
                  type="password"
                  id="authPassword"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-white focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            <div className="flex flex-col gap-2 pt-2">
              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-xs font-bold text-white transition shadow-sm cursor-pointer"
              >
                Iniciar Sesión
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleRegister}
                className="w-full py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 disabled:opacity-60 text-xs font-bold text-zinc-300 transition cursor-pointer"
              >
                Registrarme
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
