import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, dateStr } from '../lib/db';
import { useAuth } from '../context/AuthContext';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, BarChart, Bar } from 'recharts';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';

const RANGES = [
  { key: '7', label: 'Week', days: 7 },
  { key: '30', label: 'Month', days: 30 },
  { key: '90', label: '3M', days: 90 },
  { key: '180', label: '6M', days: 180 },
  { key: '365', label: 'Year', days: 365 },
];

export default function Analytics() {
  const { user } = useAuth();
  const [range, setRange] = useState('30');
  const [selectedExId, setSelectedExId] = useState(null);
  const [selectedMetric, setSelectedMetric] = useState('weight');

  const workouts = useLiveQuery(() => (user ? db.workouts.where('user_id').equals(user.id).toArray() : []), [user?.id], []);
  const allSets = useLiveQuery(() => (user ? db.sets.where('user_id').equals(user.id).toArray() : []), [user?.id], []);
  const exercises = useLiveQuery(() => (user ? db.exercises.where('user_id').equals(user.id).toArray() : []), [user?.id], []);
  const metrics = useLiveQuery(() => (user ? db.body_metrics.where('user_id').equals(user.id).toArray() : []), [user?.id], []);

  const days = RANGES.find((r) => r.key === range).days;
  const cutoff = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - days);
    return dateStr(d);
  }, [days]);

  const filteredWorkouts = useMemo(() => (workouts || []).filter((w) => w.completed && w.date >= cutoff), [workouts, cutoff]);
  const filteredWorkoutIds = useMemo(() => new Set(filteredWorkouts.map((w) => w.id)), [filteredWorkouts]);
  const filteredSets = useMemo(() => (allSets || []).filter((s) => filteredWorkoutIds.has(s.workout_id) && s.completed), [allSets, filteredWorkoutIds]);

  const stats = useMemo(() => {
    const sets = filteredSets.length;
    const reps = filteredSets.reduce((a, s) => a + (s.reps || 0), 0);
    const volume = filteredSets.reduce((a, s) => a + (s.reps || 0) * (s.weight || 0), 0);
    const duration = filteredWorkouts.reduce((a, w) => a + (w.duration_sec || 0), 0);
    const calories = Math.round(duration / 60 * 7); // rough estimate
    return { workouts: filteredWorkouts.length, sets, reps, volume, duration, calories };
  }, [filteredSets, filteredWorkouts]);

  // Volume by day
  const volumeData = useMemo(() => {
    const byDay = {};
    for (const s of filteredSets) {
      const w = filteredWorkouts.find((x) => x.id === s.workout_id);
      if (!w) continue;
      byDay[w.date] = (byDay[w.date] || 0) + (s.reps || 0) * (s.weight || 0);
    }
    const arr = Object.entries(byDay).map(([date, volume]) => ({ date, volume: Math.round(volume) }));
    arr.sort((a, b) => a.date.localeCompare(b.date));
    return arr;
  }, [filteredSets, filteredWorkouts]);

  // Exercise progression
  const exProgression = useMemo(() => {
    if (!selectedExId) return [];
    const byDay = {};
    for (const s of filteredSets) {
      if (s.exercise_id !== selectedExId) continue;
      const w = filteredWorkouts.find((x) => x.id === s.workout_id);
      if (!w) continue;
      const v = (s.reps || 0) * (s.weight || 0);
      if (!byDay[w.date] || v > byDay[w.date].value) byDay[w.date] = { value: v, weight: s.weight || 0, reps: s.reps || 0 };
    }
    return Object.entries(byDay).map(([date, v]) => ({ date, max: v.weight })).sort((a, b) => a.date.localeCompare(b.date));
  }, [filteredSets, filteredWorkouts, selectedExId]);

  // Body metrics
  const metricsData = useMemo(() => {
    const arr = (metrics || [])
      .filter((m) => m.date >= cutoff && m[selectedMetric] != null)
      .map((m) => ({ date: m.date, value: m[selectedMetric] }));
    arr.sort((a, b) => a.date.localeCompare(b.date));
    return arr;
  }, [metrics, cutoff, selectedMetric]);

  return (
    <div className="px-4 flex flex-col gap-4 pt-4" data-testid="analytics-screen">
      <div>
        <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-white/40">Analytics</p>
        <h1 className="font-heading text-3xl font-black uppercase tracking-tight">Your Progress</h1>
      </div>

      <div className="flex gap-2 overflow-x-auto hide-scrollbar -mx-4 px-4" data-testid="analytics-filter">
        {RANGES.map((r) => (
          <button
            key={r.key}
            onClick={() => setRange(r.key)}
            data-testid={`range-${r.key}`}
            className={`shrink-0 px-4 py-2 rounded-full text-xs font-bold uppercase tracking-wider ${range === r.key ? 'bg-green-500 text-black' : 'bg-white/5 text-white/60'}`}
          >{r.label}</button>
        ))}
      </div>

      {/* Stats */}
      <div className="bg-[#121212] rounded-2xl border border-white/10 p-4" data-testid="stats-card">
        <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-white/40 mb-3">Stats</p>
        <div className="grid grid-cols-3 gap-3">
          <div><p className="font-number text-3xl text-white leading-none">{stats.workouts}</p><p className="text-[10px] uppercase tracking-wider text-white/40 mt-1">Workouts</p></div>
          <div><p className="font-number text-3xl text-white leading-none">{stats.sets}</p><p className="text-[10px] uppercase tracking-wider text-white/40 mt-1">Sets</p></div>
          <div><p className="font-number text-3xl text-white leading-none">{stats.reps}</p><p className="text-[10px] uppercase tracking-wider text-white/40 mt-1">Reps</p></div>
          <div><p className="font-number text-3xl text-green-500 leading-none">{Math.round(stats.volume).toLocaleString()}</p><p className="text-[10px] uppercase tracking-wider text-white/40 mt-1">Kg Volume</p></div>
          <div><p className="font-number text-3xl text-white leading-none">{Math.round(stats.duration / 60)}</p><p className="text-[10px] uppercase tracking-wider text-white/40 mt-1">Minutes</p></div>
          <div><p className="font-number text-3xl text-white leading-none">{stats.calories}</p><p className="text-[10px] uppercase tracking-wider text-white/40 mt-1">Kcal approx</p></div>
        </div>
      </div>

      {/* Volume graph */}
      <div className="bg-[#121212] rounded-2xl border border-white/10 p-4" data-testid="volume-chart">
        <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-white/40 mb-3">Volume Over Time</p>
        {volumeData.length === 0 ? (
          <p className="text-sm text-white/40 text-center py-8">Log workouts to see progress</p>
        ) : (
          <div style={{ width: '100%', height: 200 }}>
            <ResponsiveContainer>
              <BarChart data={volumeData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="date" tick={{ fill: '#999', fontSize: 10 }} tickFormatter={(d) => d.slice(5)} />
                <YAxis tick={{ fill: '#999', fontSize: 10 }} />
                <Tooltip contentStyle={{ background: '#121212', border: '1px solid rgba(255,255,255,0.1)' }} labelStyle={{ color: '#fff' }} />
                <Bar dataKey="volume" fill="#22c55e" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Exercise progress */}
      <div className="bg-[#121212] rounded-2xl border border-white/10 p-4" data-testid="exercise-progress-card">
        <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-white/40 mb-2">Exercise Progress</p>
        <Select value={selectedExId || ''} onValueChange={setSelectedExId}>
          <SelectTrigger className="bg-white/5 border-white/10 text-white h-11" data-testid="exercise-select">
            <SelectValue placeholder="Select exercise" />
          </SelectTrigger>
          <SelectContent className="bg-[#121212] border-white/10 text-white max-h-[300px]">
            {(exercises || []).map((e) => (
              <SelectItem key={e.id} value={e.id}>{e.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        {selectedExId && exProgression.length > 0 ? (
          <div style={{ width: '100%', height: 180 }} className="mt-3">
            <ResponsiveContainer>
              <LineChart data={exProgression}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="date" tick={{ fill: '#999', fontSize: 10 }} tickFormatter={(d) => d.slice(5)} />
                <YAxis tick={{ fill: '#999', fontSize: 10 }} />
                <Tooltip contentStyle={{ background: '#121212', border: '1px solid rgba(255,255,255,0.1)' }} labelStyle={{ color: '#fff' }} />
                <Line type="monotone" dataKey="max" stroke="#22c55e" strokeWidth={2} dot={{ fill: '#22c55e', r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : selectedExId ? (
          <p className="text-sm text-white/40 text-center py-6 mt-2">No data in this range.</p>
        ) : null}
      </div>

      {/* Body metrics */}
      <div className="bg-[#121212] rounded-2xl border border-white/10 p-4" data-testid="body-metrics-card">
        <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-white/40 mb-2">Body Metrics</p>
        <div className="flex flex-wrap gap-1.5 mb-3">
          {['weight', 'chest', 'shoulder', 'bicep', 'belly', 'waist', 'hip', 'thigh', 'forearm'].map((m) => (
            <button
              key={m}
              onClick={() => setSelectedMetric(m)}
              className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${selectedMetric === m ? 'bg-green-500 text-black' : 'bg-white/5 text-white/60'}`}
              data-testid={`metric-${m}`}
            >{m}</button>
          ))}
        </div>
        {metricsData.length >= 2 ? (
          <div style={{ width: '100%', height: 180 }}>
            <ResponsiveContainer>
              <LineChart data={metricsData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="date" tick={{ fill: '#999', fontSize: 10 }} tickFormatter={(d) => d.slice(5)} />
                <YAxis tick={{ fill: '#999', fontSize: 10 }} domain={['auto', 'auto']} />
                <Tooltip contentStyle={{ background: '#121212', border: '1px solid rgba(255,255,255,0.1)' }} labelStyle={{ color: '#fff' }} />
                <Line type="monotone" dataKey="value" stroke="#22c55e" strokeWidth={2} dot={{ fill: '#22c55e', r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <p className="text-sm text-white/40 text-center py-6">Need 2+ entries to show trend.</p>
        )}
      </div>
    </div>
  );
}
