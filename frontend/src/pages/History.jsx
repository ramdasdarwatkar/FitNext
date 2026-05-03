import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, dateStr } from '../lib/db';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { CaretLeft, CaretRight, Export, ArrowRight } from '@phosphor-icons/react';

function getMonthMatrix(year, month) {
  const first = new Date(year, month, 1);
  const last = new Date(year, month + 1, 0);
  const startWeekday = first.getDay();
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
  const [selected, setSelected] = useState(null);

  const workouts = useLiveQuery(() => (user ? db.workouts.where('user_id').equals(user.id).toArray() : []), [user?.id], []);
  const rest_days = useLiveQuery(() => (user ? db.rest_days.where('user_id').equals(user.id).toArray() : []), [user?.id], []);
  const allSets = useLiveQuery(() => (user ? db.sets.where('user_id').equals(user.id).toArray() : []), [user?.id], []);
  const exercises = useLiveQuery(() => (user ? db.exercises.where('user_id').equals(user.id).toArray() : []), [user?.id], []);
  const exMap = useMemo(() => new Map((exercises || []).map((e) => [e.id, e])), [exercises]);

  const weeks = useMemo(() => getMonthMatrix(viewYear, viewMonth), [viewYear, viewMonth]);

  const statusFor = (ds) => {
    if ((workouts || []).some((w) => w.date === ds && w.completed)) return 'workout';
    if ((rest_days || []).some((r) => r.date === ds)) return 'rest';
    const d = new Date(ds + 'T00:00:00');
    const today = new Date(dateStr(new Date()) + 'T00:00:00');
    if (d < today) return 'missed';
    return null;
  };

  const prevMonth = () => {
    const m = new Date(viewYear, viewMonth - 1, 1);
    setViewYear(m.getFullYear()); setViewMonth(m.getMonth());
  };
  const nextMonth = () => {
    const m = new Date(viewYear, viewMonth + 1, 1);
    setViewYear(m.getFullYear()); setViewMonth(m.getMonth());
  };

  const YEARS = useMemo(() => {
    const current = now.getFullYear();
    const arr = [];
    for (let y = current - 5; y <= current + 1; y++) arr.push(y);
    return arr;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  // Summary of selected day
  const selectedWorkout = useMemo(() => {
    if (!selected) return null;
    return (workouts || []).find((w) => w.date === selected && w.completed) || null;
  }, [workouts, selected]);

  const summary = useMemo(() => {
    if (!selectedWorkout) return null;
    const ss = (allSets || []).filter((s) => s.workout_id === selectedWorkout.id);
    const completed = ss.filter((s) => s.completed);
    const byEx = new Map();
    for (const s of ss) {
      if (!byEx.has(s.exercise_id)) byEx.set(s.exercise_id, []);
      byEx.get(s.exercise_id).push(s);
    }
    const items = [];
    for (const [exId, arr] of byEx.entries()) {
      const ex = exMap.get(exId);
      if (!ex) continue;
      items.push({ id: exId, name: ex.name, muscle: ex.muscle_group, sets: arr.length });
    }
    const volume = completed.reduce((a, s) => a + (s.reps || 0) * (s.weight || 0), 0);
    const durMin = Math.round((selectedWorkout.duration_sec || 0) / 60);
    return { sets: completed.length, exercises: items.length, volume, durMin, items };
  }, [selectedWorkout, allSets, exMap]);

  const exportImg = () => {
    if (!selectedWorkout || !summary) return;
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
    ctx.fillText(selectedWorkout.date, 40, 160);
    ctx.font = '24px sans-serif';
    ctx.fillText(`Duration: ${summary.durMin} min`, 40, 210);
    ctx.fillText(`Volume: ${Math.round(summary.volume).toLocaleString()} kg`, 40, 250);
    ctx.fillText(`Sets: ${summary.sets}`, 40, 290);
    let y = 360;
    ctx.fillStyle = '#22c55e';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText('EXERCISES', 40, y);
    y += 40;
    ctx.fillStyle = '#fff';
    ctx.font = '22px sans-serif';
    for (const it of summary.items) { ctx.fillText(`• ${it.name} — ${it.sets} × sets`, 40, y); y += 34; if (y > 1020) break; }
    const a = document.createElement('a');
    a.download = `workout-${selectedWorkout.date}.png`;
    a.href = canvas.toDataURL('image/png');
    a.click();
  };

  return (
    <div className="px-4 flex flex-col gap-4 pt-4" data-testid="history-screen">
      <div>
        <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-white/40">History</p>
        <h1 className="font-heading text-3xl font-black uppercase tracking-tight">Your Log</h1>
      </div>

      <div className="flex items-center gap-2">
        <select
          value={viewYear}
          onChange={(e) => setViewYear(parseInt(e.target.value, 10))}
          data-testid="history-year-select"
          className="h-11 bg-[#121212] border border-white/10 rounded-xl px-3 text-white font-bold focus:border-green-500 outline-none"
        >
          {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
        <select
          value={viewMonth}
          onChange={(e) => setViewMonth(parseInt(e.target.value, 10))}
          data-testid="history-month-select"
          className="h-11 flex-1 bg-[#121212] border border-white/10 rounded-xl px-3 text-white font-bold focus:border-green-500 outline-none"
        >
          {MONTHS.map((m, i) => <option key={m} value={i}>{m}</option>)}
        </select>
        <button onClick={prevMonth} className="h-11 w-11 rounded-xl bg-[#121212] border border-white/10 flex items-center justify-center" data-testid="history-prev-month"><CaretLeft size={18} /></button>
        <button onClick={nextMonth} className="h-11 w-11 rounded-xl bg-[#121212] border border-white/10 flex items-center justify-center" data-testid="history-next-month"><CaretRight size={18} /></button>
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
          const dotColor = status === 'workout' ? 'bg-green-500' : status === 'rest' ? 'bg-blue-400' : status === 'missed' ? 'bg-red-500/60' : 'bg-transparent';
          return (
            <button
              key={i}
              onClick={() => setSelected(ds)}
              data-testid={`hist-day-${ds}`}
              className={`aspect-square rounded-lg flex flex-col items-center justify-center active:scale-95 transition-all ${
                isSel ? 'bg-green-500 text-black' : status === 'workout' ? 'bg-[#121212] border border-green-500/30' : 'bg-[#121212] border border-white/5'
              }`}
            >
              <span className={`text-sm font-bold ${isSel ? 'text-black' : 'text-white'}`}>{d.getDate()}</span>
              <div className={`h-1 w-1 rounded-full mt-0.5 ${isSel ? 'bg-black' : dotColor}`} />
            </button>
          );
        })}
      </div>

      {/* Basic summary card for selected day */}
      {selected && (
        selectedWorkout && summary ? (
          <div className="bg-[#121212] rounded-2xl border border-white/10 overflow-hidden" data-testid="history-summary-card">
            <div className="p-4">
              <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-white/40">
                {new Date(selected + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
              </p>
              <div className="grid grid-cols-4 gap-2 mt-3">
                <div><p className="font-number text-2xl text-white leading-none">{summary.exercises}</p><p className="text-[10px] uppercase text-white/40 mt-1">Exer</p></div>
                <div><p className="font-number text-2xl text-white leading-none">{summary.sets}</p><p className="text-[10px] uppercase text-white/40 mt-1">Sets</p></div>
                <div><p className="font-number text-2xl text-white leading-none">{summary.durMin}</p><p className="text-[10px] uppercase text-white/40 mt-1">Min</p></div>
                <div><p className="font-number text-2xl text-green-500 leading-none">{Math.round(summary.volume).toLocaleString()}</p><p className="text-[10px] uppercase text-white/40 mt-1">Kg</p></div>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {summary.names.slice(0, 4).map((n, i) => (
                  <span key={i} className="text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded-full bg-white/5 text-white/70">{n}</span>
                ))}
                {summary.names.length > 4 && (
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded-full bg-white/5 text-white/40">+{summary.names.length - 4}</span>
                )}
              </div>
            </div>
            <div className="flex border-t border-white/5">
              <button
                onClick={exportImg}
                data-testid="history-export"
                className="h-12 flex-1 flex items-center justify-center gap-1.5 text-white/80 font-bold uppercase tracking-wider text-xs active:scale-95 border-r border-white/5"
              >
                <Export size={14} /> Export
              </button>
              <button
                onClick={() => nav(`/history/${selected}`)}
                data-testid="history-view-details"
                className="h-12 flex-1 flex items-center justify-center gap-1.5 text-green-500 font-bold uppercase tracking-wider text-xs active:scale-95"
              >
                View Details <ArrowRight size={14} weight="bold" />
              </button>
            </div>
          </div>
        ) : (
          <div className="bg-[#121212] rounded-2xl border border-white/10 p-4 text-center" data-testid="history-summary-empty">
            <p className="text-sm text-white/50">
              {new Date(selected + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
            </p>
            <p className="text-xs text-white/30 mt-1">No completed workout on this day.</p>
          </div>
        )
      )}
    </div>
  );
}
