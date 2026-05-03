import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, todayStr, dateStr, uuid, nowIso, enqueue } from '../lib/db';
import { useAuth } from '../context/AuthContext';
import XPHeader from '../components/XPHeader';
import CalendarStrip from '../components/CalendarStrip';
import BodyMap from '../components/BodyMap';
import SyncIndicator from '../components/SyncIndicator';
import { Barbell, MoonStars, TrendUp, TrendDown, Fire, Lightning, ArrowRight } from '@phosphor-icons/react';

export default function Dashboard() {
  const { user } = useAuth();
  const nav = useNavigate();
  const [recentGain, setRecentGain] = useState(null);

  const profile = useLiveQuery(
    async () => {
      if (!user) return null;
      const p = await db.profile.get(user.id);
      return p || null;
    },
    [user?.id]
  );
  const workouts = useLiveQuery(
    () => (user ? db.workouts.where('user_id').equals(user.id).toArray() : []),
    [user?.id], []
  );
  const rest_days = useLiveQuery(
    () => (user ? db.rest_days.where('user_id').equals(user.id).toArray() : []),
    [user?.id], []
  );
  const allSets = useLiveQuery(
    () => (user ? db.sets.where('user_id').equals(user.id).toArray() : []),
    [user?.id], []
  );
  const exercises = useLiveQuery(
    () => (user ? db.exercises.where('user_id').equals(user.id).toArray() : []),
    [user?.id], []
  );

  // Redirect to onboarding if no profile
  useEffect(() => {
    if (profile === null) nav('/onboarding', { replace: true });
  }, [profile, nav]);

  const today = todayStr();
  const activeWorkout = useMemo(
    () => (workouts || []).find((w) => !w.completed),
    [workouts]
  );
  const todayWorkout = useMemo(
    () => (workouts || []).find((w) => w.date === today && w.completed),
    [workouts, today]
  );
  const todayRest = useMemo(
    () => (rest_days || []).some((r) => r.date === today),
    [rest_days, today]
  );

  // Calendar strip days: last 10 + today + next 3
  const days = useMemo(() => {
    const arr = [];
    const now = new Date();
    for (let i = 9; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      arr.push(d);
    }
    for (let i = 1; i <= 3; i++) {
      const d = new Date(now);
      d.setDate(now.getDate() + i);
      arr.push(d);
    }
    return arr;
  }, []);

  const statusFor = (ds) => {
    const hasWorkout = (workouts || []).some((w) => w.date === ds && w.completed);
    if (hasWorkout) return 'workout';
    const hasRest = (rest_days || []).some((r) => r.date === ds);
    if (hasRest) return 'rest';
    const d = new Date(ds + 'T00:00:00');
    if (d < new Date(today + 'T00:00:00')) return 'missed';
    return null;
  };

  // Muscle intensity last 7 days
  const intensityMap = useMemo(() => {
    if (!allSets || !exercises) return {};
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    const sevenAgoStr = dateStr(sevenDaysAgo);
    const recentWorkoutIds = new Set(
      (workouts || [])
        .filter((w) => w.date >= sevenAgoStr && w.completed)
        .map((w) => w.id)
    );
    const exMap = new Map(exercises.map((e) => [e.id, e.muscle_group]));
    const counts = {};
    for (const s of allSets) {
      if (!recentWorkoutIds.has(s.workout_id)) continue;
      if (!s.completed) continue;
      const mg = exMap.get(s.exercise_id);
      if (!mg) continue;
      counts[mg] = (counts[mg] || 0) + 1;
    }
    const max = Math.max(1, ...Object.values(counts));
    const out = {};
    for (const [k, v] of Object.entries(counts)) out[k] = v / max;
    return out;
  }, [allSets, exercises, workouts]);

  // Weekly stats
  const weekStats = useMemo(() => {
    if (!workouts) return { count: 0, xp: 0 };
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);
    const weekStart = dateStr(weekAgo);
    const count = (workouts || []).filter((w) => w.completed && w.date >= weekStart).length;
    return { count };
  }, [workouts]);

  // Progress snapshot
  const [latestMetric, setLatestMetric] = useState(null);
  useEffect(() => {
    if (!user) return;
    db.body_metrics.where('user_id').equals(user.id).toArray().then((arr) => {
      arr.sort((a, b) => (a.date < b.date ? 1 : -1));
      setLatestMetric(arr[0] || null);
    });
  }, [user?.id, workouts]);

  // AI suggested routine (same weekday last week)
  const suggested = useMemo(() => {
    if (!workouts || !exercises || !allSets) return null;
    const d = new Date();
    d.setDate(d.getDate() - 7);
    const targetDate = dateStr(d);
    const w = (workouts || []).find((x) => x.date === targetDate && x.completed);
    if (!w) return null;
    const exIds = new Set((allSets || []).filter((s) => s.workout_id === w.id).map((s) => s.exercise_id));
    const names = (exercises || []).filter((e) => exIds.has(e.id)).map((e) => e.name);
    return names.length ? { workoutId: w.id, names } : null;
  }, [workouts, exercises, allSets]);

  // Insights
  const insights = useMemo(() => {
    const out = [];
    // Streak
    const sorted = (workouts || []).filter((w) => w.completed).map((w) => w.date).sort();
    let streak = 0;
    let d = new Date();
    while (true) {
      const s = dateStr(d);
      if (sorted.includes(s) || (rest_days || []).some((r) => r.date === s)) {
        streak++;
        d.setDate(d.getDate() - 1);
      } else break;
      if (streak > 50) break;
    }
    if (streak >= 2) out.push({ icon: Fire, text: `${streak}-day streak — keep it burning!` });

    // Muscle not trained
    if (Object.keys(intensityMap).length > 0) {
      const groups = ['chest', 'back', 'legs', 'shoulders', 'core'];
      const missing = groups.find((g) => !intensityMap[g]);
      if (missing) out.push({ icon: TrendDown, text: `${missing} hasn't been hit in 7+ days` });
    }

    // Week count
    if (weekStats.count >= 3) out.push({ icon: TrendUp, text: `${weekStats.count} workouts this week — strong!` });

    return out.slice(0, 3);
  }, [workouts, rest_days, intensityMap, weekStats]);

  const todaySuggestion = (() => {
    if (todayWorkout) return 'Train done — crush recovery';
    if (todayRest) return 'Rest logged — see you tomorrow';
    const wd = new Date().getDay();
    return wd === 0 ? 'Easy day — moderate session' : 'Train';
  })();

  const logRestDay = async () => {
    if (!user) return;
    if (todayRest) return;
    const row = {
      id: uuid(),
      user_id: user.id,
      date: today,
      updated_at: nowIso(),
    };
    await db.rest_days.put(row);
    await enqueue(user.id, 'rest_days', 'upsert', row);
    // +2 XP
    const xpRow = {
      id: uuid(),
      user_id: user.id,
      date: today,
      delta: 2,
      reason: 'Rest day',
      updated_at: nowIso(),
    };
    await db.xp_log.put(xpRow);
    await enqueue(user.id, 'xp_log', 'upsert', xpRow);
    const p = await db.profile.get(user.id);
    const newXp = (p.xp || 0) + 2;
    const updated = { ...p, xp: newXp, last_activity_date: today, updated_at: nowIso() };
    await db.profile.put(updated);
    await enqueue(user.id, 'profile', 'upsert', updated);
    setRecentGain({ id: xpRow.id, delta: 2 });
    setTimeout(() => setRecentGain(null), 1800);
  };

  if (profile === undefined) {
    return (
      <div className="px-4 pt-12 flex flex-col items-center justify-center min-h-[50vh]" data-testid="dashboard-loading">
        <div className="h-10 w-10 rounded-full border-2 border-green-500 border-t-transparent animate-spin" />
      </div>
    );
  }
  if (!profile) return null;

  const xp = profile.xp || 0;

  return (
    <div className="px-4 flex flex-col gap-4" data-testid="dashboard-screen">
      {/* Top bar */}
      <div className="flex items-center justify-between pt-4">
        <div>
          <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-white/40">Hey</p>
          <p className="text-lg font-bold text-white">{profile.name}</p>
        </div>
        <SyncIndicator />
      </div>

      {/* XP Header */}
      <XPHeader xp={xp} recentGain={recentGain} />

      {/* Calendar strip */}
      <CalendarStrip
        days={days}
        statusFor={statusFor}
        selectedDate={today}
        onSelect={(ds) => nav(`/workout?date=${ds}`)}
      />

      {/* Active workout banner */}
      {activeWorkout && (
        <button
          onClick={() => nav(`/workout?date=${activeWorkout.date}`)}
          data-testid="active-workout-banner"
          className="w-full bg-green-500 text-black p-4 rounded-2xl font-bold flex justify-between items-center shadow-[0_8px_32px_rgba(34,197,94,0.3)] active:scale-[0.98] transition-transform animate-workout-pulse"
        >
          <div className="text-left">
            <p className="text-[10px] font-bold tracking-[0.2em] uppercase opacity-70">In Progress</p>
            <p className="text-lg font-extrabold uppercase tracking-wide">Resume Workout</p>
          </div>
          <ArrowRight size={24} weight="bold" />
        </button>
      )}

      {/* Today status */}
      <div className="bg-[#121212] rounded-2xl border border-white/10 p-4" data-testid="today-status">
        <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-white/40">Today</p>
        <div className="flex items-center justify-between mt-2">
          <div>
            <p className="font-heading text-3xl font-black uppercase tracking-tight text-white">
              {todaySuggestion}
            </p>
            <div className="flex gap-2 mt-2">
              <span className={`text-[10px] font-bold tracking-wider uppercase px-2 py-0.5 rounded-full ${todayWorkout ? 'bg-green-500/15 text-green-400' : 'bg-white/5 text-white/40'}`}>
                {todayWorkout ? 'Trained' : 'No workout'}
              </span>
              <span className={`text-[10px] font-bold tracking-wider uppercase px-2 py-0.5 rounded-full ${todayRest ? 'bg-blue-500/15 text-blue-400' : 'bg-white/5 text-white/40'}`}>
                {todayRest ? 'Rest logged' : 'No rest'}
              </span>
            </div>
          </div>
          <Fire size={32} weight="fill" className="text-green-500" />
        </div>
      </div>

      {/* Body map */}
      <div className="bg-[#121212] rounded-2xl border border-white/10 p-4" data-testid="body-map-card">
        <div className="flex items-center justify-between mb-3">
          <div>
            <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-white/40">Body Map</p>
            <p className="font-heading text-xl font-bold uppercase text-white">Last 7 days</p>
          </div>
        </div>
        <BodyMap intensityMap={intensityMap} />
      </div>

      {/* Progress snapshot */}
      <div className="bg-[#121212] rounded-2xl border border-white/10 p-4" data-testid="progress-snapshot">
        <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-white/40">Progress</p>
        <div className="flex items-end justify-between mt-2">
          <div>
            <p className="font-number text-5xl text-white leading-none">
              {latestMetric?.weight ? latestMetric.weight.toFixed(1) : '—'}
              <span className="text-xl text-white/40 font-heading ml-1">kg</span>
            </p>
            <p className="text-xs text-white/50 mt-1">Current weight</p>
          </div>
          <div className="text-right">
            <p className="font-number text-2xl text-green-500 leading-none">
              {profile.goal_weight ? profile.goal_weight : '—'}
              <span className="text-sm text-white/40 font-heading ml-1">kg</span>
            </p>
            <p className="text-xs text-white/50 mt-1">Goal</p>
            {profile.goal_weight && latestMetric?.weight && (
              <div className="flex items-center gap-1 justify-end mt-1">
                {latestMetric.weight > profile.goal_weight
                  ? <TrendDown size={14} className="text-red-400" />
                  : <TrendUp size={14} className="text-green-500" />}
                <span className="text-xs text-white/60">
                  {Math.abs(latestMetric.weight - profile.goal_weight).toFixed(1)} kg
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Quick actions */}
      <div className="grid grid-cols-2 gap-3" data-testid="quick-actions">
        <button
          onClick={() => nav(`/workout?date=${today}`)}
          data-testid="start-workout-btn"
          className="h-16 rounded-2xl bg-green-500 text-black font-extrabold text-base uppercase tracking-wide active:scale-95 flex flex-col items-center justify-center gap-0.5 shadow-[0_8px_20px_rgba(34,197,94,0.25)]"
        >
          <Barbell size={20} weight="bold" />
          Start Workout
        </button>
        <button
          onClick={logRestDay}
          disabled={todayRest}
          data-testid="log-rest-btn"
          className="h-16 rounded-2xl bg-white/5 border border-white/10 text-white font-bold text-base uppercase tracking-wide active:scale-95 disabled:opacity-40 flex flex-col items-center justify-center gap-0.5"
        >
          <MoonStars size={20} />
          {todayRest ? 'Rest logged' : 'Log Rest'}
        </button>
      </div>

      {/* Suggested routine */}
      {suggested && (
        <button
          onClick={() => nav(`/workout?date=${today}&clone=${suggested.workoutId}`)}
          data-testid="suggested-routine"
          className="w-full text-left bg-[#121212] rounded-2xl border border-green-500/30 p-4 active:scale-[0.99] transition-transform"
        >
          <div className="flex items-center gap-2 mb-1">
            <Lightning size={12} weight="fill" className="text-green-500" />
            <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-green-400">Suggested</p>
          </div>
          <p className="font-heading text-xl font-bold uppercase text-white">
            Repeat last {new Date().toLocaleDateString('en-US', { weekday: 'long' })}
          </p>
          <p className="text-xs text-white/60 mt-1 truncate">
            {suggested.names.slice(0, 3).join(' • ')}
            {suggested.names.length > 3 ? ` +${suggested.names.length - 3}` : ''}
          </p>
        </button>
      )}

      {/* Insights */}
      {insights.length > 0 && (
        <div className="bg-[#121212] rounded-2xl border border-white/10 p-4" data-testid="insights-card">
          <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-white/40 mb-2">Insights</p>
          <div className="space-y-2">
            {insights.map((i, idx) => {
              const Ic = i.icon;
              return (
                <div key={idx} className="flex items-center gap-2 text-sm text-white/80">
                  <Ic size={16} className="text-green-500 shrink-0" weight="fill" />
                  <span>{i.text}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Weekly summary */}
      <div className="bg-[#121212] rounded-2xl border border-white/10 p-4" data-testid="summary-card">
        <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-white/40">This Week</p>
        <div className="grid grid-cols-2 gap-4 mt-2">
          <div>
            <p className="font-number text-4xl text-white leading-none">{weekStats.count}</p>
            <p className="text-xs text-white/50 mt-1">Workouts</p>
          </div>
          <div>
            <p className="font-number text-4xl text-green-500 leading-none">{xp}</p>
            <p className="text-xs text-white/50 mt-1">Total XP</p>
          </div>
        </div>
      </div>
    </div>
  );
}
