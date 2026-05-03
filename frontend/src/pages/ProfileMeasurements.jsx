import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { db, uuid, nowIso, todayStr, enqueue } from '../lib/db';
import { FloppyDisk } from '@phosphor-icons/react';

const METRICS = [
  { key: 'weight', label: 'Weight', unit: 'kg' },
  { key: 'height', label: 'Height', unit: 'cm' },
  { key: 'chest', label: 'Chest', unit: 'cm' },
  { key: 'shoulder', label: 'Shoulder', unit: 'cm' },
  { key: 'bicep', label: 'Bicep', unit: 'cm' },
  { key: 'belly', label: 'Belly', unit: 'cm' },
  { key: 'waist', label: 'Waist', unit: 'cm' },
  { key: 'hip', label: 'Hip', unit: 'cm' },
  { key: 'thigh', label: 'Thigh', unit: 'cm' },
  { key: 'forearm', label: 'Forearm', unit: 'cm' },
];

export default function ProfileMeasurements() {
  const { user } = useAuth();
  const [vals, setVals] = useState({});
  const [saved, setSaved] = useState('');

  useEffect(() => {
    if (!user) return;
    db.body_metrics.where('user_id').equals(user.id).toArray().then((arr) => {
      arr.sort((a, b) => (a.date < b.date ? 1 : -1));
      if (arr[0]) setVals(arr[0]);
    });
  }, [user?.id]);

  const save = async () => {
    const row = {
      id: uuid(), user_id: user.id, date: todayStr(),
      weight: vals.weight ? parseFloat(vals.weight) : null,
      height: vals.height ? parseFloat(vals.height) : null,
      chest: vals.chest ? parseFloat(vals.chest) : null,
      shoulder: vals.shoulder ? parseFloat(vals.shoulder) : null,
      bicep: vals.bicep ? parseFloat(vals.bicep) : null,
      belly: vals.belly ? parseFloat(vals.belly) : null,
      waist: vals.waist ? parseFloat(vals.waist) : null,
      hip: vals.hip ? parseFloat(vals.hip) : null,
      thigh: vals.thigh ? parseFloat(vals.thigh) : null,
      forearm: vals.forearm ? parseFloat(vals.forearm) : null,
      updated_at: nowIso(),
    };
    await db.body_metrics.put(row);
    await enqueue(user.id, 'body_metrics', 'upsert', row);
    setSaved("Today's measurements saved");
    setTimeout(() => setSaved(''), 1800);
  };

  return (
    <div className="px-4 flex flex-col gap-4 pt-2 pb-6" data-testid="profile-measurements-screen">
      <div className="bg-[#121212] rounded-2xl border border-white/10 p-4">
        <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-white/40 mb-3">Current Body Measurements</p>
        <div className="grid grid-cols-2 gap-3">
          {METRICS.map((m) => (
            <div key={m.key}>
              <label className="text-[10px] font-bold tracking-wider uppercase text-white/50">
                {m.label} <span className="text-white/30 normal-case">({m.unit})</span>
              </label>
              <input
                type="number"
                inputMode="decimal"
                value={vals[m.key] ?? ''}
                onChange={(e) => setVals({ ...vals, [m.key]: e.target.value })}
                data-testid={`meas-${m.key}`}
                className="h-12 w-full mt-1 bg-white/5 border border-white/10 rounded-lg px-3 text-white focus:border-green-500 outline-none"
              />
            </div>
          ))}
        </div>
        <button onClick={save} className="h-12 w-full mt-4 rounded-xl bg-green-500 text-black font-extrabold uppercase tracking-wider flex items-center justify-center gap-2 active:scale-95" data-testid="meas-save">
          <FloppyDisk size={16} weight="fill" /> Save Today's Measurements
        </button>
        {saved && <p className="text-green-400 text-sm text-center mt-2" data-testid="meas-saved">{saved}</p>}
      </div>
    </div>
  );
}
