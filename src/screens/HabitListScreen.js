// The first screen: every habit, each with its streak and a tick for today, and a box to add a new one.
// New in task 4: a spinner while the saved habits load, and a welcome on the first launch.
import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import HabitRow from '../components/HabitRow';
import { useHabits } from '../HabitsContext';
import { MAX_NAME } from '../logic/habits';

export default function HabitListScreen() {
  const { habits, note, add, ready, status, addExamples } = useHabits();
  const [name, setName] = useState('');
  const [error, setError] = useState('');

  function addOne() {
    const problem = add(name);
    setError(problem);
    if (!problem) setName('');
  }

  // The box to add a habit sits above the list, as its header. It is a value made here, not a component
  // made here, so the box keeps the keyboard while you type.
  const header = (
    <View style={styles.addBox}>
      <Text style={styles.label}>New habit</Text>
      <View style={styles.addRow}>
        <TextInput
          value={name}
          onChangeText={setName}
          onSubmitEditing={addOne}
          placeholder="For example: Stretch"
          maxLength={MAX_NAME + 10}
          returnKeyType="done"
          accessibilityLabel="New habit"
          style={[styles.input, error ? styles.inputError : null]}
        />
        <Pressable onPress={addOne} accessibilityRole="button"
          style={({ pressed }) => [styles.addButton, pressed && styles.pressed]}>
          <Text style={styles.addText}>Add</Text>
        </Pressable>
      </View>
      {error ? <Text style={styles.error} accessibilityLiveRegion="polite">{error}</Text> : null}
      {note ? <Text style={styles.note}>{note}</Text> : null}
    </View>
  );

  if (!ready) {
    return (
      <View style={styles.loading} accessibilityLiveRegion="polite">
        <ActivityIndicator size="large" color="#1d7a46" />
        <Text style={styles.loadingText}>Loading your habits</Text>
      </View>
    );
  }

  // An empty list says something different on the first launch: a welcome, and three examples to start with.
  const empty = status === 'first'
    ? <Welcome onExamples={addExamples} />
    : <Text style={styles.empty}>No habits yet. Add one above: something small you can do every day.</Text>;

  return (
    <SafeAreaView style={styles.safe} edges={['bottom', 'left', 'right']}>
      <FlatList
        data={habits}
        keyExtractor={(habit) => habit.id}
        renderItem={({ item }) => <HabitRow habit={item} />}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
      />
    </SafeAreaView>
  );
}

// The card for the first launch. Done for you.
function Welcome({ onExamples }) {
  return (
    <View style={styles.welcome}>
      <Text style={styles.welcomeTitle} accessibilityRole="header">Welcome to Daily Ticks</Text>
      <Text style={styles.welcomeText}>
        Add a habit above: something small you can do every day. Tick it each day you do it, and watch the
        streak grow. Your habits stay on this phone.
      </Text>
      <Pressable onPress={onExamples} accessibilityRole="button"
        style={({ pressed }) => [styles.exampleButton, pressed && styles.pressed]}>
        <Text style={styles.exampleText}>Start with three examples</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14 },
  loadingText: { fontSize: 16, color: '#5d6675' },
  welcome: { padding: 18, gap: 10, borderRadius: 16, backgroundColor: '#ffffff' },
  welcomeTitle: { fontSize: 20, fontWeight: '700', color: '#1b2330' },
  welcomeText: { fontSize: 15, lineHeight: 22, color: '#3a4350' },
  exampleButton: {
    alignSelf: 'flex-start', minHeight: 44, paddingHorizontal: 16, borderRadius: 12, justifyContent: 'center',
    borderWidth: 2, borderColor: '#1d7a46',
  },
  exampleText: { fontSize: 15, fontWeight: '700', color: '#1d7a46' },
  list: { padding: 16, gap: 10 },
  addBox: { gap: 8, marginBottom: 8 },
  label: { fontSize: 15, fontWeight: '600', color: '#26302b' },
  addRow: { flexDirection: 'row', gap: 10 },
  input: {
    flex: 1, minHeight: 48, paddingHorizontal: 14, fontSize: 16, color: '#1b2330', backgroundColor: '#ffffff',
    borderWidth: 1, borderColor: '#c5ccd6', borderRadius: 12,
  },
  inputError: { borderColor: '#b3261e' },
  addButton: {
    minHeight: 48, paddingHorizontal: 20, borderRadius: 12, alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#1d7a46',
  },
  pressed: { opacity: 0.7 },
  addText: { fontSize: 16, fontWeight: '700', color: '#ffffff' },
  error: { fontSize: 14, color: '#b3261e' },
  note: {
    padding: 10, fontSize: 14, color: '#5c4400', backgroundColor: '#fff3c4', borderRadius: 10, overflow: 'hidden',
  },
  empty: { paddingVertical: 24, fontSize: 15, textAlign: 'center', color: '#5d6675' },
});
