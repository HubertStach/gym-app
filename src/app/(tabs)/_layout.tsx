import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Tabs } from 'expo-router';

import { pl } from '@/i18n/pl';
import { useTheme } from '@/ui';

// shortcut: only tabs whose screens exist; Plany/Kalendarz/Analityka join in T3.2/T6.3/T7.2.
export default function TabLayout() {
  const { colors } = useTheme();
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border },
        headerStyle: { backgroundColor: colors.surface },
        headerTintColor: colors.text,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: pl.tabs.today,
          tabBarIcon: ({ focused, size }) => (
            <MaterialCommunityIcons
              name="calendar-today"
              color={focused ? colors.primary : colors.textMuted}
              size={size}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: pl.tabs.profile,
          tabBarIcon: ({ focused, size }) => (
            <MaterialCommunityIcons
              name="account"
              color={focused ? colors.primary : colors.textMuted}
              size={size}
            />
          ),
        }}
      />
    </Tabs>
  );
}
