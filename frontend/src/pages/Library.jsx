import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, uuid, nowIso, enqueue } from '../lib/db';
import { useAuth } from '../context/AuthContext';
import { MUSCLE_GROUPS } from '../lib/seed';
import { useNavigate } from 'react-router-dom';
import { Plus, PencilSimple, Trash, Barbell, CaretDown } from '@phosphor-icons/react';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../components/ui/tabs';
import { Dialog, DialogContent, DialogTitle } from '../components/ui/dialog';

export default function Library() {
  const { user } = useAuth();
  const nav = useNavigate();
  const exercises = useLiveQuery(
    () => (user ? db.exercises.where('user_id').equals(user.id).toArray() : []),
    [user?.id], []
  );
  const routines = useLiveQuery(
    () => (user ? db.routines.where('user_id').equals(user.id).toArray() : []),
    [user?.id], []
  );

  const sorted = useMemo(() => [...(exercises || [])].sort((a, b) => a.muscle_group.localeCompare(b.muscle_group) || a.name.localeCompare(b.name)), [exercises]);

  const groupedExercises = useMemo(() => {
    const map = new Map();
    for (const e of sorted) {
      if (!map.has(e.muscle_group)) map.set(e.muscle_group, []);
      map.get(e.muscle_group).push(e);
    }
    return Array.from(map.entries());
  }, [sorted]);

  // Exercise edit state
  const [exDialogOpen, setExDialogOpen] = useState(false);
  const [exEdit, setExEdit] = useState(null);
  const [openGroups, setOpenGroups] = useState({});

  // Routine edit state
  const [routineDialogOpen, setRoutineDialogOpen] = useState(false);
  const [routineEdit, setRoutineEdit] = useState(null);

  const openNewEx = () => {
    setExEdit({ name: '', muscle_group: 'chest', metrics: ['reps', 'weight'], rest_seconds: 90 });
    setExDialogOpen(true);
  };
  const openEditEx = (e) => {
    setExEdit({ ...e });
    setExDialogOpen(true);
  };
  const saveEx = async () => {
    if (!exEdit?.name?.trim()) return;
    const id = exEdit.id || uuid();
    const row = {
      id,
      user_id: user.id,
      name: exEdit.name.trim(),
      muscle_group: exEdit.muscle_group,
      metrics: exEdit.metrics,
      rest_seconds: Number(exEdit.rest_seconds) || 90,
      is_custom: 1,
      updated_at: nowIso(),
    };
    await db.exercises.put(row);
    await enqueue(user.id, 'exercises', 'upsert', row);
    setExDialogOpen(false);
  };
  const deleteEx = async (e) => {
    if (!confirm(`Delete "${e.name}"?`)) return;
    await db.exercises.delete(e.id);
    await enqueue(user.id, 'exercises', 'delete', { id: e.id });
  };

  const openNewRoutine = () => {
    setRoutineEdit({ name: '', exercise_ids: [] });
    setRoutineDialogOpen(true);
  };
  const openEditRoutine = (r) => {
    setRoutineEdit({ ...r, exercise_ids: r.exercise_ids || [] });
    setRoutineDialogOpen(true);
  };
  const saveRoutine = async () => {
    if (!routineEdit?.name?.trim()) return;
    const id = routineEdit.id || uuid();
    const row = {
      id,
      user_id: user.id,
      name: routineEdit.name.trim(),
      exercise_ids: routineEdit.exercise_ids,
      updated_at: nowIso(),
    };
    await db.routines.put(row);
    await enqueue(user.id, 'routines', 'upsert', row);
    setRoutineDialogOpen(false);
  };
  const deleteRoutine = async (r) => {
    if (!confirm(`Delete routine "${r.name}"?`)) return;
    await db.routines.delete(r.id);
    await enqueue(user.id, 'routines', 'delete', { id: r.id });
  };

  const toggleExInRoutine = (id) => {
    setRoutineEdit((r) => {
      const has = r.exercise_ids.includes(id);
      return { ...r, exercise_ids: has ? r.exercise_ids.filter((x) => x !== id) : [...r.exercise_ids, id] };
    });
  };

  const startRoutine = async (r) => {
    // Create a new workout today with these exercises
    const today = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const dateKey = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
    const existing = await db.workouts.where('user_id').equals(user.id).toArray();
    let active = existing.find((w) => !w.completed);
    if (!active) {
      active = {
        id: uuid(),
        user_id: user.id,
        date: dateKey,
        start_time: nowIso(),
        end_time: null,
        note: '',
        exercise_ids: r.exercise_ids || [],
        completed: 0,
        duration_sec: 0,
        updated_at: nowIso(),
      };
      await db.workouts.put(active);
      await enqueue(user.id, 'workouts', 'upsert', { ...active, completed: false });
    } else {
      const exIds = Array.from(new Set([...(active.exercise_ids || []), ...(r.exercise_ids || [])]));
      const upd = { ...active, exercise_ids: exIds, updated_at: nowIso() };
      await db.workouts.put(upd);
      await enqueue(user.id, 'workouts', 'upsert', { ...upd, completed: !!upd.completed });
    }
    nav(`/workout?date=${active.date}`);
  };

  return (
    <div className="px-4 flex flex-col gap-4 pt-4" data-testid="library-screen">
      <div>
        <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-white/40">Library</p>
        <h1 className="font-heading text-3xl font-black uppercase tracking-tight">Exercises & Routines</h1>
      </div>

      <Tabs defaultValue="exercises" className="w-full">
        <TabsList className="w-full bg-[#121212] border border-white/10 grid grid-cols-2 h-12 rounded-xl">
          <TabsTrigger value="exercises" data-testid="tab-exercises" className="data-[state=active]:bg-green-500 data-[state=active]:text-black text-white/70 rounded-lg font-bold uppercase tracking-wider">Exercises</TabsTrigger>
          <TabsTrigger value="routines" data-testid="tab-routines" className="data-[state=active]:bg-green-500 data-[state=active]:text-black text-white/70 rounded-lg font-bold uppercase tracking-wider">Routines</TabsTrigger>
        </TabsList>

        <TabsContent value="exercises" className="mt-3">
          <button onClick={openNewEx} data-testid="add-exercise-btn" className="w-full h-12 mb-3 rounded-xl bg-white/5 border border-dashed border-white/15 text-white/80 font-bold uppercase tracking-wider flex items-center justify-center gap-2 active:scale-95">
            <Plus size={16} weight="bold" /> Add Exercise
          </button>
          <div className="space-y-2">
            {groupedExercises.map(([group, items]) => {
              const isOpen = openGroups[group] !== false; // default open
              return (
                <div key={group} data-testid={`exercise-group-${group}`} className="bg-[#121212] rounded-xl border border-white/10 overflow-hidden">
                  <button
                    onClick={() => setOpenGroups((s) => ({ ...s, [group]: !isOpen }))}
                    data-testid={`group-toggle-${group}`}
                    className="w-full flex items-center gap-2 px-3 py-3 active:bg-white/5"
                  >
                    <div className="h-1 w-4 rounded-full bg-green-500" />
                    <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-green-500 flex-1 text-left">{group}</p>
                    <span className="text-[10px] font-bold uppercase text-white/30">{items.length}</span>
                    <CaretDown size={14} weight="bold" className={`text-white/40 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                  </button>
                  {isOpen && (
                    <div className="border-t border-white/5">
                      {items.map((e) => (
                        <div key={e.id} data-testid={`lib-exercise-${e.id}`} className="flex items-center justify-between px-3 py-2.5 border-b border-white/5 last:border-0">
                          <div className="flex-1 min-w-0">
                            <p className="text-white font-semibold truncate">{e.name}</p>
                          </div>
                          <div className="flex gap-1">
                            <button onClick={() => openEditEx(e)} className="h-9 w-9 rounded-lg bg-white/5 flex items-center justify-center" data-testid={`edit-ex-${e.id}`}>
                              <PencilSimple size={14} />
                            </button>
                            <button onClick={() => deleteEx(e)} className="h-9 w-9 rounded-lg bg-white/5 flex items-center justify-center text-red-400" data-testid={`delete-ex-${e.id}`}>
                              <Trash size={14} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </TabsContent>

        <TabsContent value="routines" className="mt-3">
          <button onClick={openNewRoutine} data-testid="add-routine-btn" className="w-full h-12 mb-3 rounded-xl bg-white/5 border border-dashed border-white/15 text-white/80 font-bold uppercase tracking-wider flex items-center justify-center gap-2 active:scale-95">
            <Plus size={16} weight="bold" /> New Routine
          </button>
          {(routines || []).length === 0 ? (
            <div className="text-center py-10 text-white/40 text-sm" data-testid="routines-empty">
              <Barbell size={32} className="mx-auto mb-2 opacity-50" />
              No routines yet. Create one to save your favorite workouts.
            </div>
          ) : (
            <div className="space-y-3">
              {(routines || []).map((r) => (
                <div key={r.id} className="bg-[#121212] border border-white/10 rounded-xl p-4" data-testid={`routine-${r.id}`}>
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="font-heading text-xl font-bold uppercase">{r.name}</p>
                      <p className="text-xs text-white/50 mt-0.5">{(r.exercise_ids || []).length} exercises</p>
                    </div>
                    <div className="flex gap-1">
                      <button onClick={() => openEditRoutine(r)} className="h-9 w-9 rounded-lg bg-white/5 flex items-center justify-center" data-testid={`edit-routine-${r.id}`}>
                        <PencilSimple size={14} />
                      </button>
                      <button onClick={() => deleteRoutine(r)} className="h-9 w-9 rounded-lg bg-white/5 flex items-center justify-center text-red-400" data-testid={`delete-routine-${r.id}`}>
                        <Trash size={14} />
                      </button>
                    </div>
                  </div>
                  <button
                    onClick={() => startRoutine(r)}
                    className="w-full h-11 mt-3 rounded-xl bg-green-500 text-black font-extrabold uppercase tracking-wider active:scale-95"
                    data-testid={`start-routine-${r.id}`}
                  >
                    Start Workout
                  </button>
                </div>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Exercise dialog */}
      <Dialog open={exDialogOpen} onOpenChange={setExDialogOpen}>
        <DialogContent className="bg-[#0A0A0A] border-white/10 text-white max-w-md" data-testid="exercise-dialog">
          <DialogTitle className="font-heading text-2xl font-bold uppercase">{exEdit?.id ? 'Edit' : 'New'} Exercise</DialogTitle>
          {exEdit && (
            <div className="space-y-3">
              <div>
                <label className="text-[10px] font-bold tracking-wider uppercase text-white/50">Name</label>
                <input
                  value={exEdit.name}
                  onChange={(e) => setExEdit({ ...exEdit, name: e.target.value })}
                  data-testid="ex-name-input"
                  className="h-12 w-full mt-1 bg-white/5 border border-white/10 rounded-lg px-3 text-white focus:border-green-500 outline-none"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold tracking-wider uppercase text-white/50">Muscle Group</label>
                <div className="flex flex-wrap gap-1.5 mt-1">
                  {MUSCLE_GROUPS.map((g) => (
                    <button key={g} onClick={() => setExEdit({ ...exEdit, muscle_group: g })} className={`px-3 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider ${exEdit.muscle_group === g ? 'bg-green-500 text-black' : 'bg-white/5 text-white/60'}`}>
                      {g}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="text-[10px] font-bold tracking-wider uppercase text-white/50">Metrics</label>
                <div className="flex flex-wrap gap-1.5 mt-1">
                  {['reps', 'weight', 'distance', 'duration', 'steps', 'bodyweight'].map((m) => {
                    const has = (exEdit.metrics || []).includes(m);
                    return (
                      <button
                        key={m}
                        onClick={() => setExEdit({ ...exEdit, metrics: has ? exEdit.metrics.filter((x) => x !== m) : [...(exEdit.metrics || []), m] })}
                        className={`px-3 py-1.5 rounded-full text-xs font-bold uppercase ${has ? 'bg-green-500 text-black' : 'bg-white/5 text-white/60'}`}
                      >{m}</button>
                    );
                  })}
                </div>
              </div>
              <div>
                <label className="text-[10px] font-bold tracking-wider uppercase text-white/50">Rest (seconds)</label>
                <input
                  type="number"
                  value={exEdit.rest_seconds || 90}
                  onChange={(e) => setExEdit({ ...exEdit, rest_seconds: e.target.value })}
                  className="h-12 w-full mt-1 bg-white/5 border border-white/10 rounded-lg px-3 text-white focus:border-green-500 outline-none"
                />
              </div>
              <div className="flex gap-2 pt-2">
                <button onClick={() => setExDialogOpen(false)} className="h-12 px-4 rounded-xl bg-white/5 border border-white/10 text-white font-bold">Cancel</button>
                <button onClick={saveEx} className="h-12 flex-1 rounded-xl bg-green-500 text-black font-extrabold uppercase tracking-wider" data-testid="ex-save">Save</button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Routine dialog */}
      <Dialog open={routineDialogOpen} onOpenChange={setRoutineDialogOpen}>
        <DialogContent className="bg-[#0A0A0A] border-white/10 text-white max-w-md max-h-[85vh] flex flex-col gap-3" data-testid="routine-dialog">
          <DialogTitle className="font-heading text-2xl font-bold uppercase">{routineEdit?.id ? 'Edit' : 'New'} Routine</DialogTitle>
          {routineEdit && (
            <>
              <input
                value={routineEdit.name}
                onChange={(e) => setRoutineEdit({ ...routineEdit, name: e.target.value })}
                placeholder="Routine name"
                data-testid="routine-name-input"
                className="h-14 w-full bg-white/5 border border-white/10 rounded-xl px-4 text-white focus:border-green-500 outline-none text-base"
              />
              <div className="flex-1 overflow-y-auto space-y-1 -mx-2 px-2">
                {sorted.map((e) => {
                  const has = routineEdit.exercise_ids.includes(e.id);
                  return (
                    <button key={e.id} onClick={() => toggleExInRoutine(e.id)} className={`w-full flex items-center justify-between py-2.5 px-2 rounded-lg ${has ? 'bg-green-500/10' : ''}`}>
                      <div className="text-left">
                        <p className="text-white font-semibold text-sm">{e.name}</p>
                        <p className="text-[10px] uppercase tracking-wider text-white/40">{e.muscle_group}</p>
                      </div>
                      <div className={`h-5 w-5 rounded-md border-2 flex items-center justify-center ${has ? 'bg-green-500 border-green-500' : 'border-white/20'}`}>
                        {has && <span className="text-black text-xs">✓</span>}
                      </div>
                    </button>
                  );
                })}
              </div>
              <div className="flex gap-2 pt-2">
                <button onClick={() => setRoutineDialogOpen(false)} className="h-12 px-4 rounded-xl bg-white/5 border border-white/10 text-white font-bold">Cancel</button>
                <button onClick={saveRoutine} className="h-12 flex-1 rounded-xl bg-green-500 text-black font-extrabold uppercase tracking-wider" data-testid="routine-save">Save</button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
