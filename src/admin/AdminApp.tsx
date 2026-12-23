import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import {
  adminLogin,
  adminLogout,
  adminMe,
  can,
  readAdminToken,
  setUnauthorizedHandler,
  type AdminInfo
} from './adminApi';
import { btnLime, btnPrimary, card, input, label } from './ui';
import Dashboard from './Dashboard';
import Orders from './Orders';
import Prices from './Prices';
import Products from './Products';
import Deliveries from './Deliveries';
import Reports from './Reports';
import Settings from './Settings';
import Seasonal from './Seasonal';

const SECTIONS: { id: string; label: string; icon: string; perms: string[] }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: '📊', perms: ['dashboard'] },
  { id: 'orders', label: 'Orders', icon: '🧾', perms: ['orders', 'orders:view'] },
  { id: 'prices', label: 'Daily prices', icon: '🏷️', perms: ['prices'] },
  { id: 'products', label: 'Products & stock', icon: '🥕', perms: ['products', 'inventory'] },
  { id: 'deliveries', label: 'Delivery', icon: '🛵', perms: ['deliveries'] },
  { id: 'seasonal', label: 'Seasonal', icon: '🌦️', perms: ['content'] },
  { id: 'reports', label: 'Reports', icon: '📈', perms: ['reports'] },
  { id: 'settings', label: 'Settings', icon: '⚙️', perms: ['settings'] }
];

const SOUND_KEY = 'bsb.adminSound';

function parseAdminHash(): { section: string; ref: string } {
  const raw = window.location.hash.replace(/^#/, '');
  const [pathPart, queryPart = ''] = raw.split('?');
  const parts = pathPart.replace(/\/+$/, '').split('/').filter(Boolean);
  const section = parts[1] || 'dashboard';
  const params = new URLSearchParams(queryPart);
  return { section, ref: params.get('ref') || '' };
}

function goSection(section: string, ref = '') {
  window.location.hash = `#/admin/${section}${ref ? `?ref=${encodeURIComponent(ref)}` : ''}`;
}

function beep() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    const play = (freq: number, start: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, ctx.currentTime + start);
      gain.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + start + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + start);
      osc.stop(ctx.currentTime + start + duration + 0.02);
    };
    play(880, 0, 0.16);
    play(1320, 0.2, 0.22);
    setTimeout(() => ctx.close().catch(() => {}), 900);
  } catch {
    /* audio blocked until user interacts with the page */
  }
}

