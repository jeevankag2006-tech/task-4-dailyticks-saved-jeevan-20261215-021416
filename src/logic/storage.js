// Daily Ticks: saving the habits on the phone, and reading them back. Plain JavaScript again: the functions
// that touch storage are given it as their first value, so the app passes them AsyncStorage, and node
// check.mjs passes a stand-in that keeps everything in memory.
//
// AsyncStorage keeps text under a name (a key), like a small notebook on the phone. Everything the app saves
// goes under KEY, as one piece of JSON text: { "version": 1, "habits": [ ... ] }.

export const KEY = 'daily-ticks:habits';
export const VERSION = 1;

const DAY = /^\d{4}-\d{2}-\d{2}$/;

// isHabit(value): true when value has an id and a name (text) and a done list of days. Done for you.
export function isHabit(value) {
  return Boolean(value) && typeof value.id === 'string' && typeof value.name === 'string'
    && Array.isArray(value.done) && value.done.every((day) => typeof day === 'string' && DAY.test(day));
}

// toSaved(habits): the text to save: JSON with the version and the habits.
export function toSaved(habits) {
  return JSON.stringify({ version: VERSION, habits });
}

// fromSaved(text): what was saved, read back, as { habits, status }. status says how it went:
// 'first' when nothing was saved (text is null: the first launch), 'loaded' when the text was read, and
// 'damaged' when it could not be read. It never throws: a phone with bad data must still open the app.
export function fromSaved(text) {
  if (text === null || text === undefined) return { habits: [], status: 'first' };
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    return { habits: [], status: 'damaged' };
  }
  if (!data || data.version !== VERSION || !Array.isArray(data.habits)) return { habits: [], status: 'damaged' };
  return { habits: data.habits.filter(isHabit), status: 'loaded' };
}

// loadHabits(storage): reads KEY from storage and gives back what fromSaved makes of it. If the storage
// itself fails, it gives back { habits: [], status: 'damaged' } instead of an error.
export async function loadHabits(storage) {
  try {
    const text = await storage.getItem(KEY);
    return fromSaved(text);
  } catch {
    return { habits: [], status: 'damaged' };
  }
}

// saveHabits(storage, habits): saves the list, and finishes only when the storage has it. An empty list is
// saved as nothing at all (removeItem), so the next launch is a first launch again.
export async function saveHabits(storage, habits) {
  if (habits.length === 0) {
    await storage.removeItem(KEY);
  } else {
    await storage.setItem(KEY, toSaved(habits));
  }
}

// clearAll(storage): deletes everything Daily Ticks saved. Done for you.
export async function clearAll(storage) {
  await storage.removeItem(KEY);
}

// savedSummary(habits): '3 habits and 17 ticks', for the Settings screen. Done for you.
export function savedSummary(habits) {
  const ticks = habits.reduce((sum, habit) => sum + habit.done.length, 0);
  const h = habits.length === 1 ? '1 habit' : `${habits.length} habits`;
  const t = ticks === 1 ? '1 tick' : `${ticks} ticks`;
  return `${h} and ${t}`;
}
