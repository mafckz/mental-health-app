/**
 * Emotion Analysis Screen — Аналитика эмоций
 * Weekly, monthly, yearly analysis with charts and stats.
 */
import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  ScrollView, SafeAreaView, ActivityIndicator,
  Dimensions,
} from 'react-native';
import { BarChart } from 'react-native-chart-kit';
import api from '../services/api';
import { COLORS, SHADOWS, EMOTION_MAP } from '../services/theme';

const SCREEN_WIDTH = Dimensions.get('window').width;

const PERIODS = [
  { key: 'week', label: 'Неделя' },
  { key: 'month', label: 'Месяц' },
  { key: 'year', label: 'Год' },
  { key: 'all', label: 'Всё время' },
];

export default function EmotionAnalysisScreen() {
  const [period, setPeriod] = useState('week');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadAnalysis();
  }, [period]);

  const loadAnalysis = async () => {
    setLoading(true);
    try {
      let result;
      switch (period) {
        case 'week':
          result = await api.getWeekAnalysis();
          break;
        case 'month':
          result = await api.getMonthAnalysis();
          break;
        case 'year':
          result = await api.getYearAnalysis();
          break;
        case 'all':
          result = await api.getAllTimeAnalysis();
          break;
      }
      setData(result);
    } catch (e) {
      console.warn('Failed to load analysis:', e);
      setData(null);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  if (!data || data.total_entries === 0) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.headerRow}>
          <Text style={styles.screenTitle}>📊 Аналитика</Text>
        </View>
        <PeriodTabs period={period} onSelect={setPeriod} />
        <View style={styles.emptyState}>
          <Text style={styles.emptyEmoji}>📊</Text>
          <Text style={styles.emptyTitle}>Нет данных</Text>
          <Text style={styles.emptyText}>
            За выбранный период нет записей эмоций.{'\n'}
            Начните вести дневник, чтобы увидеть аналитику.
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  // Prepare chart data
  const topEmotions = (data.emotion_stats || [])
    .filter((s) => s.count > 0)
    .slice(0, 6);

  const chartData = {
    labels: topEmotions.map((s) => {
      // Map emotion key to short label
      const short = EMOTION_MAP[s.emotion]?.label || s.emotion;
      return short.length > 4 ? short.slice(0, 4) : short;
    }),
    datasets: [
      {
        data: topEmotions.map((s) => s.count),
      },
    ],
  };

  const trendEmoji = {
    improving: '📉',
    stable: '➡️',
    worsening: '📈',
  };

  const trendLabels = {
    improving: 'Улучшение',
    stable: 'Стабильно',
    worsening: 'Ухудшение',
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <Text style={styles.screenTitle}>📊 Аналитика эмоций</Text>
        <Text style={styles.dateRange}>
          {data.start_date} — {data.end_date}
        </Text>

        {/* Period tabs */}
        <PeriodTabs period={period} onSelect={setPeriod} />

        {/* Summary cards */}
        <View style={styles.summaryRow}>
          <View style={[styles.summaryCard, { backgroundColor: COLORS.primary + '10' }]}>
            <Text style={[styles.summaryValue, { color: COLORS.primary }]}>
              {data.total_entries}
            </Text>
            <Text style={styles.summaryLabel}>Записей</Text>
          </View>
          <View style={[styles.summaryCard, { backgroundColor: COLORS.secondary + '10' }]}>
            <Text style={[styles.summaryValue, { color: COLORS.secondary }]}>
              {data.total_emotions}
            </Text>
            <Text style={styles.summaryLabel}>Эмоций</Text>
          </View>
          {data.trend && (
            <View style={[styles.summaryCard, { backgroundColor: COLORS.info + '15' }]}>
              <Text style={styles.summaryValue}>{trendEmoji[data.trend] || '➡️'}</Text>
              <Text style={styles.summaryLabel}>{trendLabels[data.trend] || '—'}</Text>
            </View>
          )}
        </View>

        {/* Dominant emotion */}
        {data.dominant_emotion && (
          <View style={styles.dominantCard}>
            <Text style={styles.dominantLabel}>Преобладающая эмоция</Text>
            <View style={styles.dominantRow}>
              <Text style={styles.dominantIcon}>
                {EMOTION_MAP[data.dominant_emotion]?.icon || '😐'}
              </Text>
              <Text style={styles.dominantText}>
                {data.dominant_label || data.dominant_emotion}
              </Text>
            </View>
          </View>
        )}

        {/* Bar chart */}
        {topEmotions.length > 0 && (
          <View style={styles.chartCard}>
            <Text style={styles.chartTitle}>Распределение эмоций</Text>
            <BarChart
              data={chartData}
              width={SCREEN_WIDTH - 56}
              height={220}
              yAxisLabel=""
              yAxisSuffix=""
              chartConfig={{
                backgroundColor: COLORS.card,
                backgroundGradientFrom: COLORS.card,
                backgroundGradientTo: COLORS.card,
                decimalCount: 0,
                color: (opacity = 1, index) => {
                  const colors = [
                    COLORS.secondary,
                    COLORS.primary,
                    COLORS.fear,
                    COLORS.sadness,
                    COLORS.anger,
                    COLORS.loneliness,
                  ];
                  const hex = colors[index % colors.length];
                  // Parse hex and apply opacity
                  const r = parseInt(hex.slice(1, 3), 16);
                  const g = parseInt(hex.slice(3, 5), 16);
                  const b = parseInt(hex.slice(5, 7), 16);
                  return `rgba(${r}, ${g}, ${b}, ${opacity})`;
                },
                labelColor: () => COLORS.textLight,
                barPercentage: 0.6,
                propsForLabels: {
                  fontSize: 11,
                },
              }}
              style={styles.chart}
              fromZero
            />
          </View>
        )}

        {/* Per-emotion stats */}
        <View style={styles.statsCard}>
          <Text style={styles.statsTitle}>Статистика по эмоциям</Text>
          {(data.emotion_stats || []).map((stat) => {
            if (stat.count === 0) return null;
            const info = EMOTION_MAP[stat.emotion];
            return (
              <View key={stat.emotion} style={styles.statRow}>
                <View style={styles.statInfo}>
                  <Text style={styles.statIcon}>{info?.icon || '•'}</Text>
                  <Text style={styles.statName}>{info?.label || stat.emotion}</Text>
                </View>
                <View style={styles.statBarContainer}>
                  <View
                    style={[
                      styles.statBar,
                      {
                        width: `${Math.max(stat.percentage, 3)}%`,
                        backgroundColor: stat.color || COLORS.primary,
                      },
                    ]}
                  />
                </View>
                <Text style={styles.statCount}>
                  {stat.count} ({stat.percentage}%)
                </Text>
              </View>
            );
          })}
        </View>

        {/* Timeline */}
        {data.timeline && data.timeline.length > 0 && (
          <View style={styles.timelineCard}>
            <Text style={styles.timelineTitle}>Дневная динамика</Text>
            {data.timeline.slice(-14).map((day) => (
              <View key={day.date} style={styles.timelineRow}>
                <Text style={styles.timelineDate}>
                  {new Date(day.date).toLocaleDateString('ru-RU', {
                    day: 'numeric',
                    month: 'short',
                  })}
                </Text>
                <View style={styles.timelineEmotions}>
                  {day.emotions.map((em) => {
                    const info = EMOTION_MAP[em];
                    return (
                      <Text key={em} style={styles.timelineEmoji}>
                        {info?.icon || '•'}
                      </Text>
                    );
                  })}
                </View>
                <Text style={styles.timelineCount}>{day.count}</Text>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

// ──────────────────────── Period Tabs ─────────────────────────

function PeriodTabs({ period, onSelect }) {
  return (
    <View style={styles.periodTabs}>
      {PERIODS.map((p) => (
        <TouchableOpacity
          key={p.key}
          style={[
            styles.periodTab,
            period === p.key && styles.periodTabActive,
          ]}
          onPress={() => onSelect(p.key)}
        >
          <Text style={[
            styles.periodTabText,
            period === p.key && styles.periodTabTextActive,
          ]}>
            {p.label}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

// ──────────────────────── Styles ─────────────────────────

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
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.bg,
  },
  screenTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 4,
  },
  dateRange: {
    fontSize: 13,
    color: COLORS.textLight,
    marginBottom: 16,
  },

  // ─── Period Tabs ───
  periodTabs: {
    flexDirection: 'row',
    backgroundColor: COLORS.card,
    borderRadius: 12,
    padding: 4,
    marginBottom: 20,
    ...SHADOWS.small,
  },
  periodTab: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  periodTabActive: {
    backgroundColor: COLORS.primary,
  },
  periodTabText: {
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.textLight,
  },
  periodTabTextActive: {
    color: COLORS.white,
  },

  // ─── Summary ───
  summaryRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
  },
  summaryCard: {
    flex: 1,
    borderRadius: 14,
    padding: 16,
    alignItems: 'center',
  },
  summaryValue: {
    fontSize: 24,
    fontWeight: '700',
    marginBottom: 4,
  },
  summaryLabel: {
    fontSize: 12,
    color: COLORS.textLight,
  },

  // ─── Dominant ───
  dominantCard: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 16,
    marginBottom: 16,
    ...SHADOWS.small,
  },
  dominantLabel: {
    fontSize: 13,
    color: COLORS.textLight,
    marginBottom: 8,
  },
  dominantRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  dominantIcon: {
    fontSize: 28,
  },
  dominantText: {
    fontSize: 17,
    fontWeight: '600',
    color: COLORS.text,
    flex: 1,
  },

  // ─── Chart ───
  chartCard: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 16,
    marginBottom: 16,
    ...SHADOWS.small,
  },
  chartTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 12,
  },
  chart: {
    borderRadius: 8,
    marginLeft: -8,
  },

  // ─── Stats ───
  statsCard: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 16,
    marginBottom: 16,
    ...SHADOWS.small,
  },
  statsTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 14,
  },
  statRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
    gap: 8,
  },
  statInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    width: 80,
    gap: 4,
  },
  statIcon: {
    fontSize: 14,
  },
  statName: {
    fontSize: 13,
    color: COLORS.text,
    fontWeight: '500',
  },
  statBarContainer: {
    flex: 1,
    height: 8,
    backgroundColor: COLORS.bg,
    borderRadius: 4,
    overflow: 'hidden',
  },
  statBar: {
    height: '100%',
    borderRadius: 4,
  },
  statCount: {
    fontSize: 12,
    color: COLORS.textLight,
    width: 60,
    textAlign: 'right',
  },

  // ─── Timeline ───
  timelineCard: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 16,
    marginBottom: 16,
    ...SHADOWS.small,
  },
  timelineTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 12,
  },
  timelineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.bg,
    gap: 8,
  },
  timelineDate: {
    fontSize: 12,
    color: COLORS.textLight,
    width: 55,
  },
  timelineEmotions: {
    flex: 1,
    flexDirection: 'row',
    gap: 4,
  },
  timelineEmoji: {
    fontSize: 14,
  },
  timelineCount: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.text,
  },

  // ─── Empty ───
  emptyState: {
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyEmoji: {
    fontSize: 48,
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 14,
    color: COLORS.textLight,
    textAlign: 'center',
    lineHeight: 20,
  },
});
