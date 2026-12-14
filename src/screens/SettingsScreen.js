// The third screen: what Daily Ticks keeps on the phone, and a way to delete all of it.
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useHabits } from '../HabitsContext';
import { savedSummary } from '../logic/storage';

export default function SettingsScreen({ navigation }) {
  const { habits, clear } = useHabits();

  function askToDelete() {
    Alert.alert(
      'Delete all habits?',
      'This deletes every habit and every tick on this phone. It cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await clear();
            navigation.goBack();
          },
        },
      ],
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['bottom', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.page}>
        <View style={styles.card}>
          <Text style={styles.title} accessibilityRole="header">Your data</Text>
          <Text style={styles.text}>
            Daily Ticks keeps your habits on this phone only, with AsyncStorage. They stay when you close the
            app or turn the phone off, and go when you delete the app.
          </Text>
          <Text style={styles.summary}>Saved now: {savedSummary(habits)}.</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.title} accessibilityRole="header">Start again</Text>
          <Text style={styles.text}>Delete every habit and every tick, and start as on the first day.</Text>
          <Pressable onPress={askToDelete} accessibilityRole="button" disabled={habits.length === 0}
            style={({ pressed }) => [styles.danger, habits.length === 0 && styles.off, pressed && styles.pressed]}>
            <Text style={styles.dangerText}>Delete all habits</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  page: { padding: 16, gap: 14 },
  card: { padding: 16, gap: 10, borderRadius: 16, backgroundColor: '#ffffff' },
  title: { fontSize: 18, fontWeight: '700', color: '#1b2330' },
  text: { fontSize: 15, lineHeight: 22, color: '#3a4350' },
  summary: { fontSize: 15, fontWeight: '600', color: '#1b2330' },
  danger: {
    minHeight: 48, paddingHorizontal: 18, borderRadius: 12, alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#b3261e',
  },
  off: { opacity: 0.4 },
  pressed: { opacity: 0.7 },
  dangerText: { fontSize: 16, fontWeight: '700', color: '#ffffff' },
});
