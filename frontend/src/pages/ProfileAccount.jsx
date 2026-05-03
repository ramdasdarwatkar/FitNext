import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { db, clearAll } from '../lib/db';
import { syncNow, onSyncStatus } from '../lib/sync';
import { useEffect } from 'react';
import { SignOut, Trash, ArrowsClockwise, CheckCircle } from '@phosphor-icons/react';

export default function ProfileAccount() {
  const { signOut, user } = useAuth();
  const [status, setStatus] = useState('idle');
  const [confirming, setConfirming] = useState(false);
  useEffect(() => onSyncStatus(setStatus), []);

  const syncData = async () => {
    if (!user) return;
    await syncNow(user.id);
  };

  const clearLocal = async () => {
    if (!confirming) { setConfirming(true); return; }
    await clearAll();
    await signOut();
  };

  return (
    <div className="px-4 flex flex-col gap-3 pt-2 pb-6" data-testid="profile-account-screen">
      <div className="bg-[#121212] rounded-2xl border border-white/10 p-4">
        <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-white/40 mb-2">Sync Status</p>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle size={20} weight="fill" className={status === 'idle' ? 'text-green-500' : status === 'syncing' ? 'text-yellow-400' : 'text-white/40'} />
            <p className="text-white font-semibold uppercase tracking-wider text-sm">
              {status === 'idle' ? 'Synced' : status === 'syncing' ? 'Syncing…' : status === 'offline' ? 'Offline' : 'Needs sync'}
            </p>
          </div>
          <button onClick={syncData} className="h-11 px-4 rounded-xl bg-green-500 text-black font-bold uppercase tracking-wider text-xs flex items-center gap-2 active:scale-95" data-testid="sync-now-btn">
            <ArrowsClockwise size={14} weight="bold" /> Sync Now
          </button>
        </div>
      </div>

      <button
        onClick={signOut}
        data-testid="logout-btn"
        className="w-full h-14 rounded-2xl bg-[#121212] border border-white/10 text-white font-bold uppercase tracking-wider text-sm flex items-center justify-center gap-2 active:scale-95"
      >
        <SignOut size={18} /> Log Out
      </button>

      <button
        onClick={clearLocal}
        data-testid="clear-local-btn"
        className={`w-full h-14 rounded-2xl border font-bold uppercase tracking-wider text-sm flex items-center justify-center gap-2 active:scale-95 ${
          confirming ? 'bg-red-500 border-red-500 text-white' : 'bg-red-500/10 border-red-500/30 text-red-400'
        }`}
      >
        <Trash size={18} /> {confirming ? 'Tap again to confirm' : 'Clear Local Data'}
      </button>
      {confirming && (
        <p className="text-xs text-white/50 text-center">Your cloud data stays safe. You'll need to log in again.</p>
      )}
    </div>
  );
}
