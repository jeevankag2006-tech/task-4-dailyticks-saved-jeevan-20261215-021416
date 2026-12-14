// check.mjs: checks your app's code the way a reviewer would.
//
// Run it in your Expo project folder (the one with App.js and package.json):
//
//     node check.mjs
//
// Each line says PASS or FAIL, and a FAIL line says what came back instead. It reads your files fresh
// every time, so just run it again after a change. The checks call the functions in src/logic with values of
// their own, and read your screens as text, so they run without a phone. Trying the app on a phone is still
// your part: the test plan in the guide says what to try. You do not need to change this file.

import { existsSync, readFileSync, statSync } from 'node:fs';
import { register } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { inspect, isDeepStrictEqual } from 'node:util';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';

const SECONDS = 5;                                // the most time one check may take
const HERE = path.dirname(fileURLToPath(import.meta.url));

// ---------------------------------------------------------------- what the checks use
const CHECKS = [];

function check(name, fn) {
  CHECKS.push({ name, fn });
}

class Failed extends Error {}

function fail(message) {
  throw new Failed(message);
}

function show(value) {
  const text = inspect(value, { depth: 5, breakLength: Infinity, maxArrayLength: 40, maxStringLength: 200 });
  return text.length > 400 ? `${text.slice(0, 400)} (and more)` : text;
}

// expect(actual, wanted): the same value, compared all the way down (arrays and objects too).
function expect(actual, wanted, what = '') {
  if (!isDeepStrictEqual(actual, wanted)) {
    fail(`${what ? `${what}: ` : ''}got ${show(actual)}, expected ${show(wanted)}`);
  }
}

// ok(test, message): fail with the message when the test is false.
function ok(test, message) {
  if (!test) fail(message);
}

// throws(fn, what): the call must throw an Error; gives back its message.
function throws(fn, what) {
  try {
    fn();
  } catch (err) {
    if (err instanceof Failed || isTodo(err)) throw err;
    return String(err && err.message);
  }
  return fail(`${what}: expected an error, but it gave an answer instead`);
}

// fakeAsyncStorage(): a stand-in for AsyncStorage. Like the real one, every call returns a Promise and every
// value is kept as text. storage.calls lists what your code asked it to do.
function fakeAsyncStorage(start = {}) {
  const data = new Map(Object.entries(start).map(([k, v]) => [k, String(v)]));
  const calls = [];
  const later = (value) => new Promise((resolve) => setTimeout(() => resolve(value), 1));
  return {
    data,
    calls,
    getItem: (k) => { calls.push(['getItem', k]); return later(data.has(k) ? data.get(k) : null); },
    setItem: (k, v) => { calls.push(['setItem', k]); data.set(k, String(v)); return later(undefined); },
    removeItem: (k) => { calls.push(['removeItem', k]); data.delete(k); return later(undefined); },
    clear: () => { calls.push(['clear']); data.clear(); return later(undefined); },
    getAllKeys: () => { calls.push(['getAllKeys']); return later([...data.keys()]); },
    multiRemove: (keys) => { calls.push(['multiRemove', keys]); for (const k of keys) data.delete(k); return later(undefined); },
  };
}

// load('./src/logic/split.js'): your module, loaded fresh, or a message that says why it would not load.
async function load(file) {
  try {
    return await import(`${pathToFileURL(path.join(HERE, file)).href}?fresh=${Date.now()}`);
  } catch (err) {
    parentPort.postMessage({ type: 'fatal', text: `${file} could not be loaded, so no check ran.\n${describe(err)}` });
    setInterval(() => {}, 60000);              // wait here until the supervisor stops this thread
    return new Promise(() => {});
  }
}

function isTodo(err) {
  return err instanceof Error && /^TODO \d+/.test(err.message);
}

// Where an error happened in your files: "split.js line 42".
function whereIn(err) {
  for (const line of String(err && err.stack).split('\n')) {
    const m = line.match(/file:\/\/\/?(.+?):(\d+):\d+\)?$/);
    if (!m) continue;
    const name = path.basename(decodeURIComponent(m[1]).replace(/\?fresh=\d+$/, ''));
    if (name !== 'check.mjs') return `${name} line ${m[2]}`;
  }
  return '';
}

