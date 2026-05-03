import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Lightning, SpinnerGap } from '@phosphor-icons/react';

export default function Login() {
  const { session, signIn, loading } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  if (loading) return <div className="min-h-screen bg-[#0A0A0A]" />;
  if (session) return <Navigate to="/" replace />;

  const submit = async (e) => {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      await signIn(email.trim(), password);
    } catch (e) {
      setErr(e.message || 'Login failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen relative flex flex-col overflow-hidden">
      <div
        className="absolute inset-0 bg-cover bg-center"
        style={{ backgroundImage: "url('https://images.pexels.com/photos/29392546/pexels-photo-29392546.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940')" }}
      />
      <div className="absolute inset-0 bg-gradient-to-b from-black/70 via-black/80 to-black" />
      <div className="relative z-10 flex-1 flex flex-col justify-between max-w-md mx-auto w-full px-6 py-10 pt-safe pb-safe">
        <div className="mt-6">
          <div className="inline-flex items-center gap-2 bg-green-500/15 border border-green-500/30 px-3 py-1.5 rounded-full mb-6">
            <Lightning size={14} weight="fill" className="text-green-500" />
            <span className="text-[10px] font-bold tracking-[0.2em] uppercase text-green-400">Fitness PWA</span>
          </div>
          <h1 className="font-heading text-5xl font-black uppercase tracking-tighter leading-[0.9] text-white">
            Train<br/>Smarter.<br/>Get <span className="text-green-500">Stronger.</span>
          </h1>
          <p className="mt-4 text-white/60 text-base leading-relaxed">
            Track workouts offline, sync across devices, and level up with every set.
          </p>
        </div>

        <form onSubmit={submit} data-testid="login-form" className="space-y-3 mt-8">
          <div>
            <label className="text-[10px] font-bold tracking-[0.2em] uppercase text-white/50 mb-1.5 block">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              data-testid="login-email"
              className="h-14 w-full bg-white/5 border border-white/10 rounded-xl px-4 text-white placeholder:text-white/30 focus:border-green-500 outline-none text-base"
              placeholder="you@example.com"
              autoComplete="email"
            />
          </div>
          <div>
            <label className="text-[10px] font-bold tracking-[0.2em] uppercase text-white/50 mb-1.5 block">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              data-testid="login-password"
              className="h-14 w-full bg-white/5 border border-white/10 rounded-xl px-4 text-white placeholder:text-white/30 focus:border-green-500 outline-none text-base"
              placeholder="••••••••"
              autoComplete="current-password"
            />
          </div>
          {err && <p className="text-red-400 text-sm" data-testid="login-error">{err}</p>}
          <button
            type="submit"
            disabled={busy}
            data-testid="login-submit"
            className="h-14 w-full rounded-xl bg-green-500 text-black font-extrabold text-base uppercase tracking-wider active:scale-95 transition-transform disabled:opacity-60 flex items-center justify-center gap-2"
          >
            {busy ? <SpinnerGap size={20} className="animate-spin" /> : 'Enter the Gym'}
          </button>
          <p className="text-center text-xs text-white/40 mt-4">
            Credentials are issued by your coach. Contact support if you need access.
          </p>
        </form>
      </div>
    </div>
  );
}
