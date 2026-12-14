import { addDays } from './habits';

// Three made-up habits, so the app has something to show before you add your own. Their days are counted
// back from today, so the streaks look the same whichever day you open the app.
export function sampleHabits(today) {
  const daysAgo = (...counts) => counts.map((n) => addDays(today, -n)).sort();
  return [
    { id: 'h1', name: 'Drink 8 glasses of water', done: daysAgo(0, 1, 2, 3, 4, 5) },
    { id: 'h2', name: 'Read 10 pages', done: daysAgo(1, 2, 4, 5, 6, 7, 8, 9) },
    { id: 'h3', name: 'Walk for 20 minutes', done: daysAgo(3, 4, 6) },
  ];
}