function describe(err) {
  if (err instanceof Failed) return err.message;
  if (isTodo(err)) return `not written yet: ${err.message}`;
  if (!(err instanceof Error)) return `your code threw ${show(err)}, not an Error`;
  const where = whereIn(err);
  let text = `${err.name}: ${err.message}${where ? ` (${where})` : ''}`;
  if (/react-native|expo|@react-navigation|async-storage/.test(err.message) || /react-native/.test(String(err.stack))) {
    text += '\nThe checks run without a phone, so the files in src/logic must not import react-native or an '
      + 'Expo package: keep those imports in the screens, and pass values to your functions instead';
  } else if (err.name === 'SyntaxError' && !where) {
    const at = String(err.stack).split('\n')[0];
    if (at.includes('file:')) text += `\nat ${at.replace(/^file:\/\/\/?/, '')}`;
  }
  return text;
}

// ---------------------------------------------------------------- reading your files as text
// The checks read your screens the way a reviewer reads the source: what each one draws and which props it
// passes. They never run the screens, so how the app looks and feels is for you to test on a phone.

// fileText('App.js'): the text of a file in this folder, or a FAIL that says it is missing.
function fileText(file) {
  const full = path.join(HERE, file);
  if (!existsSync(full)) fail(`${file} is missing: it should be in this folder, next to check.mjs`);
  return readFileSync(full, 'utf8');
}

function fileExists(file) {
  return existsSync(path.join(HERE, file));
}

function fileSize(file) {
  return statSync(path.join(HERE, file)).size;
}

// insideString(line, i): true when position i on this line is inside a string.
function insideString(line, i) {
  let open = null;
  for (let j = 0; j < i; j += 1) {
    const c = line[j];
    if (c === '\\') {
      j += 1;
    } else if (open) {
      if (c === open) open = null;
    } else if (c === '"' || c === "'" || c === '`') {
      if (line.indexOf(c, j + 1) !== -1) open = c;
    }
  }
  return open !== null;
}

// code('App.js'): the file's text with its comments blanked out (line numbers stay the same), so a comment
// that mentions a name does not count as using it.
function code(file) {
  const text = fileText(file).replace(/\r\n/g, '\n');
  const blanked = text.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' '));
  return blanked.split('\n').map((line) => {
    for (let i = line.indexOf('//'); i !== -1; i = line.indexOf('//', i + 2)) {
      const before = i === 0 ? ' ' : line[i - 1];
      if (/[\s;,{}()]/.test(before) && !insideString(line, i)) return line.slice(0, i);
    }
    return line;
  }).join('\n');
}

// The end of the {...} that starts at text[i]: strings are skipped, but only within one line, so an
// apostrophe in words on the screen does not throw the count off.
function braceEnd(text, i) {
  let depth = 0;
  for (let j = i; j < text.length; j += 1) {
    const c = text[j];
    if (c === '"' || c === "'" || c === '`') {
      const lineEnd = c === '`' ? text.length : (text.indexOf('\n', j) === -1 ? text.length : text.indexOf('\n', j));
      let k = j + 1;
      while (k < lineEnd && text[k] !== c) k += text[k] === '\\' ? 2 : 1;
      if (k < lineEnd) j = k;
    } else if (c === '{') {
      depth += 1;
    } else if (c === '}') {
      depth -= 1;
      if (depth === 0) return j;
    }
  }
  return text.length - 1;
}

function lineAt(text, index) {
  return text.slice(0, index).split('\n').length;
}

