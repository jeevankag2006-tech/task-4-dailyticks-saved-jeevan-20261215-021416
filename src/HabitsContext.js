// One list of habits for the whole app, shared with both screens through React context (task 3). New in
// task 4: the list is loaded from the phone when the app starts, and saved again after every change.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useState } from 'react';

import { addHabit, dayKey, renameHabit, toggleDone } from './logic/habits';
import { sampleHabits } from './logic/sample';
import { clearAll, loadHabits, saveHabits } from './logic/storage';

const HabitsContext = createContext(null);

function newId() {
  return `h${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

export function HabitsProvider({ children }) {
  const today = dayKey(new Date());
  const [habits, setHabits] = useState([]);
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState('loading');

  useEffect(() => {
    let live = true;                               // false once the app is gone, so nothing is set after that
    loadHabits(AsyncStorage).then((saved) => {
      if (!live) return;
      setHabits(saved.habits);
      setStatus(saved.status);
      setReady(true);
    });
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    saveHabits(AsyncStorage, habits);
  }, [habits, ready]);

  const value = {
    habits,
    today,
    ready,
    status,
    note: status === 'damaged' && habits.length === 0
      ? 'The saved habits could not be read, so the list starts empty. What you add now is saved as usual.'
      : '',
    // add and rename give back '' when the change is made, or a message for the person.
    add(name) {
      const result = addHabit(habits, name, newId());
      if (!result.error) setHabits(result.habits);
      return result.error;
    },
    rename(id, name) {
      const result = renameHabit(habits, id, name);
      if (!result.error) setHabits(result.habits);
      return result.error;
    },
    toggle(id) {
      setHabits(toggleDone(habits, id, today));
    },
    addExamples() {
      setHabits(sampleHabits(today));
    },
    // Deletes everything saved, and starts again as on the first launch.
    async clear() {
      await clearAll(AsyncStorage);
      setHabits([]);
      setStatus('first');
    },
  };
  return <HabitsContext.Provider value={value}>{children}</HabitsContext.Provider>;
}

// useHabits(): { habits, today, ready, status, note, add, rename, toggle, addExamples, clear }.
export function useHabits() {
  const value = useContext(HabitsContext);
  if (!value) throw new Error('useHabits() works only inside <HabitsProvider>, as App.js sets it up');
  return value;
}
