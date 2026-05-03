import { useMemo, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { db, uuid, nowIso, todayStr, enqueue } from '../lib/db';
import { bmiCategory, initialXpFromMonths, levelFromXp } from '../lib/xp';
import { Lightning, Ruler, Calendar as CalIcon, Barbell, ArrowRight } from '@phosphor-icons/react';

export default function Onboarding() {
  const { user, session, loading } = useAuth();
  const nav = useNavigate();
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [dob, setDob] = useState('');
  const [height, setHeight] = useState('');
  const [weight, setWeight] = useState('');
  const [goalWeight, setGoalWeight] = useState('');
  const [months, setMonths] = useState('');
  const [busy, setBusy] = useState(false);

  const bmi = useMemo(() => {
    const h = parseFloat(height);
    const w = parseFloat(weight);
    if (!h || !w) return null;
    return w / (h / 100) ** 2;
  }, [height, weight]);
  const bmiCat = bmiCategory(bmi);

  const initXp = useMemo(() => initialXpFromMonths(parseInt(months || '0', 10)), [months]);
  const lvl = useMemo(() => levelFromXp(initXp), [initXp]);

  if (loading) return <div className="min-h-screen bg-[#0A0A0A]" />;
  if (!session) return <Navigate to="/login" replace />;

  const finish = async () => {
    if (!user) return;
    setBusy(true);
    const now = nowIso();
    const today = todayStr();
    const profile = {
      id: user.id,
      user_id: user.id,
      name: name.trim() || 'Athlete',
      dob: dob || null,
      goal_weight: goalWeight ? parseFloat(goalWeight) : null,
      units: 'metric',
      theme: 'dark',
      xp: initXp,
      experience_months: parseInt(months || '0', 10) || 0,
      last_workout_date: null,
      last_activity_date: today,
      onboarded: true,
      updated_at: now,
    };
    await db.profile.put(profile);
    await enqueue(user.id, 'profile', 'upsert', profile);

    const metricsRow = {
      id: uuid(),
      user_id: user.id,
      date: today,
      weight: parseFloat(weight) || null,
      height: parseFloat(height) || null,
      chest: null, shoulder: null, bicep: null,
      belly: null, waist: null, hip: null, thigh: null, forearm: null,
      updated_at: now,
    };
    await db.body_metrics.put(metricsRow);
    await enqueue(user.id, 'body_metrics', 'upsert', metricsRow);

    if (initXp > 0) {
      const xpRow = {
        id: uuid(),
        user_id: user.id,
        date: today,
        delta: initXp,
        reason: `Starting bonus — ${months} months experience`,
        updated_at: now,
      };
      await db.xp_log.put(xpRow);
      await enqueue(user.id, 'xp_log', 'upsert', xpRow);
    }
    setBusy(false);
    nav('/', { replace: true });
  };

  return (
    <div className="min-h-screen bg-[#0A0A0A] text-white max-w-md mx-auto px-6 py-6 pt-safe pb-safe flex flex-col h-screen overflow-hidden">
      <div className="mb-5">
        <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-green-500">Step {step + 1} / 3</p>
        <div className="mt-2 flex gap-1">
          {[0, 1, 2].map((i) => (
            <div key={i} className={`h-1 flex-1 rounded-full transition-colors ${i <= step ? 'bg-green-500' : 'bg-white/10'}`} />
          ))}
        </div>
      </div>

      {step === 0 && (
        <div className="flex-1 flex flex-col" data-testid="onboarding-step-0">
          <div className="flex items-center gap-2 bg-white/5 px-3 py-1.5 rounded-full self-start mb-4">
            <Lightning size={12} weight="fill" className="text-green-500" />
            <span className="text-[10px] font-bold tracking-[0.2em] uppercase text-white/60">Personal</span>
          </div>
          <h1 className="font-heading text-4xl font-black uppercase tracking-tight leading-tight">
            Welcome.<br/>Tell us <span className="text-green-500">who you are.</span>
          </h1>

          <div className="mt-8 space-y-4">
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
              <label className="text-[10px] font-bold tracking-[0.2em] uppercase text-white/50 mb-1.5 block">Date of Birth</label>
              <input
                type="date"
                value={dob}
                onChange={(e) => setDob(e.target.value)}
                data-testid="onboarding-dob"
                className="h-14 w-full bg-white/5 border border-white/10 rounded-xl px-4 text-white placeholder:text-white/30 focus:border-green-500 outline-none text-base"
              />
            </div>
          </div>

          <button
            onClick={() => setStep(1)}
            disabled={!name.trim()}
            data-testid="onboarding-next-0"
            className="h-14 w-full mt-auto rounded-xl bg-green-500 text-black font-extrabold uppercase tracking-wider disabled:opacity-30 active:scale-95 flex items-center justify-center gap-2"
          >
            Continue <ArrowRight size={18} weight="bold" />
          </button>
        </div>
      )}

      {step === 1 && (
        <div className="flex-1 flex flex-col" data-testid="onboarding-step-1">
          <div className="flex items-center gap-2 bg-white/5 px-3 py-1.5 rounded-full self-start mb-4">
            <Ruler size={12} weight="fill" className="text-green-500" />
            <span className="text-[10px] font-bold tracking-[0.2em] uppercase text-white/60">Body</span>
          </div>
          <h1 className="font-heading text-4xl font-black uppercase tracking-tight leading-tight">
            Your <span className="text-green-500">baseline.</span>
          </h1>

          <div className="mt-6 space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[10px] font-bold tracking-[0.2em] uppercase text-white/50 mb-1.5 block">Height (cm)</label>
                <input
                  type="number"
                  inputMode="decimal"
                  value={height}
                  onChange={(e) => setHeight(e.target.value)}
                  data-testid="onboarding-height"
                  placeholder="175"
                  className="h-14 w-full bg-white/5 border border-white/10 rounded-xl px-4 text-white placeholder:text-white/30 focus:border-green-500 outline-none text-base"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold tracking-[0.2em] uppercase text-white/50 mb-1.5 block">Weight (kg)</label>
                <input
                  type="number"
                  inputMode="decimal"
                  value={weight}
                  onChange={(e) => setWeight(e.target.value)}
                  data-testid="onboarding-weight"
                  placeholder="75"
                  className="h-14 w-full bg-white/5 border border-white/10 rounded-xl px-4 text-white placeholder:text-white/30 focus:border-green-500 outline-none text-base"
                />
              </div>
            </div>
            <div>
              <label className="text-[10px] font-bold tracking-[0.2em] uppercase text-white/50 mb-1.5 block">Target Weight (kg)</label>
              <input
                type="number"
                inputMode="decimal"
                value={goalWeight}
                onChange={(e) => setGoalWeight(e.target.value)}
                data-testid="onboarding-goal"
                placeholder="e.g. 70"
                className="h-14 w-full bg-white/5 border border-white/10 rounded-xl px-4 text-white placeholder:text-white/30 focus:border-green-500 outline-none text-base"
              />
            </div>
          </div>

          <div className="bg-[#121212] rounded-2xl border border-white/10 p-4 mt-4" data-testid="bmi-card">
            <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-white/40">BMI</p>
            <div className="flex items-end justify-between mt-1">
              <p className="font-number text-4xl text-white leading-none">{bmi ? bmi.toFixed(1) : '—'}</p>
              <p className={`text-sm font-bold uppercase tracking-wider ${bmiCat.color}`}>{bmiCat.label}</p>
            </div>
          </div>

          <div className="flex gap-2 mt-auto pt-4">
            <button
              onClick={() => setStep(0)}
              data-testid="onboarding-back-1"
              className="h-14 px-5 rounded-xl bg-white/5 border border-white/10 text-white font-bold uppercase tracking-wider active:scale-95"
            >
              Back
            </button>
            <button
              onClick={() => setStep(2)}
              disabled={!height || !weight}
              data-testid="onboarding-next-1"
              className="h-14 flex-1 rounded-xl bg-green-500 text-black font-extrabold uppercase tracking-wider disabled:opacity-30 active:scale-95 flex items-center justify-center gap-2"
            >
              Continue <ArrowRight size={18} weight="bold" />
            </button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="flex-1 flex flex-col" data-testid="onboarding-step-2">
          <div className="flex items-center gap-2 bg-white/5 px-3 py-1.5 rounded-full self-start mb-4">
            <Barbell size={12} weight="fill" className="text-green-500" />
            <span className="text-[10px] font-bold tracking-[0.2em] uppercase text-white/60">Experience</span>
          </div>
          <h1 className="font-heading text-4xl font-black uppercase tracking-tight leading-tight">
            How long have you been <span className="text-green-500">training?</span>
          </h1>

          <div className="mt-8">
            <label className="text-[10px] font-bold tracking-[0.2em] uppercase text-white/50 mb-1.5 block">Months of training</label>
            <input
              type="number"
              inputMode="numeric"
              value={months}
              onChange={(e) => setMonths(e.target.value)}
              data-testid="onboarding-months"
              placeholder="0"
              className="h-14 w-full bg-white/5 border border-white/10 rounded-xl px-4 text-white placeholder:text-white/30 focus:border-green-500 outline-none text-base"
            />
            <div className="flex flex-wrap gap-1.5 mt-3">
              {[0, 3, 6, 12, 24, 36, 60].map((m) => (
                <button
                  key={m}
                  onClick={() => setMonths(String(m))}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider ${
                    String(m) === months ? 'bg-green-500 text-black' : 'bg-white/5 text-white/60'
                  }`}
                  data-testid={`months-preset-${m}`}
                >
                  {m === 0 ? 'New' : `${m}m+`}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-[#121212] rounded-2xl border border-green-500/20 p-5 mt-6" data-testid="initial-xp-card">
            <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-white/40">Starting Level</p>
            <div className="flex items-center justify-between mt-1">
              <div>
                <p className="font-heading text-3xl font-black uppercase leading-none text-white">{lvl.current.name}</p>
                <p className="text-xs text-white/50 mt-1">Level {lvl.current.level}</p>
              </div>
              <div className="text-right">
                <div className="flex items-center gap-1 justify-end">
                  <Lightning size={14} weight="fill" className="text-green-500" />
                  <p className="font-number text-4xl text-green-500 leading-none">{initXp}</p>
                </div>
                <p className="text-[10px] font-bold tracking-wider uppercase text-white/40 mt-1">Bonus XP</p>
              </div>
            </div>
          </div>

          <div className="flex gap-2 mt-auto pt-4">
            <button
              onClick={() => setStep(1)}
              data-testid="onboarding-back-2"
              className="h-14 px-5 rounded-xl bg-white/5 border border-white/10 text-white font-bold uppercase tracking-wider active:scale-95"
            >
              Back
            </button>
            <button
              onClick={finish}
              disabled={busy || months === ''}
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