// tags(text, 'TextInput'): every <TextInput ...> in the text, as { name, props, line, body }. props maps each
// prop to its value as written: "decimal-pad" for keyboardType="decimal-pad" or keyboardType={'decimal-pad'},
// the code inside the braces for anything else, and 'true' for a prop with no value. body is what sits
// between <TextInput> and </TextInput> (empty for <TextInput />).
function tags(text, name) {
  const found = [];
  const re = new RegExp(`<${name.replace(/\./g, '\\.')}(?=[\\s/>])`, 'g');
  for (let m = re.exec(text); m; m = re.exec(text)) {
    const props = {};
    let i = m.index + m[0].length;
    let closed = false;
    while (i < text.length) {
      while (/\s/.test(text[i])) i += 1;
      if (text[i] === '/' && text[i + 1] === '>') {
        closed = true;
        i += 2;
        break;
      }
      if (text[i] === '>') {
        i += 1;
        break;
      }
      if (text[i] === '{') {
        const end = braceEnd(text, i);
        props['...'] = text.slice(i + 1, end).trim();
        i = end + 1;
        continue;
      }
      const key = /^[A-Za-z_$][\w$.:-]*/.exec(text.slice(i, i + 80));
      if (!key) {
        i += 1;
        continue;
      }
      i += key[0].length;
      while (/\s/.test(text[i])) i += 1;
      if (text[i] !== '=') {
        props[key[0]] = 'true';
        continue;
      }
      i += 1;
      while (/\s/.test(text[i])) i += 1;
      if (text[i] === '"' || text[i] === "'") {
        const end = text.indexOf(text[i], i + 1);
        props[key[0]] = text.slice(i + 1, end);
        i = end + 1;
      } else if (text[i] === '{') {
        const end = braceEnd(text, i);
        const inner = text.slice(i + 1, end).trim();
        const lone = /^(['"])([^'"]*)\1$/.exec(inner);
        props[key[0]] = lone ? lone[2] : inner;
        i = end + 1;
      }
    }
    let body = '';
    if (!closed) {
      const open = new RegExp(`<${name.replace(/\./g, '\\.')}(?=[\\s>])`, 'g');
      const shut = new RegExp(`</${name.replace(/\./g, '\\.')}\\s*>`, 'g');
      let depth = 1;
      let at = i;
      for (;;) {
        open.lastIndex = at;
        shut.lastIndex = at;
        const o = open.exec(text);
        const s = shut.exec(text);
        if (!s) {
          at = text.length;
          break;
        }
        if (o && o.index < s.index) {
          const selfClose = text.slice(o.index, text.indexOf('>', o.index) + 1).endsWith('/>');
          if (!selfClose) depth += 1;
          at = o.index + 1;
        } else {
          depth -= 1;
          at = s.index;
          if (depth === 0) break;
          at = s.index + 1;
        }
      }
      body = text.slice(i, at);
    }
    found.push({ name, props, line: lineAt(text, m.index), body });
  }
  return found;
}

// uses(text, 'useState'): true when the name is called, as in
// useState( or useState<...>(.
function uses(text, name) {
  return new RegExp(`\\b${name.replace(/\./g, '\\.')}\\s*\\(`).test(text);
}

// importsFrom(text, 'react-native'): the names a file imports from a package, as a list.
function importsFrom(text, from) {
  const names = [];
  const re = new RegExp(`import\\s+((?:(?!\\bimport\\b)[\\s\\S])*?)\\s+from\\s+['"]${from.replace(/[/.]/g, '\\$&')}['"]`, 'g');
  for (const m of text.matchAll(re)) {
    const part = m[1];
    const braces = /\{([\s\S]*?)\}/.exec(part);
    if (braces) names.push(...braces[1].split(',').map((n) => n.trim().split(/\s+as\s+/)[0]).filter(Boolean));
    const lead = part.replace(/\{[\s\S]*?\}/, '').replace(/,/g, ' ').trim();
    if (lead) names.push(lead.replace(/^\*\s+as\s+/, ''));
  }
  return names;
}

// appConfig(): the "expo" part of app.json. packageJson(): package.json, read as JSON.
function readJson(file) {
  const text = fileText(file);
  try {
    return JSON.parse(text);
  } catch (err) {
    return fail(`${file} is not valid JSON: ${err.message}. Look for a missing comma or quote near there`);
  }
}

function appConfig() {
  const json = readJson('app.json');
  ok(json && typeof json.expo === 'object', 'app.json has no "expo": { ... } part');
  return json.expo;
}

function packageJson() {
  return readJson('package.json');
}

// pngSize('assets/icon.png'): { width, height } from the picture's header, or a FAIL if it is not a PNG.
function pngSize(file) {
  const full = path.join(HERE, file);
  if (!existsSync(full)) fail(`${file} is missing`);
  const head = readFileSync(full).subarray(0, 24);
  ok(head.length === 24 && head.readUInt32BE(0) === 0x89504e47 && head.toString('latin1', 12, 16) === 'IHDR',
    `${file} is not a PNG picture (an app icon must be a .png file)`);
  return { width: head.readUInt32BE(16), height: head.readUInt32BE(20) };
}

// ---------------------------------------------------------------- the supervisor (the first thread)
// The checks run in a second thread, so a loop that never ends can be stopped after SECONDS and the
// checks after it still run.
function runFrom(from) {
  return new Promise((resolve) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: { from }, stdout: true, stderr: true });
    let total = 0;
    let passed = 0;
    let current = null;
    let logs = [];
    let timer = null;
    let settled = false;
    const finish = (stoppedAt) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      worker.terminate();
      resolve({ total, passed, stoppedAt });
    };
    const report = (good, name, detail) => {
      console.log(`  ${good ? 'PASS' : 'FAIL'}  ${name}`);
      if (detail) for (const line of detail.split('\n')) console.log(`        ${line}`);
      for (const line of logs.slice(0, 5)) console.log(`        console.log in your code: ${line}`);
      if (logs.length > 5) console.log(`        (and ${logs.length - 5} more console.log lines)`);
      logs = [];
    };
    worker.stdout.on('data', (d) => process.stdout.write(d));
    worker.stderr.on('data', (d) => process.stdout.write(d));
    worker.on('message', (m) => {
      if (m.type === 'total') total = m.n;
      if (m.type === 'log') logs.push(m.text);
      if (m.type === 'done') finish(null);
      if (m.type === 'fatal') {
        console.log(m.text);
        finish(null);
      }
      if (m.type === 'start') {
        current = m;
        clearTimeout(timer);
        timer = setTimeout(() => {
          report(false, m.name, `still running after ${SECONDS} seconds: look for a loop that never ends`);
          finish(m.i);
        }, SECONDS * 1000);
      }
      if (m.type === 'result') {
        clearTimeout(timer);
        current = null;
        if (m.ok) passed += 1;
        report(m.ok, m.name, m.detail);
      }
    });
    worker.on('error', (err) => {
      if (settled) return;
      if (current) {
        report(false, current.name, describe(err));
        finish(current.i);
      } else {
        console.log(describe(err));
        finish(null);
      }
    });
    worker.on('exit', () => {
      if (current && !settled) {
        report(false, current.name, 'it waited for something that never happened (a Promise that never settles?)');
        finish(current.i);
      } else {
        finish(null);
      }
    });
  });
}

