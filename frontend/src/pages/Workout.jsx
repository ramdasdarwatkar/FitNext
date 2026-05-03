import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, uuid, nowIso, todayStr, enqueue } from '../lib/db';
import { useAuth } from '../context/AuthContext';
import { xpForWorkout } from '../lib/xp';
import ExercisePicker from '../components/ExercisePicker';
import RestTimer from '../components/RestTimer';
import { Plus, Trash, Check, X, Timer, ArrowUp, ArrowDown, Calendar } from '@phosphor-icons/react';
import { Dialog, DialogContent, DialogTitle } from '../components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '../components/ui/alert-dialog';

export default function Workout() {
  const { user } = useAuth();
  const nav = useNavigate();
  const [sp, setSp] = useSearchParams();
  const cloneId = sp.get('clone');

  const [pickerOpen, setPickerOpen] = useState(false);
  const [doneOpen, setDoneOpen] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [note, setNote] = useState('');
  const [workoutDate, setWorkoutDate] = useState(todayStr());
  const [restCfg, setRestCfg] = useState(null);
  const [nowMs, setNowMs] = useState(Date.now());

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const exercises = useLiveQuery(() => (user ? db.exercises.where('user_id').equals(user.id).toArray() : []), [user?.id], []);
  const workouts = useLiveQuery(() => (user ? db.workouts.where('user_id').equals(user.id).toArray() : []), [user?.id], []);
  const exMap = useMemo(() => new Map((exercises || []).map((e) => [e.id, e])), [exercises]);

  // Find the ACTIVE workout (not completed) — always, never reopen completed
  const workout = useMemo(() => (workouts || []).find((w) => !w.completed), [workouts]);
  const sets = useLiveQuery(
    () => (user && workout?.id ? db.sets.where('workout_id').equals(workout.id).toArray() : []),
    [workout?.id], []
  );

  useEffect(() => { if (workout?.date) setWorkoutDate(workout.date); }, [workout?.date]);

  const ensureWorkout = async () => {
    if (workout) return workout;
    const row = {
      id: uuid(), user_id: user.id, date: workoutDate,
      start_time: nowIso(), end_time: null, note: '',
      exercise_ids: [], completed: false, duration_sec: 0, updated_at: nowIso(),
    };
    await db.workouts.put(row);
    await enqueue(user.id, 'workouts', 'upsert', row);
    return row;
  };

  // Clone source workout if ?clone=<id>
  useEffect(() => {
    if (!user || !cloneId || !exercises?.length) return;
    (async () => {
      const src = await db.workouts.get(cloneId);
      if (!src) return;
      const w = await ensureWorkout();
      const srcSets = await db.sets.where('workout_id').equals(cloneId).toArray();
      const exIds = Array.from(new Set(srcSets.map((s) => s.exercise_id)));
      const already = new Set(w.exercise_ids || []);
      const merged = [...(w.exercise_ids || [])];
      for (const id of exIds) if (!already.has(id)) merged.push(id);
      const upd = { ...w, exercise_ids: merged, updated_at: nowIso() };
      await db.workouts.put(upd);
      await enqueue(user.id, 'workouts', 'upsert', upd);
      for (const [idx, s] of srcSets.entries()) {
        const ns = {
          id: uuid(), workout_id: w.id, exercise_id: s.exercise_id, user_id: user.id,
          set_number: idx + 1, reps: s.reps, weight: s.weight, distance: s.distance,
          duration: s.duration, steps: s.steps, type: s.type || 'main',
          completed: false, updated_at: nowIso(),
        };
        await db.sets.put(ns);
        await enqueue(user.id, 'sets', 'upsert', ns);
      }
      setSp({}, { replace: true });
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cloneId, user?.id, exercises?.length]);

  const runningDurationSec = useMemo(() => {
    if (!workout?.start_time) return 0;
    return Math.max(0, Math.floor((nowMs - new Date(workout.start_time).getTime()) / 1000));
  }, [workout, nowMs]);

  const formatDur = (sec) => {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const addExercises = async (arr) => {
    if (!arr.length) return;
    const w = await ensureWorkout();
    const exIds = Array.from(new Set([...(w.exercise_ids || []), ...arr.map((e) => e.id)]));
    const upd = { ...w, exercise_ids: exIds, updated_at: nowIso() };
    await db.workouts.put(upd);
    await enqueue(user.id, 'workouts', 'upsert', upd);
  };

  const removeExercise = async (exerciseId) => {
    if (!workout) return;
    const exIds = (workout.exercise_ids || []).filter((id) => id !== exerciseId);
    const upd = { ...workout, exercise_ids: exIds, updated_at: nowIso() };
    await db.workouts.put(upd);
    await enqueue(user.id, 'workouts', 'upsert', upd);
    const toDel = (sets || []).filter((s) => s.exercise_id === exerciseId);
    for (const s of toDel) {
      await db.sets.delete(s.id);
      await enqueue(user.id, 'sets', 'delete', { id: s.id });
    }
  };

  const moveExercise = async (idx, dir) => {
    if (!workout) return;
    const list = [...(workout.exercise_ids || [])];
    const j = idx + dir;
    if (j < 0 || j >= list.length) return;
    [list[idx], list[j]] = [list[j], list[idx]];
    const upd = { ...workout, exercise_ids: list, updated_at: nowIso() };
    await db.workouts.put(upd);
    await enqueue(user.id, 'workouts', 'upsert', upd);
  };

  const addSet = async (exercise) => {
    const w = await ensureWorkout();
    const existingForEx = (sets || []).filter((s) => s.exercise_id === exercise.id);
    const lastSet = existingForEx[existingForEx.length - 1];
    const row = {
      id: uuid(), workout_id: w.id, exercise_id: exercise.id, user_id: user.id,
      set_number: existingForEx.length + 1,
      reps: lastSet?.reps || null, weight: lastSet?.weight || null,
      distance: lastSet?.distance || null, duration: lastSet?.duration || null,
      steps: lastSet?.steps || null,
      type: 'main', completed: false, updated_at: nowIso(),
    };
    await db.sets.put(row);
    await enqueue(user.id, 'sets', 'upsert', row);
  };

  const updateSet = async (set, patch) => {
    const upd = { ...set, ...patch, updated_at: nowIso() };
    await db.sets.put(upd);
    await enqueue(user.id, 'sets', 'upsert', upd);
  };

  const toggleComplete = async (set) => {
    const wasCompleted = !!set.completed;
    await updateSet(set, { completed: !wasCompleted });
    if (!wasCompleted) {
      const ex = exMap.get(set.exercise_id);
      const seconds = ex?.rest_seconds || 90;
      setRestCfg({ key: Date.now(), seconds });
    }
  };

  const deleteSet = async (set) => {
    await db.sets.delete(set.id);
    await enqueue(user.id, 'sets', 'delete', { id: set.id });
    // Renumber remaining sets for this exercise
    const remaining = (sets || [])
      .filter((s) => s.exercise_id === set.exercise_id && s.id !== set.id)
      .sort((a, b) => a.set_number - b.set_number);
    for (let i = 0; i < remaining.length; i++) {
      if (remaining[i].set_number !== i + 1) {
        const upd = { ...remaining[i], set_number: i + 1, updated_at: nowIso() };
        await db.sets.put(upd);
        await enqueue(user.id, 'sets', 'upsert', upd);
      }
    }
  };

  const discardWorkout = async () => {
    if (!workout) { nav('/'); return; }
    const toDel = await db.sets.where('workout_id').equals(workout.id).toArray();
    for (const s of toDel) {
      await db.sets.delete(s.id);
      await enqueue(user.id, 'sets', 'delete', { id: s.id });
    }
    await db.workouts.delete(workout.id);
    await enqueue(user.id, 'workouts', 'delete', { id: workout.id });
    setDiscardOpen(false);
    nav('/');
  };

  const finishWorkout = async () => {
    if (!workout) return;
    const end_time = nowIso();
    const duration_sec = Math.floor((new Date(end_time) - new Date(workout.start_time)) / 1000);
    const duration_min = duration_sec / 60;
    const firstOfDay = !(workouts || []).some((w) => w.date === workoutDate && w.completed && w.id !== workout.id);
    const { delta, reasons } = xpForWorkout({ duration_min, isFirstOfDay: firstOfDay });

    const upd = { ...workout, date: workoutDate, completed: true, end_time, duration_sec, note: note || workout.note || '', updated_at: nowIso() };
    await db.workouts.put(upd);
    await enqueue(user.id, 'workouts', 'upsert', upd);

    if (delta !== 0) {
      const xpRow = { id: uuid(), user_id: user.id, date: workoutDate, delta, reason: reasons.join(', '), updated_at: nowIso() };
      await db.xp_log.put(xpRow);
      await enqueue(user.id, 'xp_log', 'upsert', xpRow);
    }
    const p = await db.profile.get(user.id);
    const newProfile = {
      ...p, xp: (p.xp || 0) + delta, last_workout_date: workoutDate,
      last_activity_date: todayStr(), updated_at: nowIso(),
    };
    await db.profile.put(newProfile);
    await enqueue(user.id, 'profile', 'upsert', newProfile);

    setDoneOpen(false);
    setNote('');
    nav('/');
  };

  const exerciseBlocks = useMemo(() => {
    if (!workout?.exercise_ids) return [];
    return workout.exercise_ids.map((id) => exMap.get(id)).filter(Boolean);
  }, [workout?.exercise_ids, exMap]);

  // Limit inputs to 2 to avoid horizontal scroll
  const getInputConfig = (ex) => {
    const m = ex.metrics || ['reps', 'weight'];
    if (m.includes('reps') && m.includes('weight')) return ['reps', 'weight'];
    if (m.includes('distance') && m.includes('duration')) return ['distance', 'duration'];
    if (m.includes('reps') && m.includes('bodyweight')) return ['reps'];
    if (m.includes('duration')) return ['duration'];
    if (m.includes('steps')) return ['steps'];
    return m.filter((x) => x !== 'bodyweight').slice(0, 2);
  };
  const labelFor = (f) => ({ reps: 'Reps', weight: 'Kg', distance: 'Km', duration: 'Min', steps: 'Steps' }[f] || f);

  // Empty-state date picker
  if (!workout && !cloneId) {
    return (
      <div className="px-4 pt-4 pb-8 flex flex-col gap-4" data-testid="workout-empty-state">
        <div className="bg-[#121212] rounded-2xl border border-white/10 p-5">
          <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-white/40">Log for</p>
          <div className="flex items-center gap-2 mt-2">
            <Calendar size={18} className="text-green-500" />
            <input
              type="date"
              value={workoutDate}
              onChange={(e) => setWorkoutDate(e.target.value)}
              max={todayStr()}
              data-testid="workout-date-picker"
              className="h-14 w-full bg-white/5 border border-white/10 rounded-xl px-4 text-white focus:border-green-500 outline-none"
            />
          </div>
          <p className="text-xs text-white/40 mt-2">You can change this later before finishing.</p>
        </div>
        <button
          onClick={async () => { await ensureWorkout(); }}
          data-testid="start-new-workout"
          className="h-14 w-full rounded-xl bg-green-500 text-black font-extrabold uppercase tracking-wider active:scale-95"
        >
          Start Logging
        </button>
      </div>
    );
  }

  return (
    <div className="px-4 flex flex-col gap-4 pb-36" data-testid="workout-screen">
      <div className="flex items-start justify-between gap-3" data-testid="workout-timer-bar">
        <div className="flex-1 min-w-0">
          <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-white/40">Workout</p>
          {workout?.start_time ? (
            <div className="flex items-center gap-2 mt-1">
              <Timer size={18} weight="fill" className="text-green-500" />
              <span className="font-mono-timer text-2xl text-green-500" data-testid="workout-duration">{formatDur(runningDurationSec)}</span>
            </div>
          ) : (
            <p className="font-heading text-xl font-bold uppercase text-white leading-tight mt-1">
              {new Date(workoutDate + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
            </p>
          )}
        </div>
        <button
          onClick={() => setPickerOpen(true)}
          data-testid="add-exercise-btn"
          className="h-11 px-4 rounded-xl bg-green-500 text-black font-bold uppercase tracking-wider text-xs flex items-center gap-1.5 active:scale-95 shadow-[0_0_16px_rgba(34,197,94,0.3)]"
        >
          <Plus size={16} weight="bold" /> Exercise
        </button>
      </div>

      {exerciseBlocks.length === 0 && (
        <div className="text-center py-20" data-testid="workout-empty">
          <p className="font-heading text-2xl font-bold uppercase text-white/60">No exercises yet</p>
          <p className="text-sm text-white/40 mt-2">Tap the + button below to add your first.</p>
        </div>
      )}

      {exerciseBlocks.map((ex, idx) => {
        const exSets = (sets || []).filter((s) => s.exercise_id === ex.id).sort((a, b) => a.set_number - b.set_number);
        const fields = getInputConfig(ex);
        return (
          <div key={ex.id} className="bg-[#121212] rounded-2xl border border-white/10 overflow-hidden" data-testid={`exercise-block-${ex.id}`}>
            <div className="flex items-center justify-between p-3 border-b border-white/5 gap-2">
              <div className="flex-1 min-w-0">
                <p className="font-heading text-lg font-bold uppercase text-white leading-tight truncate">{ex.name}</p>
                <p className="text-[10px] font-bold tracking-wider uppercase text-white/40">{ex.muscle_group}</p>
              </div>
              <div className="flex items-center gap-1">
                <button onClick={() => moveExercise(idx, -1)} disabled={idx === 0} className="h-9 w-9 rounded-lg bg-white/5 flex items-center justify-center active:scale-95 text-white/60 disabled:opacity-20" data-testid={`move-up-${ex.id}`}>
                  <ArrowUp size={14} weight="bold" />
                </button>
                <button onClick={() => moveExercise(idx, +1)} disabled={idx === exerciseBlocks.length - 1} className="h-9 w-9 rounded-lg bg-white/5 flex items-center justify-center active:scale-95 text-white/60 disabled:opacity-20" data-testid={`move-down-${ex.id}`}>
                  <ArrowDown size={14} weight="bold" />
                </button>
                <button onClick={() => removeExercise(ex.id)} className="h-9 w-9 rounded-lg bg-white/5 flex items-center justify-center active:scale-95 text-red-400" data-testid={`remove-exercise-${ex.id}`}>
                  <Trash size={14} />
                </button>
              </div>
            </div>

            <div className="px-3 pt-2">
              <div className="grid grid-cols-[32px_1fr_1fr_36px_28px] gap-2 text-[10px] font-bold tracking-wider uppercase text-white/40 pb-1">
                <span className="text-center">SET</span>
                <span className="text-center">{labelFor(fields[0] || 'reps')}</span>
                <span className="text-center">{labelFor(fields[1] || 'weight')}</span>
                <span className="text-center">✓</span>
                <span></span>
              </div>

              {exSets.map((s) => (
                <div
                  key={s.id}
                  className="grid grid-cols-[32px_1fr_1fr_36px_28px] gap-2 items-center py-2 border-b border-white/5 last:border-0"
                  data-testid={`set-row-${s.id}`}
                >
                  <button
                    onClick={() => updateSet(s, { type: s.type === 'warmup' ? 'main' : 'warmup' })}
                    className={`h-9 w-8 rounded-md text-xs font-bold ${s.type === 'warmup' ? 'bg-yellow-400/20 text-yellow-300' : 'bg-white/5 text-white/60'}`}
                    data-testid={`set-type-${s.id}`}
                  >
                    {s.type === 'warmup' ? 'W' : s.set_number}
                  </button>
                  {[fields[0], fields[1]].map((f, i) => f ? (
                    <input
                      key={f}
                      type="number"
                      inputMode="decimal"
                      value={s[f] ?? ''}
                      onChange={(e) => updateSet(s, { [f]: e.target.value === '' ? null : parseFloat(e.target.value) })}
                      placeholder="0"
                      data-testid={`set-${f}-${s.id}`}
                      className={`h-10 w-full min-w-0 bg-transparent border-b-2 text-white text-center font-bold text-base focus:outline-none ${s.completed ? 'border-green-500/50 text-green-400' : 'border-white/10 focus:border-green-500'}`}
                    />
                  ) : <span key={i} />)}
                  <button
                    onClick={() => toggleComplete(s)}
                    data-testid={`set-complete-${s.id}`}
                    className={`h-9 w-9 rounded-md flex items-center justify-center transition-colors ${s.completed ? 'bg-green-500 text-black' : 'bg-white/5 text-white/40'}`}
                  >
                    <Check size={15} weight="bold" />
                  </button>
                  <button
                    onClick={() => deleteSet(s)}
                    className="h-8 w-7 rounded-md bg-white/5 text-white/40 flex items-center justify-center"
                    data-testid={`set-delete-${s.id}`}
                  >
                    <X size={12} />
                  </button>
                </div>
              ))}

              <button
                onClick={() => addSet(ex)}
                data-testid={`add-set-${ex.id}`}
                className="h-10 w-full my-2 rounded-lg bg-white/5 text-white/80 text-sm font-bold uppercase tracking-wider flex items-center justify-center gap-1 active:scale-95 hover:bg-white/10"
              >
                <Plus size={14} weight="bold" /> Add Set
              </button>
            </div>
          </div>
        );
      })}

      {workout && (
        <div className="fixed bottom-4 left-0 right-0 z-30 px-4">
          <div className="max-w-md mx-auto flex gap-2">
            <button
              onClick={() => setDiscardOpen(true)}
              data-testid="workout-discard"
              className="h-14 px-5 rounded-xl bg-white/5 border border-white/10 text-white/80 font-bold uppercase tracking-wider text-sm active:scale-95"
            >
              Discard
            </button>
            <button
              onClick={() => setDoneOpen(true)}
              data-testid="workout-done"
              className="h-14 flex-1 rounded-xl bg-green-500 text-black font-extrabold uppercase tracking-wider active:scale-95"
            >
              Workout Done
            </button>
          </div>
        </div>
      )}

      {restCfg && (
        <RestTimer key={restCfg.key} seconds={restCfg.seconds} onComplete={() => setRestCfg(null)} onSkip={() => setRestCfg(null)} />
      )}

      <ExercisePicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        user_id={user?.id}
        excludedIds={new Set(workout?.exercise_ids || [])}
        onConfirm={addExercises}
      />

      <Dialog open={doneOpen} onOpenChange={setDoneOpen}>
        <DialogContent className="bg-[#0A0A0A] border-white/10 text-white max-w-md" data-testid="workout-done-modal">
          <DialogTitle className="font-heading text-2xl font-bold uppercase">Workout Done</DialogTitle>
          <p className="text-sm text-white/60">Duration: {formatDur(runningDurationSec)}</p>
          <div>
            <label className="text-[10px] font-bold tracking-wider uppercase text-white/50 mb-1 block">Workout Date</label>
            <input
              type="date"
              value={workoutDate}
              onChange={(e) => setWorkoutDate(e.target.value)}
              max={todayStr()}
              data-testid="done-date"
              className="h-14 w-full bg-white/5 border border-white/10 rounded-xl px-4 text-white focus:border-green-500 outline-none"
            />
          </div>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Any notes? (optional)"
            data-testid="workout-note"
            className="w-full h-20 bg-white/5 border border-white/10 rounded-xl p-3 text-white placeholder:text-white/40 focus:border-green-500 outline-none resize-none"
          />
          <div className="flex gap-2">
            <button onClick={() => setDoneOpen(false)} className="h-12 px-4 rounded-xl bg-white/5 border border-white/10 text-white font-bold" data-testid="done-cancel">Cancel</button>
            <button onClick={finishWorkout} className="h-12 flex-1 rounded-xl bg-green-500 text-black font-extrabold uppercase tracking-wider" data-testid="done-confirm">Save & Earn XP</button>
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog open={discardOpen} onOpenChange={setDiscardOpen}>
        <AlertDialogContent className="bg-[#0A0A0A] border-white/10 text-white" data-testid="discard-dialog">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-heading text-2xl uppercase">Discard workout?</AlertDialogTitle>
            <AlertDialogDescription className="text-white/60">
              This will delete all sets for this workout. You can't undo this.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="bg-white/5 border-white/10 text-white" data-testid="discard-cancel">Keep</AlertDialogCancel>
            <AlertDialogAction onClick={discardWorkout} className="bg-red-500 text-white" data-testid="discard-confirm">Discard</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
