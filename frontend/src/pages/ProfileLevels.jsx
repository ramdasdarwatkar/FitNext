import { useLiveQuery } from 'dexie-react-hooks';
import { useAuth } from '../context/AuthContext';
import { db } from '../lib/db';
import { LEVELS, levelFromXp } from '../lib/xp';
import { Medal } from '@phosphor-icons/react';

export default function ProfileLevels() {
  const { user } = useAuth();
  const profile = useLiveQuery(async () => {
    if (!user) return null;
    return (await db.profile.get(user.id)) || null;
  }, [user?.id]);
  if (!profile) return null;
  const xp = profile.xp || 0;
  const { current, next, toNext, pct } = levelFromXp(xp);

  return (
    <div className="px-4 flex flex-col gap-4 pt-2 pb-6" data-testid="profile-levels-screen">
      <div className="bg-[#121212] rounded-2xl border border-green-500/20 p-5">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-3">
            <div className="h-12 w-12 rounded-xl bg-green-500/10 flex items-center justify-center">
              <Medal size={24} weight="fill" className="text-green-500" />
            </div>
            <div>
              <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-white/40">Level {current.level}</p>
              <p className="font-heading text-2xl font-black uppercase text-white leading-none">{current.name}</p>
            </div>
          </div>
          <p className="font-number text-4xl text-green-500 leading-none">{xp}</p>
        </div>
        <div className="h-2 w-full bg-white/10 rounded-full overflow-hidden">
          <div className="h-full bg-green-500 transition-all" style={{ width: `${pct}%` }} />
        </div>
        {next && <p className="text-xs text-white/50 mt-2">{toNext} XP to {next.name}</p>}
      </div>

      <div className="bg-[#121212] rounded-2xl border border-white/10 p-4">
        <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-white/40 mb-3">Level Ladder</p>
        <div className="space-y-1 text-sm">
          {LEVELS.map((l) => (
            <div
              key={l.level}
              className={`flex justify-between items-center py-2 px-3 rounded-lg ${current.level === l.level ? 'bg-green-500/10 border border-green-500/30' : ''}`}
              data-testid={`level-row-${l.level}`}
            >
              <div className="flex items-center gap-3">
                <span className={`font-number text-lg w-7 ${current.level === l.level ? 'text-green-500' : 'text-white/40'}`}>{l.level}</span>
                <span className={`font-heading text-base uppercase ${current.level === l.level ? 'text-green-500 font-bold' : 'text-white/80'}`}>{l.name}</span>
              </div>
              <span className="text-xs text-white/50">{l.min} XP</span>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-[#121212] rounded-2xl border border-white/10 p-4">
        <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-white/40 mb-2">How you earn XP</p>
        <ul className="space-y-1.5 text-sm text-white/70">
          <li className="flex justify-between"><span>Workout ≥ 30 min</span><span className="text-green-500 font-bold">+10 XP</span></li>
          <li className="flex justify-between"><span>Short workout (10+ min)</span><span className="text-green-500 font-bold">+5 XP</span></li>
          <li className="flex justify-between"><span>First workout of day</span><span className="text-green-500 font-bold">+5 XP</span></li>
          <li className="flex justify-between"><span>Rest day logged</span><span className="text-green-500 font-bold">+2 XP</span></li>
          <li className="flex justify-between"><span>3+ days inactive</span><span className="text-red-400 font-bold">−5 XP</span></li>
        </ul>
      </div>
    </div>
  );
}