if (isMainThread) {
  console.log('Checking your app\n');
  let from = 0;
  let total = 0;
  let passed = 0;
  for (;;) {
    const r = await runFrom(from);
    total = Math.max(total, r.total);
    passed += r.passed;
    if (r.stoppedAt === null) break;
    from = r.stoppedAt + 1;
  }
  if (total > 0) console.log(`\n${passed} of ${total} checks passed.`);
  process.exit(total > 0 && passed === total ? 0 : 1);
}

// ---------------------------------------------------------------- the checks (the second thread)
// Your app's .js files use import and export, as Expo reads them, and leave out ".js" in their imports:
// these two small rules let Node.js load them the same way.
const HOOKS = `
export async function resolve(specifier, context, nextResolve) {
  try {
    return await nextResolve(specifier, context);
  } catch (err) {
    if (!/^[.][.]?[/]/.test(specifier)) throw err;
    const [bare, query] = specifier.split('?');
    for (const ending of ['.js', '/index.js']) {
      try {
        return await nextResolve(bare + ending + (query ? '?' + query : ''), context);
      } catch {}
    }
    throw err;
  }
}
export async function load(url, context, nextLoad) {
  if (url.startsWith('file:') && /[.]js([?]|$)/.test(url) && !url.includes('/node_modules/')) {
    return nextLoad(url, { ...context, format: 'module' });
  }
  return nextLoad(url, context);
}`;
register(`data:text/javascript,${encodeURIComponent(HOOKS)}`);

