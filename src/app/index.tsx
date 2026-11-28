import { StyleSheet, Text, View } from 'react-native';

// Placeholder until T0.4 (theme/UI kit) and T2.2 (onboarding redirect).
export default function Index() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>GymApp</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 32, fontWeight: '700' },
});
