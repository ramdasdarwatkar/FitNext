// XP & Level system

export const LEVELS = [
  { level: 1, name: 'Rookie', min: 0 },
  { level: 2, name: 'Trainee', min: 50 },
  { level: 3, name: 'Lifter', min: 150 },
  { level: 4, name: 'Athlete', min: 300 },
  { level: 5, name: 'Warrior', min: 500 },
  { level: 6, name: 'Beast', min: 800 },
  { level: 7, name: 'Champion', min: 1200 },
  { level: 8, name: 'Titan', min: 1700 },
  { level: 9, name: 'Legend', min: 2300 },
  { level: 10, name: 'Mythic', min: 3000 },
];

export function levelFromXp(xp) {
  let current = LEVELS[0];
  let next = LEVELS[1];
  for (let i = 0; i < LEVELS.length; i++) {
    if (xp >= LEVELS[i].min) {
      current = LEVELS[i];
      next = LEVELS[i + 1] || null;
    }
  }
  const toNext = next ? next.min - xp : 0;
  const rangeStart = current.min;
  const rangeEnd = next ? next.min : current.min + 1;
  const pct = next ? Math.min(100, Math.max(0, ((xp - rangeStart) / (rangeEnd - rangeStart)) * 100)) : 100;
  return { current, next, toNext, pct };
}

// workout: { duration_min, isFirstOfDay }
export function xpForWorkout({ duration_min, isFirstOfDay }) {
  let delta = 0;
  const reasons = [];
  if (duration_min >= 30) { delta += 10; reasons.push('30+ min workout'); }
  else if (duration_min >= 10) { delta += 5; reasons.push('Short workout'); }
  if (isFirstOfDay) { delta += 5; reasons.push('First workout of day'); }
  return { delta, reasons };
}

export function xpForRestDay() {
  return { delta: 2, reasons: ['Rest day'] };
}

export function xpForInactivity(days) {
  if (days >= 3) return { delta: -5, reasons: [`${days} days inactive`] };
  return { delta: 0, reasons: [] };
}

export function initialXpFromMonths(months) {
  if (!months || months < 1) return 0;
  if (months < 3) return 50;
  if (months < 6) return 150;
  if (months < 12) return 300;
  if (months < 24) return 500;
  if (months < 36) return 800;
  if (months < 60) return 1200;
  return 1700;
}

export function bmiCategory(bmi) {
  if (!bmi || !isFinite(bmi)) return { label: '—', color: 'text-white/40' };
  if (bmi < 18.5) return { label: 'Underweight', color: 'text-blue-400' };
  if (bmi < 25) return { label: 'Normal', color: 'text-green-500' };
  if (bmi < 30) return { label: 'Overweight', color: 'text-yellow-400' };
  return { label: 'Obese', color: 'text-red-400' };
}