for (const level of ['log', 'info', 'warn', 'error', 'debug']) {
  console[level] = (...args) => parentPort.postMessage({
    type: 'log', text: args.map((a) => (typeof a === 'string' ? a : show(a))).join(' ').slice(0, 300),
  });
}

const PACKAGES = ['@react-native-async-storage/async-storage', '@react-navigation/native',
  '@react-navigation/native-stack', 'react-native-screens', 'react-native-safe-area-context'];
const KEY = 'daily-ticks:habits';
const HABITS = [
  { id: 'h1', name: 'Drink 8 glasses of water', done: ['2026-12-06', '2026-12-07'] },
  { id: 'h2', name: 'Read 10 pages', done: [] },
];

// A storage like the phone's, but slow: it keeps a value only when its Promise finishes, 20 ms later. A
// function that does not wait (await) for it ends before the value is there.
function slowStorage(start = {}) {
  const data = new Map(Object.entries(start));
  const later = (fn) => new Promise((resolve) => setTimeout(() => resolve(fn()), 20));
  return {
    data,
    getItem: (k) => later(() => (data.has(k) ? data.get(k) : null)),
    setItem: (k, v) => later(() => { data.set(k, String(v)); }),
    removeItem: (k) => later(() => { data.delete(k); }),
  };
}

// ---------------------------------------------------------------- your project
check('This is an Expo project, with AsyncStorage and the navigation packages installed', () => {
  const deps = { ...packageJson().dependencies };
  for (const name of ['expo', 'react', 'react-native']) {
    ok(deps[name], `package.json does not list ${name}: run node check.mjs in the folder that `
      + 'create-expo-app made, after copying the kit into it');
  }
  const missing = PACKAGES.filter((name) => !deps[name]);
  ok(!missing.length, `not installed yet: ${missing.join(', ')}. Run: npx expo install ${PACKAGES.join(' ')}`);
});

