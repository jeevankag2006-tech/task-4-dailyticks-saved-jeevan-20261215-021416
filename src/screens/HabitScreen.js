// The second screen: one habit. React Navigation gives it route, whose params are what the list screen sent
// with navigate(), and navigation, to change the header or go back.
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useHabits } from '../HabitsContext';
import { MAX_NAME, bestStreak, isDone, lastDays, streak } from '../logic/habits';
import { orTodo } from '../todo';

export default function HabitScreen({ route, navigation }) {
  const { habits, today, rename, toggle } = useHabits();
  const habitId = route.params?.habitId;
  const habit = habits.find((h) => h.id === habitId);
  const name = habit ? habit.name : '';

  useEffect(() => {
    if (name) navigation.setOptions({ title: name });
  }, [navigation, name]);

  const [text, setText] = useState(name);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  function save() {
    const problem = rename(habit.id, text);
    setError(problem);
    setSaved(!problem);
  }

  if (!habit) {
    return (
      <View style={styles.gone}>
        <Text style={styles.goneText}>This habit is not in your list any more.</Text>
        <Pressable onPress={() => navigation.goBack()} accessibilityRole="button"
          style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
          <Text style={styles.buttonText}>Back to the list</Text>
        </Pressable>
      </View>
    );
  }

  const done = today ? isDone(habit, today) : false;
  const count = today ? orTodo(streak, habit, today) : 0;
  const week = today ? lastDays(habit, today, 7) : [];

  return (
    <SafeAreaView style={styles.safe} edges={['bottom', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
        <Pressable
          onPress={() => toggle(habit.id)}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: done }}
          style={({ pressed }) => [styles.today, done && styles.todayDone, pressed && styles.pressed]}
        >
          <Text style={[styles.todayText, done && styles.todayTextDone]}>
            {done ? 'Done for today' : 'Mark as done for today'}
          </Text>
          <Text style={[styles.todayHint, done && styles.todayTextDone]}>
            {done ? 'Tap again to undo' : 'One tap, once a day'}
          </Text>
        </Pressable>

        <View style={styles.stats}>
          <Stat label="Streak" value={typeof count === 'number' ? days(count) : count.todo} />
          <Stat label="Best streak" value={days(bestStreak(habit))} />
          <Stat label="Ticked in all" value={days(habit.done.length)} />
        </View>

        <View style={styles.card}>
          <Text style={styles.label}>The last 7 days</Text>
          <View style={styles.week}
            accessible
            accessibilityLabel={`Last 7 days: ${week.filter((d) => d.done).length} of 7 ticked`}>
            {week.map((d) => (
              <View key={d.day} style={styles.day}>
                <View style={[styles.dot, d.done && styles.dotDone]} />
                <Text style={[styles.dayName, d.day === today && styles.dayToday]}>{d.name}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.label}>Name</Text>
          <TextInput
            value={text}
            onChangeText={(words) => { setText(words); setSaved(false); }}
            onSubmitEditing={save}
            maxLength={MAX_NAME + 10}
            returnKeyType="done"
            accessibilityLabel="Habit name"
            style={[styles.input, error ? styles.inputError : null]}
          />
          {error ? <Text style={styles.error} accessibilityLiveRegion="polite">{error}</Text> : null}
          {saved ? <Text style={styles.saved} accessibilityLiveRegion="polite">Saved.</Text> : null}
          <Pressable onPress={save} accessibilityRole="button"
            style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
            <Text style={styles.buttonText}>Save the name</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

// days(1) is '1 day', and days(6) is '6 days'.
function days(n) {
  return n === 1 ? '1 day' : `${n} days`;
}

function Stat({ label, value }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  page: { padding: 16, gap: 14 },
  pressed: { opacity: 0.7 },
  today: {
    padding: 18, gap: 4, borderRadius: 16, borderWidth: 2, borderColor: '#1d7a46', backgroundColor: '#ffffff',
  },
  todayDone: { backgroundColor: '#1d7a46' },
  todayText: { fontSize: 19, fontWeight: '700', color: '#1d7a46' },
  todayHint: { fontSize: 14, color: '#3d6b52' },
  todayTextDone: { color: '#ffffff' },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  stat: { flexGrow: 1, flexBasis: 90, padding: 12, gap: 2, borderRadius: 14, backgroundColor: '#ffffff' },
  statLabel: { fontSize: 13, color: '#5d6675' },
  statValue: { fontSize: 15, fontWeight: '700', color: '#1b2330' },
  card: { padding: 16, gap: 10, borderRadius: 16, backgroundColor: '#ffffff' },
  label: { fontSize: 15, fontWeight: '600', color: '#26302b' },
  week: { flexDirection: 'row', justifyContent: 'space-between' },
  day: { alignItems: 'center', gap: 6 },
  dot: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: '#b9c1cc' },
  dotDone: { backgroundColor: '#1d7a46', borderColor: '#1d7a46' },
  dayName: { fontSize: 12, color: '#5d6675' },
  dayToday: { fontWeight: '700', color: '#1b2330' },
  input: {
    minHeight: 48, paddingHorizontal: 14, fontSize: 16, color: '#1b2330', backgroundColor: '#ffffff',
    borderWidth: 1, borderColor: '#c5ccd6', borderRadius: 12,
  },
  inputError: { borderColor: '#b3261e' },
  error: { fontSize: 14, color: '#b3261e' },
  saved: { fontSize: 14, color: '#1d7a46' },
  button: {
    minHeight: 48, paddingHorizontal: 18, borderRadius: 12, alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#1d7a46',
  },
  buttonText: { fontSize: 16, fontWeight: '700', color: '#ffffff' },
  gone: { flex: 1, padding: 24, gap: 16, alignItems: 'center', justifyContent: 'center' },
  goneText: { fontSize: 17, textAlign: 'center', color: '#1b2330' },
});
