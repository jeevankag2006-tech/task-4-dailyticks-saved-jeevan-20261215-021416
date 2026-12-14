// Daily Ticks: the rules for habits, days and streaks. Plain JavaScript with no React Native in it, so that
// node check.mjs can test every function here without a phone.
//
// A habit is { id, name, done }. done lists the days the habit was ticked, each as text like '2026-12-08'
// (year, month, day). Text in this form sorts in date order, and two days compare with ===, which two Date
// objects do not.

export const MAX_NAME = 40;
export const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// dayKey(date): the day a Date falls on where the phone is, as 'YYYY-MM-DD'.
export function dayKey(date) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

// addDays('2026-12-31', 1) is '2027-01-01', and addDays('2026-12-08', -7) is '2026-12-01'. Done for you. It
// counts on the calendar in UTC, where every day is 24 hours long, so it never slips a day in countries
// that move their clocks for summer.
export function addDays(key, n) {
  const [year, month, day] = key.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + n));
  const mm = String(date.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(date.getUTCDate()).padStart(2, '0');
  return `${String(date.getUTCFullYear()).padStart(4, '0')}-${mm}-${dd}`;
}

// checkName(name, habits, exceptId): '' when name can be a habit's name, or a message that says what to
// change. exceptId is the habit being renamed: it may keep its own name.
export function checkName(name, habits, exceptId = null) {
  const clean = String(name ?? '').trim();
  if (!clean) return 'Type a name for the habit.';
  if (clean.length > MAX_NAME) return `Keep the name to ${MAX_NAME} characters or fewer.`;
  const lower = clean.toLowerCase();
  const taken = habits.some((habit) => habit.id !== exceptId && habit.name.trim().toLowerCase() === lower);
  if (taken) return 'You already have a habit with this name.';
  return '';
}

// addHabit(habits, name, id): { habits, error }. Done for you, and the pattern for every change: a new list,
// never a changed one. With a good name, the new list has the habit at the end; otherwise the old list
// comes back with the message.
export function addHabit(habits, name, id) {
  const error = checkName(name, habits);
  if (error) return { habits, error };
  return { habits: [...habits, { id, name: name.trim(), done: [] }], error: '' };
}

// renameHabit(habits, id, name): { habits, error }, like addHabit. Done for you.
export function renameHabit(habits, id, name) {
  const error = checkName(name, habits, id);
  if (error) return { habits, error };
  return { habits: habits.map((habit) => (habit.id === id ? { ...habit, name: name.trim() } : habit)), error: '' };
}

// toggleDone(habits, id, day): a new list in which that habit's day is ticked if it was not, and unticked
// if it was. Its done list stays in date order.
export function toggleDone(habits, id, day) {
  return habits.map((habit) => {
    if (habit.id !== id) return habit;
    const done = habit.done.includes(day) ? habit.done.filter((d) => d !== day) : [...habit.done, day].sort();
    return { ...habit, done };
  });
}

// isDone(habit, day): true when the habit was ticked on that day. Done for you.
export function isDone(habit, day) {
  return habit.done.includes(day);
}

// streak(habit, today): how many days in a row the habit has been ticked, up to today. A streak that reached
// yesterday is still alive until today is over: ticked on the 6th and the 7th, it is 2 on the 8th before
// the tick, and 3 after it.
export function streak(habit, today) {
  const done = new Set(habit.done);
  let day = done.has(today) ? today : addDays(today, -1);
  let count = 0;
  while (done.has(day)) {
    count += 1;
    day = addDays(day, -1);
  }
  return count;
}

// bestStreak(habit): the longest run of days in a row, ever. Done for you.
export function bestStreak(habit) {
  let best = 0;
  let run = 0;
  let last = null;
  for (const day of [...new Set(habit.done)].sort()) {
    run = last && addDays(last, 1) === day ? run + 1 : 1;
    best = Math.max(best, run);
    last = day;
  }
  return best;
}

// lastDays(habit, today, n): the n days up to today, oldest first, as { day, name, done }. Done for you.
export function lastDays(habit, today, n = 7) {
  const days = [];
  for (let back = n - 1; back >= 0; back -= 1) {
    const day = addDays(today, -back);
    const [year, month, date] = day.split('-').map(Number);
    const name = DAY_NAMES[new Date(Date.UTC(year, month - 1, date)).getUTCDay()];
    days.push({ day, name, done: habit.done.includes(day) });
  }
  return days;
}

// streakText(3) is '3 days in a row'. Done for you.
export function streakText(count) {
  if (count === 0) return 'No streak yet';
  return count === 1 ? '1 day in a row' : `${count} days in a row`;
}
