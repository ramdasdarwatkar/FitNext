import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useAuth } from '../context/AuthContext';
import { db, nowIso, enqueue } from '../lib/db';
import { FloppyDisk } from '@phosphor-icons/react';

export default function ProfilePersonal() {
  const { user } = useAuth();
  const profile = useLiveQuery(async () => {
    if (!user) return null;
    return (await db.profile.get(user.id)) || null;
  }, [user?.id]);
  const [name, setName] = useState('');
  const [dob, setDob] = useState('');
  const [saved, setSaved] = useState('');

  useEffect(() => {
    if (profile) {
      setName(profile.name || '');
      setDob(profile.dob || '');
    }
  }, [profile]);

  const save = async () => {
    if (!profile) return;
    const upd = { ...profile, name: name.trim() || 'Athlete', dob: dob || null, updated_at: nowIso() };
    await db.profile.put(upd);
    await enqueue(user.id, 'profile', 'upsert', upd);
    setSaved('Saved!');
    setTimeout(() => setSaved(''), 1500);
  };

  return (
    <div className="px-4 flex flex-col gap-4 pt-2 pb-6" data-testid="profile-personal-screen">
      <div className="bg-[#121212] rounded-2xl border border-white/10 p-4 flex flex-col gap-3">
        <div>
          <label className="text-[10px] font-bold tracking-wider uppercase text-white/50">Name</label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            data-testid="personal-name"
            className="h-12 w-full mt-1 bg-white/5 border border-white/10 rounded-lg px-3 text-white focus:border-green-500 outline-none"
          />
        </div>
        <div>
          <label className="text-[10px] font-bold tracking-wider uppercase text-white/50">Date of Birth</label>
          <input
            type="date"
            value={dob}
            onChange={(e) => setDob(e.target.value)}
            data-testid="personal-dob"
            className="h-12 w-full mt-1 bg-white/5 border border-white/10 rounded-lg px-3 text-white focus:border-green-500 outline-none"
          />
        </div>
        <button onClick={save} className="h-12 mt-2 rounded-xl bg-green-500 text-black font-extrabold uppercase tracking-wider flex items-center justify-center gap-2 active:scale-95" data-testid="personal-save">
          <FloppyDisk size={16} weight="fill" /> Save
        </button>
        {saved && <p className="text-green-400 text-sm text-center" data-testid="personal-saved">{saved}</p>}
      </div>
    </div>
  );
}
