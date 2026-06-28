/**
 * Main Menu Screen — Главное меню приложения
 * 4 карточки: Проверить состояние, Дневник эмоций, Проработка, Фоновая музыка
 */
import React from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  ScrollView, SafeAreaView,
} from 'react-native';
import { COLORS, SHADOWS } from '../services/theme';

const MENU_ITEMS = [
  {
    id: 'bdi',
    title: 'Проверить\nсостояние',
    subtitle: 'Тест на депрессию Бека',
    emoji: '📋',
    color: COLORS.primary,
    bgColor: '#EBF0FF',
    screen: 'BDITest',
  },
  {
    id: 'diary',
    title: 'Дневник\nэмоций',
    subtitle: 'Запись и анализ эмоций',
    emoji: '📔',
    color: COLORS.secondary,
    bgColor: '#F4ECFF',
    screen: 'EmotionDiary',
  },
  {
    id: 'processing',
    title: 'Проработка',
    subtitle: 'Скоро появится',
    emoji: '🔧',
    color: '#636E72',
    bgColor: '#F0F0F0',
    screen: 'Processing',
  },
  {
    id: 'music',
    title: 'Фоновая\nмузыка',
    subtitle: 'Скоро появится',
    emoji: '🎵',
    color: '#636E72',
    bgColor: '#F0F0F0',
    screen: 'Music',
  },
];

export default function MainMenu({ navigation }) {
  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.greeting}>Добро пожаловать</Text>
          <Text style={styles.subtitle}>Как вы себя чувствуете сегодня?</Text>
        </View>

        {/* Menu Grid */}
        <View style={[styles.grid]}>
          {MENU_ITEMS.map((item) => (
            <TouchableOpacity
              key={item.id}
              style={[styles.card, { backgroundColor: item.bgColor }]}
              onPress={() => navigation.navigate(item.screen)}
              activeOpacity={0.7}
            >
              <Text style={styles.cardEmoji}>{item.emoji}</Text>
              <Text style={[styles.cardTitle, { color: item.color }]}>
                {item.title}
              </Text>
              <Text style={styles.cardSubtitle}>{item.subtitle}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Quick Stats */}
        <View style={styles.statsCard}>
          <Text style={styles.statsTitle}>📊 Быстрая статистика</Text>
          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>—</Text>
              <Text style={styles.statLabel}>Записей сегодня</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>—</Text>
              <Text style={styles.statLabel}>За неделю</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>—</Text>
              <Text style={styles.statLabel}>Настроение</Text>
            </View>
          </View>
        </View>

        {/* Footer */}
        <TouchableOpacity
          style={styles.logoutBtn}
          onPress={async () => {
            const api = require('../services/api').default;
            await api.logout();
            // Force re-render by navigating to auth
            navigation.reset({ index: 0, routes: [{ name: 'Auth' }] });
          }}
        >
          <Text style={styles.logoutText}>Выйти</Text>
        </TouchableOpacity>
      </ScrollView>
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
  },
  content: {
    padding: 20,
    paddingBottom: 40,
  },
  header: {
    marginBottom: 24,
  },
  greeting: {
    fontSize: 28,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 16,
    color: COLORS.textLight,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
    marginBottom: 24,
  },
  card: {
    width: '47%',
    flexGrow: 1,
    minWidth: 150,
    borderRadius: 16,
    padding: 20,
    minHeight: 140,
    ...SHADOWS.small,
  },
  cardEmoji: {
    fontSize: 36,
    marginBottom: 12,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 6,
    lineHeight: 24,
  },
  cardSubtitle: {
    fontSize: 12,
    color: COLORS.textLight,
  },
  statsCard: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 20,
    ...SHADOWS.small,
  },
  statsTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 16,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  statItem: {
    alignItems: 'center',
  },
  statValue: {
    fontSize: 24,
    fontWeight: '700',
    color: COLORS.primary,
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    color: COLORS.textLight,
  },
  logoutBtn: {
    alignItems: 'center',
    marginTop: 24,
    padding: 12,
  },
  logoutText: {
    color: COLORS.textLight,
    fontSize: 14,
  },
});
