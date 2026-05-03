import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { db, uuid, nowIso, todayStr, enqueue } from '../lib/db';
import { useNavigate } from 'react-router-dom';

const METRICS = [
  { key: 'weight', label: 'Weight', unit: 'kg', required: true },
  { key: 'height', label: 'Height', unit: 'cm', required: true },
  { key: 'chest', label: 'Chest', unit: 'cm' },
  { key: 'shoulder', label: 'Shoulder', unit: 'cm' },
  { key: 'bicep', label: 'Bicep', unit: 'cm' },
  { key: 'belly', label: 'Belly', unit: 'cm' },
  { key: 'waist', label: 'Waist', unit: 'cm' },
  { key: 'hip', label: 'Hip', unit: 'cm' },
  { key: 'thigh', label: 'Thigh', unit: 'cm' },
  { key: 'forearm', label: 'Forearm', unit: 'cm' },
];

export default function Onboarding() {
  const { user } = useAuth();
  const nav = useNavigate();
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [goalWeight, setGoalWeight] = useState('');
  const [vals, setVals] = useState({});
  const [busy, setBusy] = useState(false);

  const setMetric = (k, v) => setVals((s) => ({ ...s, [k]: v }));

  const finish = async () => {
    if (!user) return;
    setBusy(true);
    const now = nowIso();
    const profile = {
      id: user.id,
      user_id: user.id,
      name: name.trim() || 'Athlete',
      goal_weight: goalWeight ? parseFloat(goalWeight) : null,
      units: 'metric',
      theme: 'dark',
      xp: 0,
      last_workout_date: null,
      last_activity_date: todayStr(),
      onboarded: 1,
      updated_at: now,
    };
    await db.profile.put(profile);
    await enqueue(user.id, 'profile', 'upsert', { ...profile, onboarded: true });

    const metricsRow = {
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
      updated_at: now,
    };
    await db.body_metrics.put(metricsRow);
    await enqueue(user.id, 'body_metrics', 'upsert', metricsRow);

    setBusy(false);
    nav('/', { replace: true });
  };

  return (
    <div className="min-h-screen bg-[#0A0A0A] text-white max-w-md mx-auto px-6 py-8 pt-safe pb-safe flex flex-col">
      <div className="mb-6">
        <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-green-500">Step {step + 1} / 3</p>
        <div className="mt-2 flex gap-1">
          {[0, 1, 2].map((i) => (
            <div key={i} className={`h-1 flex-1 rounded-full ${i <= step ? 'bg-green-500' : 'bg-white/10'}`} />
          ))}
        </div>
      </div>

      {step === 0 && (
        <div className="flex-1 flex flex-col" data-testid="onboarding-step-0">
          <h1 className="font-heading text-4xl font-black uppercase tracking-tight leading-tight">
            Welcome.<br/>Let's set <span className="text-green-500">you up.</span>
          </h1>
          <p className="text-white/60 mt-3">We'll keep it short — promise.</p>

          <div className="mt-10 space-y-4">
            <div>
              <label className="text-[10px] font-bold tracking-[0.2em] uppercase text-white/50 mb-1.5 block">Your Name</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                data-testid="onboarding-name"
                placeholder="e.g. Alex"
                className="h-14 w-full bg-white/5 border border-white/10 rounded-xl px-4 text-white placeholder:text-white/30 focus:border-green-500 outline-none text-base"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold tracking-[0.2em] uppercase text-white/50 mb-1.5 block">Goal Weight (kg)</label>
              <input
                type="number"
                inputMode="decimal"
                value={goalWeight}
                onChange={(e) => setGoalWeight(e.target.value)}
                data-testid="onboarding-goal"
                placeholder="75"
                className="h-14 w-full bg-white/5 border border-white/10 rounded-xl px-4 text-white placeholder:text-white/30 focus:border-green-500 outline-none text-base"
              />
            </div>
          </div>

          <div className="mt-auto">
            <button
              onClick={() => setStep(1)}
              disabled={!name.trim()}
              data-testid="onboarding-next-0"
              className="h-14 w-full rounded-xl bg-green-500 text-black font-extrabold uppercase tracking-wider disabled:opacity-30 active:scale-95"
            >
              Continue
            </button>
          </div>
        </div>
      )}

      {step === 1 && (
        <div className="flex-1 flex flex-col" data-testid="onboarding-step-1">
          <h1 className="font-heading text-4xl font-black uppercase tracking-tight leading-tight">
            Body <span className="text-green-500">Baseline.</span>
          </h1>
          <p className="text-white/60 mt-3">Add what you know now. You can update anytime later.</p>

          <div className="mt-6 space-y-3 overflow-y-auto">
            {METRICS.map((m) => (
              <div key={m.key} className="flex items-center gap-3">
                <label className="flex-1 text-sm font-semibold text-white/80">
                  {m.label}
                  {m.required && <span className="text-green-500 ml-1">*</span>}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    inputMode="decimal"
                    value={vals[m.key] || ''}
                    onChange={(e) => setMetric(m.key, e.target.value)}
                    data-testid={`onboarding-${m.key}`}
                    className="h-11 w-24 bg-white/5 border border-white/10 rounded-lg px-3 text-white text-right focus:border-green-500 outline-none"
                  />
                  <span className="text-xs text-white/40 uppercase tracking-wider w-6">{m.unit}</span>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-6 flex gap-3">
            <button
              onClick={() => setStep(0)}
              data-testid="onboarding-back-1"
              className="h-14 px-6 rounded-xl bg-white/5 border border-white/10 text-white font-bold uppercase tracking-wider active:scale-95"
            >
              Back
            </button>
            <button
              onClick={() => setStep(2)}
              disabled={!vals.weight || !vals.height}
              data-testid="onboarding-next-1"
              className="h-14 flex-1 rounded-xl bg-green-500 text-black font-extrabold uppercase tracking-wider disabled:opacity-30 active:scale-95"
            >
              Continue
            </button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="flex-1 flex flex-col" data-testid="onboarding-step-2">
          <h1 className="font-heading text-4xl font-black uppercase tracking-tight leading-tight">
            You're <span className="text-green-500">ready.</span>
          </h1>
          <p className="text-white/60 mt-3">We've pre-loaded 50+ exercises so you can start logging immediately.</p>

          <ul className="mt-8 space-y-3 text-sm">
            <li className="flex gap-3 items-start">
              <span className="text-green-500 font-black">✓</span>
              <span className="text-white/80">Works offline — everything saves instantly to your device.</span>
            </li>
            <li className="flex gap-3 items-start">
              <span className="text-green-500 font-black">✓</span>
              <span className="text-white/80">Syncs to the cloud when you're online — across all your devices.</span>
            </li>
            <li className="flex gap-3 items-start">
              <span className="text-green-500 font-black">✓</span>
              <span className="text-white/80">Earn XP and level up by showing up consistently.</span>
            </li>
          </ul>

          <div className="mt-auto flex gap-3">
            <button
              onClick={() => setStep(1)}
              data-testid="onboarding-back-2"
              className="h-14 px-6 rounded-xl bg-white/5 border border-white/10 text-white font-bold uppercase tracking-wider active:scale-95"
            >
              Back
            </button>
            <button
              onClick={finish}
              disabled={busy}
              data-testid="onboarding-finish"
              className="h-14 flex-1 rounded-xl bg-green-500 text-black font-extrabold uppercase tracking-wider disabled:opacity-30 active:scale-95"
            >
              {busy ? 'Saving...' : 'Start Training'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
