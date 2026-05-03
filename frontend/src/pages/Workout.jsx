import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, uuid, nowIso, todayStr, dateStr, enqueue } from '../lib/db';
import { useAuth } from '../context/AuthContext';
import { xpForWorkout } from '../lib/xp';
import CalendarStrip from '../components/CalendarStrip';
import ExercisePicker from '../components/ExercisePicker';
import RestTimer from '../components/RestTimer';
import { Plus, Trash, Check, X, CaretLeft, Timer } from '@phosphor-icons/react';
import { Dialog, DialogContent, DialogTitle } from '../components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '../components/ui/alert-dialog';

export default function Workout() {
  const { user } = useAuth();
  const nav = useNavigate();
  const [sp] = useSearchParams();
  const dateParam = sp.get('date') || todayStr();
  const cloneId = sp.get('clone');

  const [pickerOpen, setPickerOpen] = useState(false);
  const [doneOpen, setDoneOpen] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [note, setNote] = useState('');
  const [restCfg, setRestCfg] = useState(null); // { seconds }
  const [nowMs, setNowMs] = useState(Date.now());
  const [selectedDate, setSelectedDate] = useState(dateParam);

  // Tick for running duration
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const exercises = useLiveQuery(
    () => (user ? db.exercises.where('user_id').equals(user.id).toArray() : []),
    [user?.id], []
  );
  const workouts = useLiveQuery(
    () => (user ? db.workouts.where('user_id').equals(user.id).toArray() : []),
    [user?.id], []
  );
  const rest_days = useLiveQuery(
    () => (user ? db.rest_days.where('user_id').equals(user.id).toArray() : []),
    [user?.id], []
  );
  const exMap = useMemo(() => new Map((exercises || []).map((e) => [e.id, e])), [exercises]);

  // Find/create workout for selectedDate
  const workout = useMemo(
    () => (workouts || []).find((w) => w.date === selectedDate),
    [workouts, selectedDate]
  );
  const sets = useLiveQuery(
    () => (user && workout?.id ? db.sets.where('workout_id').equals(workout.id).toArray() : []),
    [workout?.id], []
  );

  // Ensure workout exists when adding sets/exercises
  const ensureWorkout = async () => {
    if (workout) return workout;
    const row = {
      id: uuid(),
      user_id: user.id,
      date: selectedDate,
      start_time: nowIso(),
      end_time: null,
      note: '',
      exercise_ids: [],
      completed: 0,
      duration_sec: 0,
      updated_at: nowIso(),
    };
    await db.workouts.put(row);
    await enqueue(user.id, 'workouts', 'upsert', { ...row, completed: false });
    return row;
  };

  // Clone workout on mount if cloneId
  useEffect(() => {
    if (!user || !cloneId || !exercises?.length) return;
    (async () => {
      const src = await db.workouts.get(cloneId);
      if (!src) return;
      const w = await ensureWorkout();
      const srcSets = await db.sets.where('workout_id').equals(cloneId).toArray();
      const exIds = Array.from(new Set(srcSets.map((s) => s.exercise_id)));
      const already = new Set((w.exercise_ids || []));
      const merged = [...(w.exercise_ids || [])];
      for (const id of exIds) if (!already.has(id)) merged.push(id);
      const upd = { ...w, exercise_ids: merged, updated_at: nowIso() };
      await db.workouts.put(upd);
      await enqueue(user.id, 'workouts', 'upsert', { ...upd, completed: !!upd.completed });
      // Pre-seed sets (uncompleted)
      for (const [idx, s] of srcSets.entries()) {
        const ns = {
          id: uuid(),
          workout_id: w.id,
          exercise_id: s.exercise_id,
          user_id: user.id,
          set_number: idx + 1,
          reps: s.reps || null,
          weight: s.weight || null,
          distance: s.distance || null,
          duration: s.duration || null,
          steps: s.steps || null,
          type: s.type || 'main',
          completed: 0,
          updated_at: nowIso(),
        };
        await db.sets.put(ns);
        await enqueue(user.id, 'sets', 'upsert', { ...ns, completed: false });
      }
      // Clear clone param
      nav(`/workout?date=${selectedDate}`, { replace: true });
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cloneId, user?.id, exercises?.length]);

  const runningDurationSec = useMemo(() => {
    if (!workout?.start_time) return 0;
    if (workout.completed && workout.end_time) {
      return Math.max(0, Math.floor((new Date(workout.end_time) - new Date(workout.start_time)) / 1000));
    }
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
    await enqueue(user.id, 'workouts', 'upsert', { ...upd, completed: !!upd.completed });
  };

  const removeExercise = async (exerciseId) => {
    if (!workout) return;
    const exIds = (workout.exercise_ids || []).filter((id) => id !== exerciseId);
    const upd = { ...workout, exercise_ids: exIds, updated_at: nowIso() };
    await db.workouts.put(upd);
    await enqueue(user.id, 'workouts', 'upsert', { ...upd, completed: !!upd.completed });
    const toDel = (sets || []).filter((s) => s.exercise_id === exerciseId);
    for (const s of toDel) {
      await db.sets.delete(s.id);
      await enqueue(user.id, 'sets', 'delete', { id: s.id });
    }
  };

  const addSet = async (exercise) => {
    const w = await ensureWorkout();
    const existingForEx = (sets || []).filter((s) => s.exercise_id === exercise.id);
    const lastSet = existingForEx[existingForEx.length - 1];
    const row = {
      id: uuid(),
      workout_id: w.id,
      exercise_id: exercise.id,
      user_id: user.id,
      set_number: existingForEx.length + 1,
      reps: lastSet?.reps || null,
      weight: lastSet?.weight || null,
      distance: lastSet?.distance || null,
      duration: lastSet?.duration || null,
      steps: lastSet?.steps || null,
      type: 'main',
      completed: 0,
      updated_at: nowIso(),
    };
    await db.sets.put(row);
    await enqueue(user.id, 'sets', 'upsert', { ...row, completed: false });
  };

  const updateSet = async (set, patch) => {
    const upd = { ...set, ...patch, updated_at: nowIso() };
    await db.sets.put(upd);
    await enqueue(user.id, 'sets', 'upsert', { ...upd, completed: !!upd.completed });
  };

  const toggleComplete = async (set) => {
    const wasCompleted = !!set.completed;
    await updateSet(set, { completed: wasCompleted ? 0 : 1 });
    if (!wasCompleted) {
      const ex = exMap.get(set.exercise_id);
      const seconds = ex?.rest_seconds || 90;
      setRestCfg({ key: Date.now(), seconds });
    }
  };

  const deleteSet = async (set) => {
    await db.sets.delete(set.id);
    await enqueue(user.id, 'sets', 'delete', { id: set.id });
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
    const dateKey = workout.date;
    const firstOfDay = !(workouts || []).some((w) => w.date === dateKey && w.completed && w.id !== workout.id);
    const { delta, reasons } = xpForWorkout({ duration_min, isFirstOfDay: firstOfDay });

    const upd = { ...workout, completed: 1, end_time, duration_sec, note: note || workout.note || '', updated_at: nowIso() };
    await db.workouts.put(upd);
    await enqueue(user.id, 'workouts', 'upsert', { ...upd, completed: true });

    if (delta !== 0) {
      const xpRow = {
        id: uuid(),
        user_id: user.id,
        date: dateKey,
        delta,
        reason: reasons.join(', '),
        updated_at: nowIso(),
      };
      await db.xp_log.put(xpRow);
      await enqueue(user.id, 'xp_log', 'upsert', xpRow);
    }
    const p = await db.profile.get(user.id);
    const newProfile = {
      ...p,
      xp: (p.xp || 0) + delta,
      last_workout_date: dateKey,
      last_activity_date: todayStr(),
      updated_at: nowIso(),
    };
    await db.profile.put(newProfile);
    await enqueue(user.id, 'profile', 'upsert', newProfile);

    setDoneOpen(false);
    setNote('');
    nav('/');
  };

  // Calendar strip days (10 back, today, 3 ahead)
  const days = useMemo(() => {
    const arr = [];
    const today = new Date();
    for (let i = 9; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      arr.push(d);
    }
    for (let i = 1; i <= 3; i++) {
      const d = new Date(today);
      d.setDate(today.getDate() + i);
      arr.push(d);
    }
    return arr;
  }, []);

  const statusFor = (ds) => {
    const hasW = (workouts || []).some((w) => w.date === ds && w.completed);
    if (hasW) return 'workout';
    const hasR = (rest_days || []).some((r) => r.date === ds);
    if (hasR) return 'rest';
    const d = new Date(ds + 'T00:00:00');
    if (d < new Date(todayStr() + 'T00:00:00')) return 'missed';
    return null;
  };

  const exerciseBlocks = useMemo(() => {
    if (!workout?.exercise_ids) return [];
    return workout.exercise_ids
      .map((id) => exMap.get(id))
      .filter(Boolean);
  }, [workout?.exercise_ids, exMap]);

  const getInputConfig = (ex) => {
    const m = ex.metrics || ['reps', 'weight'];
    return m.filter((x) => x !== 'bodyweight');
  };

  const unitFor = (field) => ({ reps: '', weight: 'kg', distance: 'km', duration: 'min', steps: '' }[field] || '');
  const labelFor = (field) => ({ reps: 'Reps', weight: 'Kg', distance: 'Km', duration: 'Min', steps: 'Steps' }[field] || field);

  return (
    <div className="px-4 flex flex-col gap-4 pb-40" data-testid="workout-screen">
      {/* Header */}
      <div className="flex items-center justify-between pt-4">
        <button onClick={() => nav('/')} className="h-10 w-10 rounded-full bg-white/5 flex items-center justify-center active:scale-95" data-testid="workout-back">
          <CaretLeft size={20} weight="bold" />
        </button>
        <div className="text-center">
          <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-white/40">Workout</p>
          <p className="font-heading text-xl font-bold uppercase text-white leading-tight">
            {new Date(selectedDate + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
          </p>
        </div>
        <div className="w-10 flex justify-end">
          {workout?.start_time && (
            <div className="flex items-center gap-1 text-green-500">
              <Timer size={14} weight="fill" />
              <span className="font-mono-timer text-xs" data-testid="workout-duration">{formatDur(runningDurationSec)}</span>
            </div>
          )}
        </div>
      </div>

      {/* Calendar strip */}
      <CalendarStrip
        days={days}
        statusFor={statusFor}
        selectedDate={selectedDate}
        onSelect={setSelectedDate}
      />

      {/* Exercises */}
      {exerciseBlocks.length === 0 && (
        <div className="text-center py-20" data-testid="workout-empty">
          <p className="font-heading text-2xl font-bold uppercase text-white/60">No exercises yet</p>
          <p className="text-sm text-white/40 mt-2">Tap the + button to add your first exercise.</p>
        </div>
      )}

      {exerciseBlocks.map((ex) => {
        const exSets = (sets || []).filter((s) => s.exercise_id === ex.id).sort((a, b) => a.set_number - b.set_number);
        const fields = getInputConfig(ex);
        return (
          <div key={ex.id} className="bg-[#121212] rounded-2xl border border-white/10 overflow-hidden" data-testid={`exercise-block-${ex.id}`}>
            <div className="flex items-center justify-between p-3 border-b border-white/5">
              <div>
                <p className="font-heading text-lg font-bold uppercase text-white leading-tight">{ex.name}</p>
                <p className="text-[10px] font-bold tracking-wider uppercase text-white/40">{ex.muscle_group}</p>
              </div>
              <button
                onClick={() => removeExercise(ex.id)}
                className="h-9 w-9 rounded-lg bg-white/5 flex items-center justify-center active:scale-95 text-white/50"
                data-testid={`remove-exercise-${ex.id}`}
              >
                <Trash size={16} />
              </button>
            </div>

            <div className="px-3 pt-2">
              <div className={`grid gap-2 text-[10px] font-bold tracking-wider uppercase text-white/40 pb-1`} style={{ gridTemplateColumns: `24px ${fields.map(() => '1fr').join(' ')} 40px 32px` }}>
                <span>#</span>
                {fields.map((f) => <span key={f} className="text-center">{labelFor(f)}</span>)}
                <span className="text-center">✓</span>
                <span></span>
              </div>

              {exSets.map((s) => (
                <div
                  key={s.id}
                  className={`grid gap-2 items-center py-2 border-b border-white/5 last:border-0`}
                  style={{ gridTemplateColumns: `24px ${fields.map(() => '1fr').join(' ')} 40px 32px` }}
                  data-testid={`set-row-${s.id}`}
                >
                  <button
                    onClick={() => updateSet(s, { type: s.type === 'warmup' ? 'main' : 'warmup' })}
                    className={`h-8 w-8 rounded-md text-xs font-bold ${s.type === 'warmup' ? 'bg-yellow-400/20 text-yellow-300' : 'bg-white/5 text-white/60'}`}
                    data-testid={`set-type-${s.id}`}
                  >
                    {s.type === 'warmup' ? 'W' : s.set_number}
                  </button>
                  {fields.map((f) => (
                    <input
                      key={f}
                      type="number"
                      inputMode="decimal"
                      value={s[f] ?? ''}
                      onChange={(e) => updateSet(s, { [f]: e.target.value === '' ? null : parseFloat(e.target.value) })}
                      placeholder={unitFor(f) ? '0' : '0'}
                      data-testid={`set-${f}-${s.id}`}
                      className={`h-10 bg-transparent border-b-2 text-white text-center font-bold text-lg focus:outline-none ${s.completed ? 'border-green-500/50 text-green-400' : 'border-white/10 focus:border-green-500'}`}
                    />
                  ))}
                  <button
                    onClick={() => toggleComplete(s)}
                    data-testid={`set-complete-${s.id}`}
                    className={`h-8 w-8 rounded-md flex items-center justify-center transition-colors ${s.completed ? 'bg-green-500 text-black' : 'bg-white/5 text-white/40'}`}
                  >
                    <Check size={16} weight="bold" />
                  </button>
                  <button
                    onClick={() => deleteSet(s)}
                    className="h-8 w-8 rounded-md bg-white/5 text-white/40 flex items-center justify-center"
                    data-testid={`set-delete-${s.id}`}
                  >
                    <X size={14} />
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

      {/* FAB Add Exercise */}
      <button
        onClick={() => setPickerOpen(true)}
        data-testid="add-exercise-fab"
        className="fixed bottom-28 right-4 max-w-md-centered h-14 w-14 rounded-full bg-green-500 text-black flex items-center justify-center z-40 active:scale-90 shadow-[0_0_24px_rgba(34,197,94,0.5)]"
        style={{ right: 'max(1rem, calc((100vw - 28rem)/2 + 1rem))' }}
      >
        <Plus size={24} weight="bold" />
      </button>

      {/* Action bar */}
      {workout && (
        <div className="fixed bottom-20 left-0 right-0 z-30 px-4 pb-3">
          <div className="max-w-md mx-auto flex gap-2">
            <button
              onClick={() => setDiscardOpen(true)}
              data-testid="workout-discard"
              className="h-12 px-5 rounded-xl bg-white/5 border border-white/10 text-white/80 font-bold uppercase tracking-wider text-sm active:scale-95"
            >
              Discard
            </button>
            <button
              onClick={() => setDoneOpen(true)}
              data-testid="workout-done"
              className="h-12 flex-1 rounded-xl bg-green-500 text-black font-extrabold uppercase tracking-wider active:scale-95"
            >
              Workout Done
            </button>
          </div>
        </div>
      )}

      {/* Rest timer */}
      {restCfg && (
        <RestTimer
          key={restCfg.key}
          seconds={restCfg.seconds}
          onComplete={() => setRestCfg(null)}
          onSkip={() => setRestCfg(null)}
        />
      )}

      {/* Exercise picker */}
      <ExercisePicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        user_id={user?.id}
        excludedIds={new Set(workout?.exercise_ids || [])}
        onConfirm={addExercises}
      />

      {/* Done modal */}
      <Dialog open={doneOpen} onOpenChange={setDoneOpen}>
        <DialogContent className="bg-[#0A0A0A] border-white/10 text-white max-w-md" data-testid="workout-done-modal">
          <DialogTitle className="font-heading text-2xl font-bold uppercase">Workout Done</DialogTitle>
          <p className="text-sm text-white/60">Duration: {formatDur(runningDurationSec)}</p>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Any notes? (optional)"
            data-testid="workout-note"
            className="w-full h-24 bg-white/5 border border-white/10 rounded-xl p-3 text-white placeholder:text-white/40 focus:border-green-500 outline-none resize-none"
          />
          <div className="flex gap-2">
            <button onClick={() => setDoneOpen(false)} className="h-12 px-4 rounded-xl bg-white/5 border border-white/10 text-white font-bold" data-testid="done-cancel">Cancel</button>
            <button onClick={finishWorkout} className="h-12 flex-1 rounded-xl bg-green-500 text-black font-extrabold uppercase tracking-wider" data-testid="done-confirm">Save & Earn XP</button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Discard confirm */}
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
