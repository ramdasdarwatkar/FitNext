import { useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { useAuth } from '../context/AuthContext';
import { db, uuid, nowIso, todayStr, enqueue } from '../lib/db';
import { Copy, Export, Check } from '@phosphor-icons/react';

export default function HistoryDetail() {
  const { user } = useAuth();
  const nav = useNavigate();
  const { date } = useParams();

  const workouts = useLiveQuery(() => (user ? db.workouts.where('user_id').equals(user.id).toArray() : []), [user?.id], []);
  const allSets = useLiveQuery(() => (user ? db.sets.where('user_id').equals(user.id).toArray() : []), [user?.id], []);
  const exercises = useLiveQuery(() => (user ? db.exercises.where('user_id').equals(user.id).toArray() : []), [user?.id], []);
  const exMap = useMemo(() => new Map((exercises || []).map((e) => [e.id, e])), [exercises]);

  const workout = useMemo(
    () => (workouts || []).find((w) => w.date === date && w.completed),
    [workouts, date]
  );

  const setsByExercise = useMemo(() => {
    if (!workout) return new Map();
    const byEx = new Map();
    for (const s of (allSets || []).filter((s) => s.workout_id === workout.id)) {
      if (!byEx.has(s.exercise_id)) byEx.set(s.exercise_id, []);
      byEx.get(s.exercise_id).push(s);
    }
    for (const arr of byEx.values()) arr.sort((a, b) => a.set_number - b.set_number);
    return byEx;
  }, [workout, allSets]);

  const computeVolume = (id) => (allSets || []).filter((s) => s.workout_id === id && s.completed).reduce((sum, s) => sum + (s.reps || 0) * (s.weight || 0), 0);

  const repeat = async () => {
    if (!workout) return;
    const today = todayStr();
    const srcSets = (allSets || []).filter((s) => s.workout_id === workout.id);
    let target = (workouts || []).find((x) => !x.completed);
    if (!target) {
      target = {
        id: uuid(), user_id: user.id, date: today,
        start_time: nowIso(), end_time: null, note: '',
        exercise_ids: workout.exercise_ids || [], completed: false, duration_sec: 0, updated_at: nowIso(),
      };
      await db.workouts.put(target);
      await enqueue(user.id, 'workouts', 'upsert', target);
    } else {
      const exIds = Array.from(new Set([...(target.exercise_ids || []), ...(workout.exercise_ids || [])]));
      const upd = { ...target, exercise_ids: exIds, updated_at: nowIso() };
      await db.workouts.put(upd);
      await enqueue(user.id, 'workouts', 'upsert', upd);
      target = upd;
    }
    for (const [idx, s] of srcSets.entries()) {
      const ns = { ...s, id: uuid(), workout_id: target.id, completed: false, set_number: idx + 1, updated_at: nowIso() };
      await db.sets.put(ns);
      await enqueue(user.id, 'sets', 'upsert', ns);
    }
    nav('/workout');
  };

  const exportImg = () => {
    if (!workout) return;
    const canvas = document.createElement('canvas');
    canvas.width = 720; canvas.height = 1080;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#0A0A0A';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#22c55e';
    ctx.font = 'bold 64px sans-serif';
    ctx.fillText('FITPWA', 40, 100);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 40px sans-serif';
    ctx.fillText(workout.date, 40, 160);
    ctx.font = '24px sans-serif';
    ctx.fillText(`Duration: ${Math.round((workout.duration_sec || 0) / 60)} min`, 40, 210);
    ctx.fillText(`Volume: ${computeVolume(workout.id).toLocaleString()} kg`, 40, 250);
    let y = 320;
    ctx.fillStyle = '#22c55e';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText('EXERCISES', 40, y);
    y += 40;
    ctx.fillStyle = '#fff';
    ctx.font = '22px sans-serif';
    for (const [exId, ss] of setsByExercise.entries()) {
      const ex = exMap.get(exId);
      if (!ex) continue;
      ctx.fillText(`• ${ex.name} — ${ss.length} sets`, 40, y);
      y += 34;
      if (y > 1020) break;
    }
    const a = document.createElement('a');
    a.download = `workout-${workout.date}.png`;
    a.href = canvas.toDataURL('image/png');
    a.click();
  };

  if (!workout) {
    return (
      <div className="px-4 pt-6 text-center text-white/40" data-testid="history-detail-empty">
        <p>No completed workout on {date}.</p>
      </div>
    );
  }

  const totalSets = (allSets || []).filter((s) => s.workout_id === workout.id && s.completed).length;
  const volume = computeVolume(workout.id);
  const durMin = Math.round((workout.duration_sec || 0) / 60);

  return (
    <div className="px-4 flex flex-col gap-4 pt-2 pb-6" data-testid="history-detail-screen">
      <div className="bg-[#121212] rounded-2xl border border-white/10 p-4" data-testid="detail-summary">
        <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-white/40">
          {new Date(date + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
        </p>
        <div className="grid grid-cols-3 gap-2 mt-3">
          <div><p className="font-number text-3xl text-white leading-none">{totalSets}</p><p className="text-[10px] uppercase text-white/40 mt-1">Sets</p></div>
          <div><p className="font-number text-3xl text-white leading-none">{durMin}</p><p className="text-[10px] uppercase text-white/40 mt-1">Minutes</p></div>
          <div><p className="font-number text-3xl text-green-500 leading-none">{Math.round(volume).toLocaleString()}</p><p className="text-[10px] uppercase text-white/40 mt-1">Kg Volume</p></div>
        </div>
        {workout.note && <p className="text-sm text-white/70 italic mt-3 bg-white/5 rounded-lg p-3">"{workout.note}"</p>}
      </div>

      {Array.from(setsByExercise.entries()).map(([exId, ss]) => {
        const ex = exMap.get(exId);
        if (!ex) return null;
        return (
          <div key={exId} className="bg-[#121212] rounded-2xl border border-white/10 overflow-hidden" data-testid={`detail-exercise-${exId}`}>
            <div className="p-3 border-b border-white/5">
              <p className="font-heading text-lg font-bold uppercase text-white">{ex.name}</p>
              <p className="text-[10px] tracking-wider uppercase text-white/40">{ex.muscle_group}</p>
            </div>
            <div className="px-3 py-2">
              <div className="grid grid-cols-[32px_1fr_1fr_36px] gap-2 text-[10px] font-bold tracking-wider uppercase text-white/40 pb-1">
                <span>SET</span>
                <span className="text-center">REPS</span>
                <span className="text-center">KG</span>
                <span className="text-center">✓</span>
              </div>
              {ss.map((s) => (
                <div key={s.id} className="grid grid-cols-[32px_1fr_1fr_36px] gap-2 items-center py-2 border-b border-white/5 last:border-0" data-testid={`detail-set-${s.id}`}>
                  <span className={`text-center text-sm font-bold ${s.type === 'warmup' ? 'text-yellow-300' : 'text-white/60'}`}>
                    {s.type === 'warmup' ? 'W' : s.set_number}
                  </span>
                  <span className="text-center text-white text-base font-bold">{s.reps ?? '—'}</span>
                  <span className="text-center text-white text-base font-bold">{s.weight ?? '—'}</span>
                  <span className="flex justify-center">
                    {s.completed ? (
                      <span className="h-6 w-6 rounded-md bg-green-500 text-black flex items-center justify-center"><Check size={14} weight="bold" /></span>
                    ) : (
                      <span className="h-6 w-6 rounded-md bg-white/5 text-white/30 flex items-center justify-center">—</span>
                    )}
                  </span>
                </div>
              ))}
            </div>
          </div>
        );
      })}

      <div className="flex gap-2">
        <button onClick={repeat} className="h-12 flex-1 rounded-xl bg-green-500 text-black font-extrabold uppercase tracking-wider text-sm flex items-center justify-center gap-2 active:scale-95" data-testid="detail-repeat">
          <Copy size={16} weight="bold" /> Repeat
        </button>
        <button onClick={exportImg} className="h-12 flex-1 rounded-xl bg-white/5 border border-white/10 text-white font-bold uppercase tracking-wider text-sm flex items-center justify-center gap-2 active:scale-95" data-testid="detail-export">
          <Export size={16} /> Export
        </button>
      </div>
    </div>
  );
}
