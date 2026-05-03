import { useLiveQuery } from 'dexie-react-hooks';
import { useAuth } from '../context/AuthContext';
import { db } from '../lib/db';
import { useNavigate } from 'react-router-dom';
import { User, Target, Ruler, Medal, Gear, SignOut, CaretRight } from '@phosphor-icons/react';
import SyncIndicator from '../components/SyncIndicator';
import { levelFromXp } from '../lib/xp';

const ROUTES = [
  { to: '/profile/personal', icon: User, label: 'Personal Details', sub: 'Name, date of birth', testid: 'goto-personal' },
  { to: '/profile/goal', icon: Target, label: 'Goal', sub: 'Target weight', testid: 'goto-goal' },
  { to: '/profile/measurements', icon: Ruler, label: 'Measurements', sub: 'Height, body metrics', testid: 'goto-measurements' },
  { to: '/profile/levels', icon: Medal, label: 'Levels & XP', sub: 'Progress ladder', testid: 'goto-levels' },
  { to: '/profile/preferences', icon: Gear, label: 'Preferences', sub: 'Units & app', testid: 'goto-preferences' },
  { to: '/profile/account', icon: SignOut, label: 'Account', sub: 'Sync, logout, clear', testid: 'goto-account' },
];

export default function Profile() {
  const { user } = useAuth();
  const profile = useLiveQuery(async () => {
    if (!user) return null;
    const p = await db.profile.get(user.id);
    return p || null;
  }, [user?.id]);
  const nav = useNavigate();

  if (!profile) return null;
  const xp = profile.xp || 0;
  const { current } = levelFromXp(xp);

  return (
    <div className="px-4 flex flex-col gap-4 pt-4" data-testid="profile-screen">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-white/40">Profile</p>
          <h1 className="font-heading text-3xl font-black uppercase tracking-tight">{profile.name}</h1>
          <p className="text-xs text-white/50 mt-0.5">{user?.email}</p>
        </div>
        <SyncIndicator />
      </div>

      <div className="bg-[#121212] rounded-2xl border border-green-500/20 p-4 flex items-center justify-between" data-testid="profile-level-summary">
        <div>
          <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-white/40">Level {current.level}</p>
          <p className="font-heading text-2xl font-black uppercase text-white leading-none mt-0.5">{current.name}</p>
        </div>
        <p className="font-number text-4xl text-green-500 leading-none">{xp} <span className="text-sm text-white/50 uppercase font-heading">XP</span></p>
      </div>

      <div className="flex flex-col gap-2">
        {ROUTES.map(({ to, icon: Icon, label, sub, testid }) => (
          <button
            key={to}
            onClick={() => nav(to)}
            data-testid={testid}
            className="w-full bg-[#121212] rounded-2xl border border-white/10 p-4 flex items-center gap-3 text-left active:scale-[0.99] transition-transform hover:border-white/20"
          >
            <div className="h-11 w-11 rounded-xl bg-green-500/10 flex items-center justify-center">
              <Icon size={20} weight="duotone" className="text-green-500" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-heading text-lg font-bold uppercase text-white leading-tight">{label}</p>
              <p className="text-xs text-white/50 mt-0.5 truncate">{sub}</p>
            </div>
            <CaretRight size={18} className="text-white/40" />
          </button>
        ))}
      </div>
    </div>
  );
}