check('The app\'s files are the kit\'s, with storage.js and the Settings screen', () => {
  ok(/from\s+['"]\.\/src\/HabitsContext['"]/.test(code('App.js')),
    'App.js does not import ./src/HabitsContext: copy App.js from the kit over the one create-expo-app made');
  for (const file of ['src/logic/storage.js', 'src/logic/habits.js', 'src/screens/SettingsScreen.js',
    'src/screens/HabitListScreen.js', 'src/screens/HabitScreen.js', 'src/components/HabitRow.js']) {
    ok(fileExists(file), `${file} is missing: copy the src folder from the kit`);
  }
});

check('The habits, streaks and the summary from before still work (done for you)', async () => {
  const { streak, toggleDone } = await load('./src/logic/habits.js');
  const { savedSummary, KEY: key } = await load('./src/logic/storage.js');
  expect(streak({ done: ['2026-12-06', '2026-12-07'] }, '2026-12-08'), 2, 'streak');
  expect(toggleDone(HABITS, 'h2', '2026-12-08')[1].done, ['2026-12-08'], 'toggleDone');
  expect(savedSummary(HABITS), '2 habits and 2 ticks', 'savedSummary');
  expect(key, KEY, 'KEY');
});

// ---------------------------------------------------------------- src/logic/storage.js
check('toSaved writes JSON text with the version and the habits (TODO 1)', async () => {
  const { toSaved } = await load('./src/logic/storage.js');
  const text = toSaved(HABITS);
  ok(typeof text === 'string', `toSaved should give back text (JSON.stringify), not ${show(text)}`);
  expect(JSON.parse(text), { version: 1, habits: HABITS }, 'JSON.parse(toSaved(habits))');
});

check('fromSaved: nothing saved yet (null) is the first launch (TODO 1)', async () => {
  const { fromSaved } = await load('./src/logic/storage.js');
  expect(fromSaved(null), { habits: [], status: 'first' }, 'fromSaved(null)');
});

check('fromSaved reads back what toSaved wrote (TODO 1)', async () => {
  const { fromSaved, toSaved } = await load('./src/logic/storage.js');
  expect(fromSaved(toSaved(HABITS)), { habits: HABITS, status: 'loaded' }, 'fromSaved(toSaved(habits))');
  expect(fromSaved(toSaved([])), { habits: [], status: 'loaded' }, 'fromSaved(toSaved([]))');
});

check('fromSaved never throws: broken text is "damaged", and the app still opens (TODO 1)', async () => {
  const { fromSaved } = await load('./src/logic/storage.js');
  const tries = [['{"version": 1, "habits": [', 'text cut off half way'], ['hello', 'text that is not JSON'],
    ['', 'empty text']];
  for (const [text, what] of tries) {
    let got;
    try {
      got = fromSaved(text);
    } catch (err) {
      if (isTodo(err)) throw err;
      fail(`fromSaved threw ${err.name} for ${what}: call JSON.parse inside try, and give back the damaged answer in catch`);
    }
    expect(got, { habits: [], status: 'damaged' }, `fromSaved for ${what}`);
  }
});

check('fromSaved turns down another version, or habits that are not a list (TODO 1)', async () => {
  const { fromSaved } = await load('./src/logic/storage.js');
  const damaged = { habits: [], status: 'damaged' };
  expect(fromSaved('{"version": 2, "habits": []}'), damaged, 'version 2');
  expect(fromSaved('{"habits": []}'), damaged, 'no version');
  expect(fromSaved('{"version": 1, "habits": "Walk"}'), damaged, 'habits that is text, not a list');
  expect(fromSaved('null'), damaged, "the text 'null'");
});

check('fromSaved keeps only whole habits: an id, a name and a list of days (TODO 1)', async () => {
  const { fromSaved } = await load('./src/logic/storage.js');
  const text = JSON.stringify({ version: 1, habits: [HABITS[0], { id: 'x', name: 'No days' }, { name: 'No id', done: [] },
    { id: 'y', name: 'Bad day', done: ['yesterday'] }, HABITS[1]] });
  expect(fromSaved(text), { habits: HABITS, status: 'loaded' }, 'fromSaved for a list with three broken habits');
});

check('loadHabits reads the key with getItem and gives back what fromSaved makes of it (TODO 2)', async () => {
  const { loadHabits } = await load('./src/logic/storage.js');
  const saved = slowStorage({ [KEY]: JSON.stringify({ version: 1, habits: HABITS }) });
  const got = loadHabits(saved);
  ok(got && typeof got.then === 'function', 'loadHabits should be an async function, so it gives back a Promise');
  expect(await got, { habits: HABITS, status: 'loaded' }, 'await loadHabits(storage) with two habits saved');
  expect(await loadHabits(slowStorage()), { habits: [], status: 'first' }, 'await loadHabits(storage) with nothing saved');
});

check('loadHabits gives back "damaged" when the storage itself fails, instead of an error (TODO 2)', async () => {
  const { loadHabits } = await load('./src/logic/storage.js');
  const broken = { getItem: () => Promise.reject(new Error('the storage is full')) };
  let got;
  try {
    got = await loadHabits(broken);
  } catch (err) {
    if (isTodo(err)) throw err;
    fail(`loadHabits passed on the storage's error (${err.message}): put the await inside try, and give back `
      + '{ habits: [], status: \'damaged\' } in catch');
  }
  expect(got, { habits: [], status: 'damaged' }, 'loadHabits when getItem fails');
});

check('saveHabits saves under the key, and waits until the storage has it (TODO 3)', async () => {
  const { saveHabits, fromSaved } = await load('./src/logic/storage.js');
  const storage = slowStorage();
  await saveHabits(storage, HABITS);
  ok(storage.data.has(KEY), 'after await saveHabits(...), nothing was saved yet: await storage.setItem(...) inside '
    + 'saveHabits, so that it ends only when the storage has finished');
  expect(fromSaved(storage.data.get(KEY)), { habits: HABITS, status: 'loaded' }, 'what saveHabits saved, read back');
});

check('saveHabits saves an empty list as nothing, so the next launch is a first launch (TODO 3)', async () => {
  const { saveHabits } = await load('./src/logic/storage.js');
  const storage = slowStorage({ [KEY]: JSON.stringify({ version: 1, habits: HABITS }), other: 'kept' });
  await saveHabits(storage, []);
  ok(!storage.data.has(KEY), 'after saveHabits(storage, []), the key is still there: use await storage.removeItem(KEY)');
  ok(storage.data.get('other') === 'kept', 'saveHabits removed another key: remove only KEY');
});

// ---------------------------------------------------------------- src/HabitsContext.js
check('HabitsContext uses AsyncStorage, the phone\'s storage (done for you)', () => {
  const ctx = code('src/HabitsContext.js');
  ok(importsFrom(ctx, '@react-native-async-storage/async-storage').includes('AsyncStorage'),
    'keep: import AsyncStorage from \'@react-native-async-storage/async-storage\';');
});

check('The app keeps ready and status in state, starting as false and \'loading\' (TODO 4)', () => {
  const ctx = code('src/HabitsContext.js');
  ok(/\[\s*ready\s*,\s*setReady\s*\]\s*=\s*useState\(\s*false\s*\)/.test(ctx), 'expected const [ready, setReady] = useState(false);');
  ok(/\[\s*status\s*,\s*setStatus\s*\]\s*=\s*useState\(\s*['"]loading['"]\s*\)/.test(ctx),
    "expected const [status, setStatus] = useState('loading');");
  ok(!/const\s+ready\s*=\s*true/.test(ctx), 'remove the stand-in lines (const ready = true; ...)');
});

check('The saved habits are loaded once, when the app starts: useEffect with an empty array (TODO 4)', () => {
  const ctx = code('src/HabitsContext.js');
  const effect = [...ctx.matchAll(/useEffect\(/g)].map((m) => ctx.slice(m.index, braceEnd(ctx, ctx.indexOf('{', m.index)) + 40))
    .find((text) => /loadHabits\(/.test(text));
  ok(effect, 'call loadHabits(AsyncStorage) inside a useEffect');
  ok(/loadHabits\(\s*AsyncStorage\s*\)/.test(effect), 'pass AsyncStorage to loadHabits');
  ok(/\}\s*,\s*\[\s*\]\s*\)/.test(effect), 'give that useEffect an empty array, [], so it runs only once');
  for (const set of ['setHabits', 'setStatus', 'setReady']) {
    ok(new RegExp(`${set}\\(`).test(effect), `with what loadHabits gives back, call ${set}(...)`);
  }
});

check('Every change is saved, but only once the habits are loaded (TODO 5)', () => {
  const ctx = code('src/HabitsContext.js');
  const at = ctx.search(/saveHabits\(\s*AsyncStorage\s*,\s*habits\s*\)/);
  ok(at !== -1, 'call saveHabits(AsyncStorage, habits) in a useEffect');
  const start = ctx.lastIndexOf('useEffect(', at);
  ok(start !== -1, 'call saveHabits inside a useEffect');
  const effect = ctx.slice(start, braceEnd(ctx, ctx.indexOf('{', start)) + 40);
  ok(/\[\s*(habits\s*,\s*ready|ready\s*,\s*habits)\s*\]/.test(effect),
    'give that useEffect the array [habits, ready], so it runs after every change');
  ok(/if\s*\(\s*!\s*ready\s*\)\s*return|if\s*\(\s*ready\s*\)/.test(effect),
    'save only when ready is true: if (!ready) return; before saveHabits');
});

// ---------------------------------------------------------------- the screens
check('While the habits load, the list screen shows a spinner and says so (TODO 6)', () => {
  const screen = code('src/screens/HabitListScreen.js');
  const at = screen.search(/if\s*\(\s*!\s*ready\s*\)/);
  ok(at !== -1, 'add if (!ready) { return ( ... ); } to the list screen');
  const block = screen.slice(at, braceEnd(screen, screen.indexOf('{', at)));
  ok(tags(block, 'ActivityIndicator').length, 'show an <ActivityIndicator /> while the habits load');
  ok(/<Text[\s\S]*?>\s*[A-Za-z]/.test(block), 'and a few words in a Text, such as "Loading your habits"');
});

check('On the first launch, the empty list shows the welcome card (TODO 6)', () => {
  const screen = code('src/screens/HabitListScreen.js');
  ok(/status\s*===\s*['"]first['"]/.test(screen), "show the welcome when status === 'first'");
  ok(/<Welcome[^>]*onExamples=\{\s*addExamples\s*\}/.test(screen), 'draw <Welcome onExamples={addExamples} />');
  const list = tags(screen, 'FlatList')[0];
  ok(list && list.props.ListEmptyComponent, 'keep the FlatList with its ListEmptyComponent');
});

check('Delete all habits asks first: Alert.alert with a title, a message and two buttons (TODO 7)', () => {
  const screen = code('src/screens/SettingsScreen.js');
  const at = screen.search(/Alert\.alert\(/);
  ok(at !== -1, 'call Alert.alert(...) in askToDelete');
  const call = screen.slice(at, at + 900);
  ok(/Alert\.alert\(\s*(['"`])[^'"`]+\1\s*,\s*(['"`])[^'"`]{10,}\2/.test(call),
    'give Alert.alert a title and a message that says what will be deleted');
  ok(/text\s*:\s*['"]Cancel['"]\s*,\s*style\s*:\s*['"]cancel['"]/.test(call), "add { text: 'Cancel', style: 'cancel' }");
  ok(/text\s*:\s*['"]Delete['"]\s*,\s*style\s*:\s*['"]destructive['"]/.test(call),
    "add { text: 'Delete', style: 'destructive', onPress: ... }");
  ok(call.search(/['"]Cancel['"]/) < call.search(/['"]Delete['"]/), 'put Cancel first and Delete second');
});

check('Only the Delete button deletes: its onPress awaits clear(), then goes back (TODO 7)', () => {
  const screen = code('src/screens/SettingsScreen.js');
  const call = screen.slice(screen.search(/Alert\.alert\(/));
  const del = call.slice(call.search(/['"]Delete['"]/));
  ok(/onPress\s*:\s*async/.test(del) && /await\s+clear\(\s*\)/.test(del), 'the Delete button: onPress: async () => { await clear(); ... }');
  ok(/navigation\.goBack\(\)/.test(del), 'then go back to the list: navigation.goBack()');
  const outside = screen.slice(0, screen.search(/Alert\.alert\(/));
  ok(!/clear\(\s*\)/.test(outside.slice(outside.search(/function\s+askToDelete/))), 'call clear() only in the Delete button, after the question');
});

check('The list has a Settings button in its header, and the stack a Settings screen (TODO 8)', () => {
  const app = code('App.js');
  const screens = tags(app, 'Stack.Screen');
  const list = screens.find((s) => s.props.name === 'Habits');
  ok(list, 'keep <Stack.Screen name="Habits" ... />');
  ok(/headerRight/.test(list.props.options || ''), 'give the Habits screen options with headerRight: () => <HeaderButton ... />');
  ok(/navigate\(\s*['"]Settings['"]\s*\)/.test(list.props.options || ''), "the button should navigate('Settings')");
  const settings = screens.find((s) => s.props.name === 'Settings');
  ok(settings && settings.props.component === 'SettingsScreen', 'add <Stack.Screen name="Settings" component={SettingsScreen} ... />');
});

parentPort.postMessage({ type: 'total', n: CHECKS.length });
for (let i = workerData.from; i < CHECKS.length; i += 1) {
  const { name, fn } = CHECKS[i];
  parentPort.postMessage({ type: 'start', i, name });
  let detail = null;
  try {
    await fn();
  } catch (err) {
    detail = describe(err);
  }
  parentPort.postMessage({ type: 'result', i, name, ok: detail === null, detail });
}
parentPort.postMessage({ type: 'done' });
