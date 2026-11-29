import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router, Tabs } from 'expo-router';

import { pl } from '@/i18n/pl';
import { IconButton, useTheme } from '@/ui';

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
        name="plans"
        options={{
          title: pl.tabs.plans,
          tabBarIcon: ({ focused, size }) => (
            <MaterialCommunityIcons
              name="clipboard-list-outline"
              color={focused ? colors.primary : colors.textMuted}
              size={size}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="calendar"
        options={{
          title: pl.tabs.calendar,
          headerRight: () => (
            <IconButton
              testID="calendar-rules"
              icon="calendar-sync"
              accessibilityLabel={pl.calendar.rules}
              onPress={() => router.push('/schedule/rules')}
            />
          ),
          tabBarIcon: ({ focused, size }) => (
            <MaterialCommunityIcons
              name="calendar-month"
              color={focused ? colors.primary : colors.textMuted}
              size={size}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="analytics"
        options={{
          title: pl.tabs.analytics,
          tabBarIcon: ({ focused, size }) => (
            <MaterialCommunityIcons
              name="chart-line"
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
