// Daily Ticks: a list of habits to tick each day, a screen for each habit, and a Settings
// screen. The habits are saved on the phone, so they are still there when the app opens again.
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import { Pressable, StyleSheet, Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { HabitsProvider } from './src/HabitsContext';
import HabitListScreen from './src/screens/HabitListScreen';
import HabitScreen from './src/screens/HabitScreen';
import SettingsScreen from './src/screens/SettingsScreen';

const Stack = createNativeStackNavigator();

const screenOptions = {
  headerStyle: { backgroundColor: '#ffffff' },
  headerTintColor: '#1b2330',
  contentStyle: { backgroundColor: '#eef1f5' },
};

// A word in the header that can be pressed, such as Settings.
function HeaderButton({ label, onPress }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" hitSlop={10}
      style={({ pressed }) => [styles.headerButton, pressed && styles.pressed]}>
      <Text style={styles.headerText}>{label}</Text>
    </Pressable>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <HabitsProvider>
        <NavigationContainer>
          <Stack.Navigator initialRouteName="Habits" screenOptions={screenOptions}>
            <Stack.Screen
              name="Habits"
              component={HabitListScreen}
              options={({ navigation }) => ({
                title: 'Daily Ticks',
                headerRight: () => <HeaderButton label="Settings" onPress={() => navigation.navigate('Settings')} />,
              })}
            />
            <Stack.Screen name="Habit" component={HabitScreen} options={{ title: 'Habit' }} />
            <Stack.Screen name="Settings" component={SettingsScreen} options={{ title: 'Settings' }} />
          </Stack.Navigator>
        </NavigationContainer>
      </HabitsProvider>
      <StatusBar style="dark" />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  headerButton: { minHeight: 40, paddingHorizontal: 4, justifyContent: 'center' },
  pressed: { opacity: 0.6 },
  headerText: { fontSize: 16, fontWeight: '600', color: '#1d7a46' },
});
