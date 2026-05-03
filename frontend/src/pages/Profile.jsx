import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, uuid, nowIso, todayStr, enqueue, clearAll } from '../lib/db';
import { useAuth } from '../context/AuthContext';
import { LEVELS, levelFromXp } from '../lib/xp';
import { SignOut, FloppyDisk, Trash, Ruler, User, Gear, Medal } from '@phosphor-icons/react';
import SyncIndicator from '../components/SyncIndicator';

const METRICS = [
  { key: 'weight', label: 'Weight', unit: 'kg' },
  { key: 'height', label: 'Height', unit: 'cm' },
  { key: 'chest', label: 'Chest', unit: 'cm' },
  { key: 'shoulder', label: 'Shoulder', unit: 'cm' },
  { key: 'bicep', label: 'Bicep', unit: 'cm' },
  { key: 'belly', label: 'Belly', unit: 'cm' },
  { key: 'waist', label: 'Waist', unit: 'cm' },
  { key: 'hip', label: 'Hip', unit: 'cm' },
  { key: 'thigh', label: 'Thigh', unit: 'cm' },
  { key: 'forearm', label: 'Forearm', unit: 'cm' },
];

export default function Profile() {
  const { user, signOut } = useAuth();
  const profile = useLiveQuery(async () => {
    if (!user) return null;
    const p = await db.profile.get(user.id);
    return p || null;
  }, [user?.id]);
  const [name, setName] = useState('');
  const [goalWeight, setGoalWeight] = useState('');
  const [vals, setVals] = useState({});
  const [savedMsg, setSavedMsg] = useState('');

  useEffect(() => {
    if (profile) {
      setName(profile.name || '');
      setGoalWeight(profile.goal_weight ?? '');
    }
  }, [profile]);

  useEffect(() => {
    if (!user) return;
    db.body_metrics.where('user_id').equals(user.id).toArray().then((arr) => {
      arr.sort((a, b) => (a.date < b.date ? 1 : -1));
      const latest = arr[0];
      if (latest) setVals(latest);
    });
  }, [user?.id]);

  const saveProfile = async () => {
    if (!profile) return;
    const upd = { ...profile, name: name.trim() || 'Athlete', goal_weight: goalWeight ? parseFloat(goalWeight) : null, updated_at: nowIso() };
    await db.profile.put(upd);
    await enqueue(user.id, 'profile', 'upsert', upd);
    setSavedMsg('Saved!');
    setTimeout(() => setSavedMsg(''), 1500);
  };

  const saveMetrics = async () => {
    const row = {
      id: uuid(),
      user_id: user.id,
      date: todayStr(),
      weight: vals.weight ? parseFloat(vals.weight) : null,
      height: vals.height ? parseFloat(vals.height) : null,
      chest: vals.chest ? parseFloat(vals.chest) : null,
      shoulder: vals.shoulder ? parseFloat(vals.shoulder) : null,
      bicep: vals.bicep ? parseFloat(vals.bicep) : null,
      belly: vals.belly ? parseFloat(vals.belly) : null,
      waist: vals.waist ? parseFloat(vals.waist) : null,
      hip: vals.hip ? parseFloat(vals.hip) : null,
      thigh: vals.thigh ? parseFloat(vals.thigh) : null,
      forearm: vals.forearm ? parseFloat(vals.forearm) : null,
      updated_at: nowIso(),
    };
    await db.body_metrics.put(row);
    await enqueue(user.id, 'body_metrics', 'upsert', row);
    setSavedMsg('Metrics saved!');
    setTimeout(() => setSavedMsg(''), 1500);
  };

  const resetLocal = async () => {
    if (!confirm('Clear ALL local data? Cloud data will re-download on next login.')) return;
    await clearAll();
    await signOut();
  };

  const xp = profile?.xp || 0;
  const { current, next, toNext, pct } = levelFromXp(xp);

  if (!profile) return null;

  return (
    <div className="px-4 flex flex-col gap-4 pt-4 pb-4" data-testid="profile-screen">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-white/40">Profile</p>
          <h1 className="font-heading text-3xl font-black uppercase tracking-tight">{profile.name}</h1>
          <p className="text-xs text-white/50 mt-0.5">{user?.email}</p>
        </div>
        <SyncIndicator />
      </div>

      {savedMsg && <p className="text-green-400 text-sm font-bold" data-testid="profile-saved">{savedMsg}</p>}

      {/* Profile card */}
      <div className="bg-[#121212] rounded-2xl border border-white/10 p-4" data-testid="profile-card">
        <div className="flex items-center gap-2 mb-3">
          <User size={16} className="text-green-500" />
          <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-white/60">Profile</p>
        </div>
        <div className="space-y-3">
          <div>
            <label className="text-[10px] font-bold tracking-wider uppercase text-white/50">Name</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              data-testid="profile-name"
              className="h-12 w-full mt-1 bg-white/5 border border-white/10 rounded-lg px-3 text-white focus:border-green-500 outline-none"
            />
          </div>
          <div>
            <label className="text-[10px] font-bold tracking-wider uppercase text-white/50">Goal Weight (kg)</label>
            <input
              type="number"
              inputMode="decimal"
              value={goalWeight}
              onChange={(e) => setGoalWeight(e.target.value)}
              data-testid="profile-goal"
              className="h-12 w-full mt-1 bg-white/5 border border-white/10 rounded-lg px-3 text-white focus:border-green-500 outline-none"
            />
          </div>
          <button onClick={saveProfile} className="h-12 w-full rounded-xl bg-green-500 text-black font-extrabold uppercase tracking-wider active:scale-95 flex items-center justify-center gap-2" data-testid="save-profile">
            <FloppyDisk size={16} weight="fill" /> Save Profile
          </button>
        </div>
      </div>

      {/* Measurements */}
      <div className="bg-[#121212] rounded-2xl border border-white/10 p-4" data-testid="measurements-card">
        <div className="flex items-center gap-2 mb-3">
          <Ruler size={16} className="text-green-500" />
          <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-white/60">Body Measurements</p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {METRICS.map((m) => (
            <div key={m.key}>
              <label className="text-[10px] font-bold tracking-wider uppercase text-white/50">{m.label} <span className="text-white/30 normal-case">({m.unit})</span></label>
              <input
                type="number"
                inputMode="decimal"
                value={vals[m.key] ?? ''}
                onChange={(e) => setVals({ ...vals, [m.key]: e.target.value })}
                data-testid={`metric-input-${m.key}`}
                className="h-11 w-full mt-1 bg-white/5 border border-white/10 rounded-lg px-3 text-white focus:border-green-500 outline-none"
              />
            </div>
          ))}
        </div>
        <button onClick={saveMetrics} className="h-12 w-full mt-3 rounded-xl bg-green-500 text-black font-extrabold uppercase tracking-wider active:scale-95 flex items-center justify-center gap-2" data-testid="save-metrics">
          <FloppyDisk size={16} weight="fill" /> Save Today's Measurements
        </button>
      </div>

      {/* XP info */}
      <div className="bg-[#121212] rounded-2xl border border-white/10 p-4" data-testid="xp-info-card">
        <div className="flex items-center gap-2 mb-3">
          <Medal size={16} className="text-green-500" />
          <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-white/60">Level & XP</p>
        </div>
        <div className="flex items-center justify-between mb-2">
          <div>
            <p className="font-heading text-2xl font-black uppercase">{current.name}</p>
            <p className="text-xs text-white/50">Level {current.level}</p>
          </div>
          <p className="font-number text-4xl text-green-500 leading-none">{xp}</p>
        </div>
        <div className="h-2 w-full bg-white/10 rounded-full overflow-hidden">
          <div className="h-full bg-green-500" style={{ width: `${pct}%` }} />
        </div>
        {next && <p className="text-xs text-white/50 mt-1">{toNext} XP to {next.name}</p>}

        <div className="mt-3 space-y-1 text-xs text-white/60">
          {LEVELS.map((l) => (
            <div key={l.level} className={`flex justify-between py-0.5 ${current.level === l.level ? 'text-green-500 font-bold' : ''}`}>
              <span>Lv {l.level} • {l.name}</span>
              <span>{l.min} XP</span>
            </div>
          ))}
        </div>
      </div>

      {/* Preferences */}
      <div className="bg-[#121212] rounded-2xl border border-white/10 p-4" data-testid="preferences-card">
        <div className="flex items-center gap-2 mb-3">
          <Gear size={16} className="text-green-500" />
          <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-white/60">Preferences</p>
        </div>
        <div className="space-y-2 text-sm">
          <div className="flex justify-between py-2 border-b border-white/5">
            <span className="text-white/80">Theme</span>
            <span className="text-white/50">Dark</span>
          </div>
          <div className="flex justify-between py-2">
            <span className="text-white/80">Units</span>
            <span className="text-white/50">Metric (kg, cm)</span>
          </div>
        </div>
      </div>

      {/* Account */}
      <div className="bg-[#121212] rounded-2xl border border-white/10 p-4" data-testid="account-card">
        <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-white/60 mb-3">Account</p>
        <div className="space-y-2">
          <button onClick={signOut} data-testid="logout-btn" className="w-full h-12 rounded-xl bg-white/5 border border-white/10 text-white font-bold uppercase tracking-wider text-sm flex items-center justify-center gap-2 active:scale-95">
            <SignOut size={16} /> Log Out
          </button>
          <button onClick={resetLocal} data-testid="clear-local-btn" className="w-full h-12 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 font-bold uppercase tracking-wider text-sm flex items-center justify-center gap-2 active:scale-95">
            <Trash size={16} /> Clear Local Data
          </button>
        </div>
      </div>
    </div>
  );
}
