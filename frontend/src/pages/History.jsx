import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, dateStr } from '../lib/db';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { CaretLeft, CaretRight } from '@phosphor-icons/react';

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

  const workouts = useLiveQuery(() => (user ? db.workouts.where('user_id').equals(user.id).toArray() : []), [user?.id], []);
  const rest_days = useLiveQuery(() => (user ? db.rest_days.where('user_id').equals(user.id).toArray() : []), [user?.id], []);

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
    setViewYear(m.getFullYear());
    setViewMonth(m.getMonth());
  };
  const nextMonth = () => {
    const m = new Date(viewYear, viewMonth + 1, 1);
    setViewYear(m.getFullYear());
    setViewMonth(m.getMonth());
  };

  const YEARS = useMemo(() => {
    const current = now.getFullYear();
    const arr = [];
    for (let y = current - 5; y <= current + 1; y++) arr.push(y);
    return arr;
  }, []);
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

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
          const hasWorkout = status === 'workout';
          const dotColor = hasWorkout ? 'bg-green-500' : status === 'rest' ? 'bg-blue-400' : status === 'missed' ? 'bg-red-500/60' : 'bg-transparent';
          return (
            <button
              key={i}
              onClick={() => hasWorkout && nav(`/history/${ds}`)}
              disabled={!hasWorkout}
              data-testid={`hist-day-${ds}`}
              className={`aspect-square rounded-lg flex flex-col items-center justify-center transition-all ${
                hasWorkout ? 'bg-[#121212] border border-green-500/30 active:scale-95' : 'bg-[#121212] border border-white/5 opacity-70'
              }`}
            >
              <span className="text-sm font-bold text-white">{d.getDate()}</span>
              <div className={`h-1 w-1 rounded-full mt-0.5 ${dotColor}`} />
            </button>
          );
        })}
      </div>

      <p className="text-[10px] font-bold tracking-wider uppercase text-white/40 text-center mt-2">
        Tap a day with a <span className="text-green-500">green dot</span> to view details
      </p>
    </div>
  );
}
