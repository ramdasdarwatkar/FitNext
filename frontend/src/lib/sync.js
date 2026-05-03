import { db } from './db';
import { supabase } from './supabase';

// Tables we sync to Supabase. Must match SQL schema.
const SYNC_TABLES = [
  'profile',
  'exercises',
  'routines',
  'workouts',
  'sets',
  'body_metrics',
  'rest_days',
  'xp_log',
];

let syncing = false;
let statusListeners = new Set();
let currentStatus = 'idle'; // idle | syncing | offline | error

function setStatus(s) {
  currentStatus = s;
  statusListeners.forEach((fn) => { try { fn(s); } catch {} });
}

export function getSyncStatus() { return currentStatus; }

export function onSyncStatus(fn) {
  statusListeners.add(fn);
  fn(currentStatus);
  return () => statusListeners.delete(fn);
}

async function pushQueue(user_id) {
  const items = await db.sync_queue.orderBy('id').toArray();
  if (items.length === 0) return { pushed: 0 };
  let pushed = 0;
  for (const item of items) {
    try {
      if (!SYNC_TABLES.includes(item.table)) {
        await db.sync_queue.delete(item.id);
        continue;
      }
      if (item.op === 'upsert') {
        const { error } = await supabase.from(item.table).upsert(item.payload, { onConflict: 'id' });
        if (error) throw error;
      } else if (item.op === 'delete') {
        const { error } = await supabase.from(item.table).delete().eq('id', item.payload.id);
        if (error) throw error;
      }
      await db.sync_queue.delete(item.id);
      pushed++;
    } catch (err) {
      console.warn('Sync push failed for', item.table, err?.message);
      // Keep in queue for retry
      break;
    }
  }
  return { pushed };
}

async function pullAll(user_id) {
  let pulled = 0;
  for (const table of SYNC_TABLES) {
    try {
      const { data, error } = await supabase.from(table).select('*').eq('user_id', user_id);
      if (error) throw error;
      if (!data) continue;
      if (data.length === 0) continue;
      await db.table(table).bulkPut(data);
      pulled += data.length;
    } catch (err) {
      console.warn('Sync pull failed for', table, err?.message);
    }
  }
  return { pulled };
}

export async function syncNow(user_id) {
  if (!user_id) return;
  if (syncing) return;
  if (!navigator.onLine) { setStatus('offline'); return; }
  syncing = true;
  setStatus('syncing');
  try {
    await pushQueue(user_id);
    await pullAll(user_id);
    setStatus('idle');
  } catch (err) {
    console.warn('Sync error', err);
    setStatus('error');
  } finally {
    syncing = false;
  }
}

export function startAutoSync(getUserId) {
  // On online / periodic
  const handler = () => { syncNow(getUserId()); };
  window.addEventListener('online', handler);
  window.addEventListener('offline', () => setStatus('offline'));
  const interval = setInterval(() => { if (navigator.onLine) syncNow(getUserId()); }, 30000);
  return () => {
    window.removeEventListener('online', handler);
    clearInterval(interval);
  };
}
