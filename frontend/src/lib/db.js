import Dexie from 'dexie';

// IndexedDB source of truth. One DB per user would be ideal, but we add user_id
// to rows so we can filter by the active Supabase user.
export const db = new Dexie('fitpwa');

db.version(1).stores({
  profile: 'id, user_id, updated_at',
  exercises: 'id, user_id, name, muscle_group, is_custom, updated_at',
  routines: 'id, user_id, name, updated_at',
  workouts: 'id, user_id, date, completed, updated_at',
  sets: 'id, workout_id, exercise_id, user_id, updated_at',
  body_metrics: 'id, user_id, date, updated_at',
  rest_days: 'id, user_id, date, updated_at',
  xp_log: 'id, user_id, date, updated_at',
  sync_queue: '++id, user_id, table, op, created_at',
  meta: 'key',
});

export function uuid() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function nowIso() {
  return new Date().toISOString();
}

export function todayStr() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function dateStr(d) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// Enqueue a sync operation
export async function enqueue(user_id, table, op, payload) {
  if (!user_id) return;
  await db.sync_queue.add({
    user_id,
    table,
    op, // 'upsert' | 'delete'
    payload,
    created_at: nowIso(),
  });
}

// Helper to clear user data (used on logout / reset)
export async function clearAll() {
  await db.transaction('rw', db.tables, async () => {
    for (const t of db.tables) {
      await t.clear();
    }
  });
}
