import { db, uuid, nowIso } from './db';

// Exercise type determines which inputs are shown
// metrics: subset of ['reps','weight','distance','duration','steps','bodyweight']
const DEFAULT_EXERCISES = [
  // CHEST
  { name: 'Bench Press', muscle_group: 'chest', metrics: ['reps', 'weight'] },
  { name: 'Incline Bench Press', muscle_group: 'chest', metrics: ['reps', 'weight'] },
  { name: 'Decline Bench Press', muscle_group: 'chest', metrics: ['reps', 'weight'] },
  { name: 'Dumbbell Press', muscle_group: 'chest', metrics: ['reps', 'weight'] },
  { name: 'Dumbbell Fly', muscle_group: 'chest', metrics: ['reps', 'weight'] },
  { name: 'Cable Crossover', muscle_group: 'chest', metrics: ['reps', 'weight'] },
  { name: 'Push Up', muscle_group: 'chest', metrics: ['reps', 'bodyweight'] },
  { name: 'Dips', muscle_group: 'chest', metrics: ['reps', 'bodyweight'] },

  // BACK
  { name: 'Deadlift', muscle_group: 'back', metrics: ['reps', 'weight'] },
  { name: 'Pull Up', muscle_group: 'back', metrics: ['reps', 'bodyweight'] },
  { name: 'Chin Up', muscle_group: 'back', metrics: ['reps', 'bodyweight'] },
  { name: 'Barbell Row', muscle_group: 'back', metrics: ['reps', 'weight'] },
  { name: 'Dumbbell Row', muscle_group: 'back', metrics: ['reps', 'weight'] },
  { name: 'Lat Pulldown', muscle_group: 'back', metrics: ['reps', 'weight'] },
  { name: 'Seated Cable Row', muscle_group: 'back', metrics: ['reps', 'weight'] },
  { name: 'T-Bar Row', muscle_group: 'back', metrics: ['reps', 'weight'] },
  { name: 'Face Pull', muscle_group: 'back', metrics: ['reps', 'weight'] },

  // SHOULDERS
  { name: 'Overhead Press', muscle_group: 'shoulders', metrics: ['reps', 'weight'] },
  { name: 'Dumbbell Shoulder Press', muscle_group: 'shoulders', metrics: ['reps', 'weight'] },
  { name: 'Arnold Press', muscle_group: 'shoulders', metrics: ['reps', 'weight'] },
  { name: 'Lateral Raise', muscle_group: 'shoulders', metrics: ['reps', 'weight'] },
  { name: 'Front Raise', muscle_group: 'shoulders', metrics: ['reps', 'weight'] },
  { name: 'Rear Delt Fly', muscle_group: 'shoulders', metrics: ['reps', 'weight'] },
  { name: 'Shrug', muscle_group: 'shoulders', metrics: ['reps', 'weight'] },

  // BICEPS
  { name: 'Barbell Curl', muscle_group: 'biceps', metrics: ['reps', 'weight'] },
  { name: 'Dumbbell Curl', muscle_group: 'biceps', metrics: ['reps', 'weight'] },
  { name: 'Hammer Curl', muscle_group: 'biceps', metrics: ['reps', 'weight'] },
  { name: 'Preacher Curl', muscle_group: 'biceps', metrics: ['reps', 'weight'] },
  { name: 'Cable Curl', muscle_group: 'biceps', metrics: ['reps', 'weight'] },

  // TRICEPS
  { name: 'Tricep Pushdown', muscle_group: 'triceps', metrics: ['reps', 'weight'] },
  { name: 'Skull Crusher', muscle_group: 'triceps', metrics: ['reps', 'weight'] },
  { name: 'Overhead Tricep Ext', muscle_group: 'triceps', metrics: ['reps', 'weight'] },
  { name: 'Close-Grip Bench', muscle_group: 'triceps', metrics: ['reps', 'weight'] },

  // LEGS
  { name: 'Squat', muscle_group: 'legs', metrics: ['reps', 'weight'] },
  { name: 'Front Squat', muscle_group: 'legs', metrics: ['reps', 'weight'] },
  { name: 'Leg Press', muscle_group: 'legs', metrics: ['reps', 'weight'] },
  { name: 'Romanian Deadlift', muscle_group: 'legs', metrics: ['reps', 'weight'] },
  { name: 'Lunges', muscle_group: 'legs', metrics: ['reps', 'weight'] },
  { name: 'Leg Curl', muscle_group: 'legs', metrics: ['reps', 'weight'] },
  { name: 'Leg Extension', muscle_group: 'legs', metrics: ['reps', 'weight'] },
  { name: 'Calf Raise', muscle_group: 'legs', metrics: ['reps', 'weight'] },
  { name: 'Bulgarian Split Squat', muscle_group: 'legs', metrics: ['reps', 'weight'] },

  // CORE
  { name: 'Plank', muscle_group: 'core', metrics: ['duration', 'bodyweight'] },
  { name: 'Crunch', muscle_group: 'core', metrics: ['reps', 'bodyweight'] },
  { name: 'Sit Up', muscle_group: 'core', metrics: ['reps', 'bodyweight'] },
  { name: 'Leg Raise', muscle_group: 'core', metrics: ['reps', 'bodyweight'] },
  { name: 'Russian Twist', muscle_group: 'core', metrics: ['reps', 'weight'] },
  { name: 'Ab Wheel', muscle_group: 'core', metrics: ['reps', 'bodyweight'] },
  { name: 'Hanging Knee Raise', muscle_group: 'core', metrics: ['reps', 'bodyweight'] },

  // CARDIO
  { name: 'Running', muscle_group: 'cardio', metrics: ['distance', 'duration'] },
  { name: 'Cycling', muscle_group: 'cardio', metrics: ['distance', 'duration'] },
  { name: 'Rowing', muscle_group: 'cardio', metrics: ['distance', 'duration'] },
  { name: 'Jump Rope', muscle_group: 'cardio', metrics: ['duration'] },
  { name: 'Walking', muscle_group: 'cardio', metrics: ['steps', 'distance', 'duration'] },
  { name: 'Treadmill', muscle_group: 'cardio', metrics: ['distance', 'duration'] },
  { name: 'Stair Climber', muscle_group: 'cardio', metrics: ['duration'] },
];

export async function seedExercisesIfEmpty(user_id) {
  const existing = await db.exercises.where('user_id').equals(user_id).count();
  if (existing > 0) return;
  const now = nowIso();
  const rows = DEFAULT_EXERCISES.map((e) => ({
    id: uuid(),
    user_id,
    name: e.name,
    muscle_group: e.muscle_group,
    metrics: e.metrics,
    rest_seconds: 90,
    is_custom: false,
    updated_at: now,
  }));
  await db.exercises.bulkAdd(rows);
  // Also enqueue for Supabase sync so the library is backed up
  for (const r of rows) {
    await db.sync_queue.add({
      user_id, table: 'exercises', op: 'upsert', payload: r, created_at: now,
    });
  }
}

export const MUSCLE_GROUPS = [
  'chest', 'back', 'shoulders', 'biceps', 'triceps', 'legs', 'core', 'cardio', 'other',
];
