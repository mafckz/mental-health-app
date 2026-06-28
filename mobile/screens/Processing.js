/**
 * Processing Screen — Проработка (placeholder)
 */
import React from 'react';
import { View, Text, StyleSheet, SafeAreaView } from 'react-native';
import { COLORS } from '../services/theme';

export default function ProcessingScreen() {
  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <Text style={styles.emoji}>🔧</Text>
        <Text style={styles.title}>Проработка</Text>
        <Text style={styles.subtitle}>Раздел находится в разработке</Text>
        <Text style={styles.description}>
          Здесь будут инструменты для проработки эмоциональных состояний:{'\n\n'}
          • Упражнения когнитивно-поведенческой терапии{'\n'}
          • Техники осознанности (mindfulness){'\n'}
          • Дыхательные практики{'\n'}
          • Дневник благодарности
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 30,
  },
  emoji: {
    fontSize: 64,
    marginBottom: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: COLORS.textLight,
    marginBottom: 24,
  },
  description: {
    fontSize: 14,
    color: COLORS.textLight,
    textAlign: 'center',
    lineHeight: 22,
  },
});