export default function AdminApp() {
  const [admin, setAdmin] = useState<AdminInfo | null>(null);
  const [checking, setChecking] = useState(true);
  const [route, setRoute] = useState(parseAdminHash);
  const [tick, setTick] = useState(0);
  const [soundOn, setSoundOn] = useState(() => {
    try {
      return localStorage.getItem(SOUND_KEY) !== 'off';
    } catch {
      return true;
    }
  });
  const [toast, setToast] = useState<{ ref: string; name: string; total: number } | null>(null);
  const soundRef = useRef(soundOn);
  soundRef.current = soundOn;
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    setUnauthorizedHandler(() => setAdmin(null));
    if (!readAdminToken()) {
      setChecking(false);
      return;
    }
    adminMe()
      .then(info => setAdmin(info))
      .catch(() => setAdmin(null))
      .finally(() => setChecking(false));
  }, []);

  useEffect(() => {
    const onChange = () => setRoute(parseAdminHash());
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);

  // Live order alerts for signed-in staff.
  useEffect(() => {
    if (!admin) return;
    const token = readAdminToken();
    if (!token) return;
    const socket = io({ auth: { token }, transports: ['websocket', 'polling'] });
    socketRef.current = socket;
    socket.on('order:new', (payload: { order?: { reference: string; customer?: { name?: string }; total?: number } }) => {
      const order = payload?.order;
      setTick(t => t + 1);
      if (order) {
        setToast({ ref: order.reference, name: order.customer?.name || 'Customer', total: Number(order.total || 0) });
        window.setTimeout(() => setToast(null), 12000);
        if (soundRef.current) beep();
      }
    });
    const refresh = () => setTick(t => t + 1);
    socket.on('order:updated', refresh);
    socket.on('delivery:location', refresh);
    socket.on('prices:updated', refresh);
    socket.on('prices:scheduled', refresh);
    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [admin]);

  const go = useCallback((section: string, ref = '') => goSection(section, ref), []);

  const nav = useMemo(
    () =>
      SECTIONS.filter(section => section.perms.some(p => can(admin, p)) || can(admin, '*')),
    [admin]
  );

  // If the current section is not allowed for the role, move to the first allowed one.
  useEffect(() => {
    if (!admin) return;
    const allowed = nav.some(s => s.id === route.section);
    if (!allowed && nav[0] && route.section !== nav[0].id) {
      window.location.hash = `#/admin/${nav[0].id}`;
    }
  }, [admin, nav, route.section]);

  const toggleSound = () => {
    setSoundOn(prev => {
      const next = !prev;
      try {
        localStorage.setItem(SOUND_KEY, next ? 'on' : 'off');
      } catch {
        /* ignore */
      }
      return next;
    });
    setToast(prev => prev);
  };

  if (checking) {
    return (
      <div className="grid min-h-screen place-items-center bg-[var(--paper)] text-sm text-[var(--ink)]/50">
        Checking your session…
      </div>
    );
  }

  if (!admin) {
    return <LoginScreen onLogin={setAdmin} />;
  }

  const current = nav.some(s => s.id === route.section) ? route.section : nav[0]?.id || 'dashboard';

  return (
    <div className="min-h-screen bg-[var(--paper)] pb-16">
      <header className="sticky top-0 z-40 border-b border-[var(--leaf-900)]/8 bg-[var(--paper)]/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <a href="#/" className="flex min-w-0 items-center gap-2.5">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white p-1 ring-1 ring-[var(--leaf-900)]/8">
              <img src="/brand/logo.webp" alt="Logo" className="h-full w-full object-contain" />
            </span>
            <span className="min-w-0 leading-tight">
              <span className="font-display block truncate text-[14px] font-bold text-[var(--leaf-900)]">
                Bagwan Sabji Bhandaar
              </span>
              <span className="block truncate text-[10px] font-semibold uppercase tracking-wider text-[var(--leaf-500)]">
                Admin · {admin.roleLabel}
              </span>
            </span>
          </a>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={toggleSound}
              className="grid h-9 w-9 place-items-center rounded-full border border-[var(--leaf-900)]/10 bg-white text-[15px]"
              title={soundOn ? 'New order sound is on' : 'New order sound is muted'}
              aria-label={soundOn ? 'Mute new order sound' : 'Unmute new order sound'}
            >
              {soundOn ? '🔔' : '🔕'}
            </button>
            <span className="hidden max-w-[140px] truncate text-[12px] font-semibold text-[var(--ink)]/60 md:block">
              {admin.name}
            </span>
            <button
              type="button"
              onClick={async () => {
                await adminLogout();
                setAdmin(null);
              }}
              className="rounded-full border border-[var(--leaf-900)]/12 bg-white px-3.5 py-2 text-[12px] font-semibold text-[var(--leaf-900)]"
            >
              Logout
            </button>
          </div>
        </div>
        <div className="mx-auto max-w-[1280px] overflow-x-auto px-4 pb-2 sm:px-6">
          <div className="flex gap-1.5" role="tablist" aria-label="Admin sections">
            {nav.map(section => (
              <button
                key={section.id}
                type="button"
                role="tab"
                aria-selected={current === section.id}
                onClick={() => go(section.id)}
                className={`shrink-0 rounded-full px-3.5 py-2 text-[12px] font-semibold transition ${
                  current === section.id
                    ? 'bg-[var(--leaf-900)] text-white'
                    : 'bg-white text-[var(--ink)]/60 hover:text-[var(--leaf-900)]'
                }`}
              >
                <span className="mr-1">{section.icon}</span>
                {section.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1280px] px-4 py-5 sm:px-6">
        {current === 'dashboard' && <Dashboard admin={admin} tick={tick} onNavigate={go} />}
        {current === 'orders' && (
          <Orders admin={admin} tick={tick} initialRef={route.ref} onNavigate={go} />
        )}
        {current === 'prices' && <Prices tick={tick} />}
        {current === 'products' && <Products admin={admin} tick={tick} />}
        {current === 'deliveries' && <Deliveries admin={admin} tick={tick} />}
        {current === 'seasonal' && <Seasonal />}
        {current === 'reports' && <Reports />}
        {current === 'settings' && <Settings admin={admin} />}
      </main>

      {toast && (
        <button
          type="button"
          onClick={() => {
            go('orders', toast.ref);
            setToast(null);
          }}
          className="fixed bottom-4 left-1/2 z-[80] flex w-[calc(100%-2rem)] max-w-[420px] -translate-x-1/2 items-center justify-between gap-3 rounded-2xl bg-[var(--leaf-900)] px-4 py-3 text-left text-white shadow-2xl"
        >
          <span>
            <span className="block text-[11px] font-bold uppercase tracking-wider text-[var(--lime)]">New order</span>
            <span className="block text-[13px] font-semibold">
              {toast.name} · ₹{toast.total} · {toast.ref}
            </span>
          </span>
          <span className="shrink-0 rounded-full bg-[var(--lime)] px-3 py-1.5 text-[11px] font-bold text-[var(--leaf-900)]">
            Open
          </span>
        </button>
      )}
    </div>
  );
}

function LoginScreen({ onLogin }: { onLogin: (admin: AdminInfo) => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await adminLogin(email.trim(), password);
      onLogin(res.admin);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid min-h-screen place-items-center bg-gradient-to-br from-[var(--leaf-900)] to-[var(--leaf-700)] px-4 py-10">
      <div className={`w-full max-w-[400px] ${card} !p-6`}>
        <div className="flex items-center gap-3">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[var(--cream)] p-1.5">
            <img src="/brand/logo.webp" alt="Logo" className="h-full w-full object-contain" />
          </span>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[var(--leaf-500)]">Admin panel</p>
            <h1 className="font-display text-xl font-black text-[var(--leaf-900)]">Bagwan Sabji Bhandaar</h1>
          </div>
        </div>

        <form onSubmit={submit} className="mt-6 space-y-3.5">
          <label className="block">
            <span className={label}>Email</span>
            <input
              className={`${input} mt-1.5`}
              type="email"
              autoComplete="username"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
            />
          </label>
          <label className="block">
            <span className={label}>Password</span>
            <input
              className={`${input} mt-1.5`}
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
            />
          </label>

          {error && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-[12px] text-red-700">{error}</p>}

          <button type="submit" disabled={busy} className={`${btnLime} w-full !py-3`}>
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <p className="mt-4 text-center text-[11px] leading-relaxed text-[var(--ink)]/45">
          Staff only. Customer accounts cannot sign in here.
          <br />
          <a href="#/" className="font-semibold text-[var(--leaf-600)] underline underline-offset-2">
            ← Back to shop
          </a>
        </p>
      </div>
    </div>
  );
}
