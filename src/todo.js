// orTodo(fn, ...args): fn(...args), or { todo: 'TODO 3: ...' } while fn still says it is not written. Until a
// function in src/logic/habits.js is written, the screens show its TODO line instead of a red error screen.
// You can leave this file as it is.
export function orTodo(fn, ...args) {
  try {
    return fn(...args);
  } catch (err) {
    if (/^TODO \d/.test(err.message)) return { todo: err.message };
    throw err;
  }
}
