import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { login, register } from '../store/auth';

export default function AuthModal({
  open,
  onClose,
  onSuccess
}: {
  open: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const update = (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement>) =>
    setForm(prev => ({ ...prev, [key]: event.target.value }));

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (mode === 'login') {
        await login(form.email, form.password);
      } else {
        await register({
          name: form.name,
          email: form.email,
          phone: form.phone,
          password: form.password
        });
      }
      setForm({ name: '', email: '', phone: '', password: '' });
      onSuccess?.();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong, please try again.');
    } finally {
      setBusy(false);
    }
  };

  const inputClass =
    'w-full rounded-2xl border border-white/12 bg-white/[0.05] px-4 py-3 text-[14px] text-white placeholder:text-white/30 outline-none transition focus:border-[var(--lime)]/60 focus:bg-white/[0.08]';

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            className="fixed inset-0 z-[80] bg-[var(--leaf-900)]/70 backdrop-blur-md"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <div className="pointer-events-none fixed inset-0 z-[81] grid place-items-center p-4">
            <motion.div
              initial={{ opacity: 0, y: 24, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 16, scale: 0.98 }}
              transition={{ type: 'spring', stiffness: 260, damping: 26 }}
              className="pointer-events-auto relative max-h-[calc(100dvh-2rem)] w-full max-w-[420px] overflow-y-auto rounded-[32px] border border-white/10 bg-[var(--leaf-800)] p-5 text-white shadow-[0_40px_120px_-30px_rgba(0,0,0,0.9)] sm:p-7"
              role="dialog"
              aria-modal="true"
              aria-label={mode === 'login' ? 'Sign in' : 'Create account'}
            >
              <div className="aurora aurora-a -right-16 -top-24 h-56 w-56 opacity-25" />

              <button
                onClick={onClose}
                className="absolute right-5 top-5 grid h-9 w-9 place-items-center rounded-full border border-white/12 bg-white/[0.06] text-white/70 transition hover:bg-white/[0.14]"
                aria-label="Close"
              >
                ✕
              </button>

              <div className="relative">
                <img
                  src="/brand/logo.webp"
                  alt="Bagwan Sabji Bhandaar"
                  className="h-20 w-20 rounded-2xl bg-white p-2 object-contain shadow-lg sm:h-24 sm:w-24"
                />

                <h3 className="font-display mt-5 text-2xl font-black">
                  {mode === 'login' ? 'Welcome back' : 'Create your account'}
                </h3>
                <p className="mt-1.5 text-[13px] text-white/45">
                  {mode === 'login'
                    ? 'Sign in to see your addresses and past orders.'
                    : 'Save addresses once and reorder in a tap.'}
                </p>

                <form onSubmit={submit} className="mt-6 space-y-3">
                  {mode === 'register' && (
                    <input
                      className={inputClass}
                      placeholder="Full name"
                      value={form.name}
                      onChange={update('name')}
                      autoComplete="name"
                      required
                    />
                  )}
                  <input
                    className={inputClass}
                    type="email"
                    placeholder="Email address"
                    value={form.email}
                    onChange={update('email')}
                    autoComplete="email"
                    required
                  />
                  {mode === 'register' && (
                    <input
                      className={inputClass}
                      placeholder="Mobile number (optional)"
                      value={form.phone}
                      onChange={update('phone')}
                      inputMode="tel"
                      autoComplete="tel"
                    />
                  )}
                  <input
                    className={inputClass}
                    type="password"
                    placeholder={mode === 'register' ? 'Password (6+ characters)' : 'Password'}
                    value={form.password}
                    onChange={update('password')}
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    minLength={6}
                    required
                  />

                  {error && (
                    <p className="rounded-xl bg-red-500/10 px-3 py-2 text-[12px] text-red-300">{error}</p>
                  )}

                  <button
                    type="submit"
                    disabled={busy}
                    className="sheen w-full rounded-full bg-[var(--lime)] py-3.5 text-[14px] font-bold text-[var(--leaf-900)] transition hover:bg-[#d6ff6f] disabled:opacity-60"
                  >
                    {busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}
                  </button>
                </form>

                <p className="mt-5 text-center text-[12px] text-white/45">
                  {mode === 'login' ? 'New to Bagwan Sabji Bhandaar?' : 'Already have an account?'}{' '}
                  <button
                    onClick={() => {
                      setMode(mode === 'login' ? 'register' : 'login');
                      setError(null);
                    }}
                    className="font-semibold text-[var(--lime)] underline underline-offset-2"
                  >
                    {mode === 'login' ? 'Create an account' : 'Sign in instead'}
                  </button>
                </p>
              </div>
            </motion.div>
          </div>
        </>
      )}
    </AnimatePresence>
  );
}
