import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useAuth } from '../context/AuthContext';
import { db, nowIso, enqueue } from '../lib/db';
import { FloppyDisk, Target } from '@phosphor-icons/react';

export default function ProfileGoal() {
  const { user } = useAuth();
  const profile = useLiveQuery(async () => {
    if (!user) return null;
    return (await db.profile.get(user.id)) || null;
  }, [user?.id]);
  const [goal, setGoal] = useState('');
  const [saved, setSaved] = useState('');

  useEffect(() => {
    if (profile) setGoal(profile.goal_weight ?? '');
  }, [profile]);

  const save = async () => {
    if (!profile) return;
    const upd = { ...profile, goal_weight: goal ? parseFloat(goal) : null, updated_at: nowIso() };
    await db.profile.put(upd);
    await enqueue(user.id, 'profile', 'upsert', upd);
    setSaved('Saved!');
    setTimeout(() => setSaved(''), 1500);
  };

  return (
    <div className="px-4 flex flex-col gap-4 pt-2 pb-6" data-testid="profile-goal-screen">
      <div className="bg-[#121212] rounded-2xl border border-white/10 p-4 flex items-center gap-3">
        <div className="h-12 w-12 rounded-xl bg-green-500/10 flex items-center justify-center">
          <Target size={22} weight="duotone" className="text-green-500" />
        </div>
        <div>
          <p className="font-heading text-lg font-bold uppercase text-white">Target Weight</p>
          <p className="text-xs text-white/50">Keep yourself focused</p>
        </div>
      </div>

      <div className="bg-[#121212] rounded-2xl border border-white/10 p-4 flex flex-col gap-3">
        <div>
          <label className="text-[10px] font-bold tracking-wider uppercase text-white/50">Goal Weight (kg)</label>
          <input
            type="number"
            inputMode="decimal"
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
            data-testid="goal-weight"
            className="h-12 w-full mt-1 bg-white/5 border border-white/10 rounded-lg px-3 text-white focus:border-green-500 outline-none"
          />
        </div>
        <button onClick={save} className="h-12 rounded-xl bg-green-500 text-black font-extrabold uppercase tracking-wider flex items-center justify-center gap-2 active:scale-95" data-testid="goal-save">
          <FloppyDisk size={16} weight="fill" /> Save Goal
        </button>
        {saved && <p className="text-green-400 text-sm text-center" data-testid="goal-saved">{saved}</p>}
      </div>
    </div>
  );
}
