import { useEffect, useMemo, useState } from 'react';
import { MagnifyingGlass, X, Check } from '@phosphor-icons/react';
import { Dialog, DialogContent, DialogTitle } from './ui/dialog';
import { db } from '../lib/db';

// excludedIds: Set of exercise IDs already in workout
export default function ExercisePicker({ open, onClose, user_id, excludedIds = new Set(), onConfirm }) {
  const [exercises, setExercises] = useState([]);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(new Set());
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    if (!open) return;
    setSelected(new Set());
    setQuery('');
    setFilter('all');
    db.exercises.where('user_id').equals(user_id).toArray().then((ex) => {
      ex.sort((a, b) => a.name.localeCompare(b.name));
      setExercises(ex);
    });
  }, [open, user_id]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return exercises.filter((e) => {
      if (filter !== 'all' && e.muscle_group !== filter) return false;
      if (q && !e.name.toLowerCase().includes(q) && !e.muscle_group.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [exercises, query, filter]);

  const groups = useMemo(() => {
    const set = new Set(exercises.map((e) => e.muscle_group));
    return ['all', ...Array.from(set)];
  }, [exercises]);

  const toggle = (id) => {
    if (excludedIds.has(id)) return;
    const s = new Set(selected);
    if (s.has(id)) s.delete(id); else s.add(id);
    setSelected(s);
  };

  const confirm = () => {
    const arr = exercises.filter((e) => selected.has(e.id));
    onConfirm(arr);
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent
        className="bg-[#0A0A0A] border-white/10 text-white p-0 max-w-md max-h-[90vh] flex flex-col gap-0"
        data-testid="exercise-picker"
      >
        <DialogTitle className="sr-only">Pick exercises</DialogTitle>
        <div className="p-4 border-b border-white/10 flex items-center gap-3">
          <div className="flex-1 relative">
            <MagnifyingGlass size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search exercises..."
              data-testid="exercise-search"
              className="h-12 w-full bg-[#1A1A1A] border border-white/10 rounded-xl pl-10 pr-4 text-white placeholder:text-white/40 focus:border-green-500 outline-none"
            />
          </div>
          <button onClick={onClose} className="h-12 w-12 rounded-xl bg-white/5 flex items-center justify-center active:scale-95" data-testid="exercise-picker-close">
            <X size={20} />
          </button>
        </div>
        <div className="flex gap-2 overflow-x-auto hide-scrollbar px-4 py-3 border-b border-white/10">
          {groups.map((g) => (
            <button
              key={g}
              onClick={() => setFilter(g)}
              className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider ${filter === g ? 'bg-green-500 text-black' : 'bg-white/5 text-white/60'}`}
              data-testid={`filter-${g}`}
            >{g}</button>
          ))}
        </div>
        <div className="overflow-y-auto flex-1 pb-4">
          {filtered.length === 0 ? (
            <div className="p-8 text-center text-white/40 text-sm">No exercises found.</div>
          ) : filtered.map((e) => {
            const excluded = excludedIds.has(e.id);
            const isSel = selected.has(e.id);
            return (
              <button
                key={e.id}
                onClick={() => toggle(e.id)}
                disabled={excluded}
                data-testid={`picker-exercise-${e.id}`}
                className={`w-full flex items-center justify-between px-4 py-3 border-b border-white/5 text-left ${excluded ? 'opacity-30' : 'active:bg-white/5'}`}
              >
                <div>
                  <p className="text-white font-semibold">{e.name}</p>
                  <p className="text-xs text-white/40 uppercase tracking-wider mt-0.5">{e.muscle_group}</p>
                </div>
                <div className={`h-6 w-6 rounded-md border-2 flex items-center justify-center ${isSel ? 'bg-green-500 border-green-500' : 'border-white/20'}`}>
                  {isSel && <Check size={14} weight="bold" className="text-black" />}
                </div>
              </button>
            );
          })}
        </div>
        <div className="p-4 border-t border-white/10">
          <button
            onClick={confirm}
            disabled={selected.size === 0}
            data-testid="exercise-picker-confirm"
            className="h-14 w-full rounded-xl bg-green-500 text-black font-extrabold text-base uppercase tracking-wider disabled:opacity-30 active:scale-95 transition-transform"
          >
            Add {selected.size > 0 ? `${selected.size} exercise${selected.size > 1 ? 's' : ''}` : 'exercises'}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
