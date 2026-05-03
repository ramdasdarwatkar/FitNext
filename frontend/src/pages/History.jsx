import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, dateStr, uuid, nowIso, enqueue } from '../lib/db';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { CaretLeft, CaretRight, Copy, Export } from '@phosphor-icons/react';

function getMonthMatrix(year, month) {
  // month 0-indexed, returns an array of weeks, each week array of Date or null
  const first = new Date(year, month, 1);
  const last = new Date(year, month + 1, 0);
  const startWeekday = first.getDay(); // Sun=0
  const daysInMonth = last.getDate();
  const cells = [];
  for (let i = 0; i < startWeekday; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(year, month, d));
  while (cells.length % 7) cells.push(null);
  const weeks = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

export default function History() {
  const { user } = useAuth();
  const nav = useNavigate();
  const now = new Date();
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth());
  const [selected, setSelected] = useState(dateStr(now));

  const workouts = useLiveQuery(() => (user ? db.workouts.where('user_id').equals(user.id).toArray() : []), [user?.id], []);
  const rest_days = useLiveQuery(() => (user ? db.rest_days.where('user_id').equals(user.id).toArray() : []), [user?.id], []);
  const allSets = useLiveQuery(() => (user ? db.sets.where('user_id').equals(user.id).toArray() : []), [user?.id], []);
  const exercises = useLiveQuery(() => (user ? db.exercises.where('user_id').equals(user.id).toArray() : []), [user?.id], []);

  const weeks = useMemo(() => getMonthMatrix(viewYear, viewMonth), [viewYear, viewMonth]);
  const exMap = useMemo(() => new Map((exercises || []).map((e) => [e.id, e])), [exercises]);

  const statusFor = (ds) => {
    if ((workouts || []).some((w) => w.date === ds && w.completed)) return 'workout';
    if ((rest_days || []).some((r) => r.date === ds)) return 'rest';
    const d = new Date(ds + 'T00:00:00');
    const today = new Date(dateStr(new Date()) + 'T00:00:00');
    if (d < today) return 'missed';
    return null;
  };

  const dayWorkouts = useMemo(
    () => (workouts || []).filter((w) => w.date === selected && w.completed),
    [workouts, selected]
  );

  const computeVolume = (workoutId) => {
    const ss = (allSets || []).filter((s) => s.workout_id === workoutId && s.completed);
    return ss.reduce((sum, s) => sum + ((s.reps || 0) * (s.weight || 0)), 0);
  };

  const prevMonth = () => {
    const m = new Date(viewYear, viewMonth - 1, 1);
    setViewYear(m.getFullYear());
    setViewMonth(m.getMonth());
  };
  const nextMonth = () => {
    const m = new Date(viewYear, viewMonth + 1, 1);
    setViewYear(m.getFullYear());
    setViewMonth(m.getMonth());
  };

  const repeatWorkout = async (w) => {
    const today = dateStr(new Date());
    const src = w;
    const srcSets = (allSets || []).filter((s) => s.workout_id === src.id);
    let target = (workouts || []).find((x) => x.date === today && !x.completed);
    if (!target) {
      target = {
        id: uuid(),
        user_id: user.id,
        date: today,
        start_time: nowIso(),
        end_time: null,
        note: '',
        exercise_ids: src.exercise_ids || [],
        completed: 0,
        duration_sec: 0,
        updated_at: nowIso(),
      };
      await db.workouts.put(target);
      await enqueue(user.id, 'workouts', 'upsert', { ...target, completed: false });
    } else {
      const exIds = Array.from(new Set([...(target.exercise_ids || []), ...(src.exercise_ids || [])]));
      const upd = { ...target, exercise_ids: exIds, updated_at: nowIso() };
      await db.workouts.put(upd);
      await enqueue(user.id, 'workouts', 'upsert', { ...upd, completed: !!upd.completed });
      target = upd;
    }
    for (const [idx, s] of srcSets.entries()) {
      const ns = { ...s, id: uuid(), workout_id: target.id, completed: 0, set_number: idx + 1, updated_at: nowIso() };
      await db.sets.put(ns);
      await enqueue(user.id, 'sets', 'upsert', { ...ns, completed: false });
    }
    nav(`/workout?date=${today}`);
  };

  const exportWorkout = (w) => {
    // Simple client-side export: open a data URL of a canvas snapshot
    const canvas = document.createElement('canvas');
    canvas.width = 720;
    canvas.height = 1080;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#0A0A0A';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#22c55e';
    ctx.font = 'bold 64px sans-serif';
    ctx.fillText('FITPWA', 40, 100);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 40px sans-serif';
    ctx.fillText(w.date, 40, 160);
    ctx.font = '24px sans-serif';
    ctx.fillText(`Duration: ${Math.round((w.duration_sec || 0) / 60)} min`, 40, 210);
    ctx.fillText(`Volume: ${computeVolume(w.id).toLocaleString()} kg`, 40, 250);
    let y = 320;
    ctx.fillStyle = '#22c55e';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText('EXERCISES', 40, y);
    y += 40;
    ctx.fillStyle = '#fff';
    ctx.font = '22px sans-serif';
    for (const exId of w.exercise_ids || []) {
      const ex = exMap.get(exId);
      if (!ex) continue;
      const ss = (allSets || []).filter((s) => s.workout_id === w.id && s.exercise_id === exId);
      ctx.fillText(`• ${ex.name} — ${ss.length} sets`, 40, y);
      y += 34;
      if (y > 1020) break;
    }
    const a = document.createElement('a');
    a.download = `workout-${w.date}.png`;
    a.href = canvas.toDataURL('image/png');
    a.click();
  };

  return (
    <div className="px-4 flex flex-col gap-4 pt-4" data-testid="history-screen">
      <div>
        <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-white/40">History</p>
        <h1 className="font-heading text-3xl font-black uppercase tracking-tight">Your Log</h1>
      </div>

      <div className="flex items-center justify-between">
        <button onClick={prevMonth} className="h-10 w-10 rounded-full bg-white/5 flex items-center justify-center" data-testid="history-prev-month"><CaretLeft size={18} /></button>
        <p className="font-heading text-xl font-bold uppercase tracking-tight">
          {new Date(viewYear, viewMonth, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
        </p>
        <button onClick={nextMonth} className="h-10 w-10 rounded-full bg-white/5 flex items-center justify-center" data-testid="history-next-month"><CaretRight size={18} /></button>
      </div>

      <div className="grid grid-cols-7 gap-1.5 text-center" data-testid="history-calendar">
        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
          <div key={i} className="text-[10px] font-bold tracking-wider uppercase text-white/30 py-1">{d}</div>
        ))}
        {weeks.flat().map((d, i) => {
          if (!d) return <div key={i} />;
          const ds = dateStr(d);
          const status = statusFor(ds);
          const isSel = ds === selected;
          const dotColor =
            status === 'workout' ? 'bg-green-500' :
            status === 'rest' ? 'bg-blue-400' :
            status === 'missed' ? 'bg-red-500/60' :
            'bg-transparent';
          return (
            <button
              key={i}
              onClick={() => setSelected(ds)}
              data-testid={`hist-day-${ds}`}
              className={`aspect-square rounded-lg flex flex-col items-center justify-center active:scale-95 transition-all ${
                isSel ? 'bg-green-500 text-black' : 'bg-[#121212] border border-white/5 text-white/80'
              }`}
            >
              <span className={`text-sm font-bold ${isSel ? 'text-black' : 'text-white'}`}>{d.getDate()}</span>
              <div className={`h-1 w-1 rounded-full mt-0.5 ${isSel ? 'bg-black' : dotColor}`} />
            </button>
          );
        })}
      </div>

      {/* Day detail */}
      <div className="bg-[#121212] rounded-2xl border border-white/10 p-4" data-testid="history-day-detail">
        <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-white/40">
          {new Date(selected + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
        </p>
        {dayWorkouts.length === 0 ? (
          <p className="mt-3 text-sm text-white/40">No completed workout on this day.</p>
        ) : dayWorkouts.map((w) => {
          const byEx = new Map();
          for (const s of (allSets || []).filter((s) => s.workout_id === w.id)) {
            if (!byEx.has(s.exercise_id)) byEx.set(s.exercise_id, []);
            byEx.get(s.exercise_id).push(s);
          }
          const totalSets = (allSets || []).filter((s) => s.workout_id === w.id && s.completed).length;
          const volume = computeVolume(w.id);
          const durMin = Math.round((w.duration_sec || 0) / 60);
          return (
            <div key={w.id} className="mt-3" data-testid={`hist-workout-${w.id}`}>
              <div className="grid grid-cols-3 gap-2">
                <div><p className="font-number text-2xl text-white leading-none">{totalSets}</p><p className="text-[10px] uppercase text-white/40 mt-1">Sets</p></div>
                <div><p className="font-number text-2xl text-white leading-none">{durMin}</p><p className="text-[10px] uppercase text-white/40 mt-1">Minutes</p></div>
                <div><p className="font-number text-2xl text-green-500 leading-none">{Math.round(volume).toLocaleString()}</p><p className="text-[10px] uppercase text-white/40 mt-1">kg volume</p></div>
              </div>
              <div className="mt-3 space-y-1.5">
                {Array.from(byEx.entries()).map(([exId, ss]) => {
                  const ex = exMap.get(exId);
                  if (!ex) return null;
                  return (
                    <div key={exId} className="flex justify-between text-sm">
                      <span className="text-white/80">{ex.name}</span>
                      <span className="text-white/50">{ss.length} × sets</span>
                    </div>
                  );
                })}
              </div>
              {w.note && <p className="text-xs text-white/50 italic mt-3">"{w.note}"</p>}
              <div className="flex gap-2 mt-4">
                <button onClick={() => repeatWorkout(w)} className="h-10 flex-1 rounded-lg bg-green-500 text-black font-bold uppercase text-xs tracking-wider flex items-center justify-center gap-1 active:scale-95" data-testid={`repeat-${w.id}`}>
                  <Copy size={14} weight="bold" /> Repeat
                </button>
                <button onClick={() => exportWorkout(w)} className="h-10 flex-1 rounded-lg bg-white/5 border border-white/10 text-white font-bold uppercase text-xs tracking-wider flex items-center justify-center gap-1 active:scale-95" data-testid={`export-${w.id}`}>
                  <Export size={14} /> Export
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
