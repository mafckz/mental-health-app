/**
 * Emotion Diary Screen — Дневник эмоций
 * Select emotions, view history, navigate to analysis.
 */
import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  ScrollView, SafeAreaView, ActivityIndicator,
  Alert, RefreshControl, TextInput,
} from 'react-native';
import api from '../services/api';
import { COLORS, SHADOWS, EMOTION_MAP } from '../services/theme';

const EMOTIONS = Object.entries(EMOTION_MAP);

// ──────────────────────── Emotion Selector ─────────────────────────

function EmotionSelector({ selected, onToggle, onSubmit, loading }) {
  const [note, setNote] = useState('');
  const [showNote, setShowNote] = useState(false);

  return (
    <View style={styles.selectorCard}>
      <Text style={styles.selectorTitle}>Как вы себя чувствуете?</Text>
      <Text style={styles.selectorHint}>Выберите одну или несколько эмоций</Text>

      <View style={styles.emotionGrid}>
        {EMOTIONS.map(([key, item]) => {
          const isSelected = selected.includes(key);
          return (
            <TouchableOpacity
              key={key}
              style={[
                styles.emotionChip,
                { borderColor: item.color },
                isSelected && { backgroundColor: item.color },
              ]}
              onPress={() => onToggle(key)}
              activeOpacity={0.7}
            >
              <Text style={styles.emotionChipEmoji}>{item.icon}</Text>
              <Text style={[
                styles.emotionChipLabel,
                isSelected && styles.emotionChipLabelSelected,
              ]}>
                {item.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Note input */}
      {showNote && (
        <TextInput
          style={styles.noteInput}
          value={note}
          onChangeText={setNote}
          placeholder="Заметка (необязательно)..."
          placeholderTextColor={COLORS.textLight}
          multiline
          numberOfLines={3}
        />
      )}

      <View style={styles.selectorActions}>
        <TouchableOpacity
          style={styles.noteToggle}
          onPress={() => setShowNote(!showNote)}
        >
          <Text style={styles.noteToggleText}>
            {showNote ? 'Скрыть заметку' : '+ Добавить заметку'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.saveBtn,
            (selected.length === 0 || loading) && styles.saveBtnDisabled,
          ]}
          onPress={() => onSubmit(note)}
          disabled={selected.length === 0 || loading}
        >
          {loading ? (
            <ActivityIndicator size="small" color={COLORS.white} />
          ) : (
            <Text style={styles.saveBtnText}>Сохранить</Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ──────────────────────── Entry List ─────────────────────────

function EntryList({ entries, refreshing, onRefresh, onDelete, onAnalyze }) {
  if (!entries || entries.length === 0) {
    return (
      <View style={styles.emptyState}>
        <Text style={styles.emptyEmoji}>📝</Text>
        <Text style={styles.emptyTitle}>Нет записей</Text>
        <Text style={styles.emptyText}>
          Начните вести дневник эмоций.{'\n'}Выберите эмоции выше и нажмите «Сохранить».
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.entriesSection}>
      <View style={styles.entriesHeader}>
        <Text style={styles.entriesTitle}>Последние записи</Text>
        <TouchableOpacity onPress={onAnalyze}>
          <Text style={styles.analyzeLink}>Аналитика →</Text>
        </TouchableOpacity>
      </View>

      {entries.map((entry) => (
        <View key={entry.id} style={styles.entryCard}>
          <View style={styles.entryTop}>
            <Text style={styles.entryTime}>
              {new Date(entry.felt_at).toLocaleString('ru-RU', {
                day: 'numeric',
                month: 'short',
                hour: '2-digit',
                minute: '2-digit',
              })}
            </Text>
            <TouchableOpacity onPress={() => onDelete(entry.id)}>
              <Text style={styles.deleteBtn}>✕</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.entryEmotions}>
            {entry.emotions.map((em) => {
              const info = EMOTION_MAP[em];
              if (!info) return null;
              return (
                <View
                  key={em}
                  style={[styles.entryEmotionTag, { backgroundColor: info.color + '20' }]}
                >
                  <Text style={styles.entryEmotionIcon}>{info.icon}</Text>
                  <Text style={[styles.entryEmotionLabel, { color: info.color }]}>
                    {info.label}
                  </Text>
                </View>
              );
            })}
          </View>

          {entry.note ? (
            <Text style={styles.entryNote}>{entry.note}</Text>
          ) : null}
        </View>
      ))}
    </View>
  );
}

// ──────────────────────── Main Screen ─────────────────────────

export default function EmotionDiaryScreen({ navigation }) {
  const [selected, setSelected] = useState([]);
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);

  useEffect(() => {
    loadEntries();
  }, []);

  const loadEntries = async () => {
    try {
      const data = await api.getEmotionEntries(30);
      setEntries(data.entries || []);
    } catch (e) {
      console.warn('Failed to load entries:', e);
    } finally {
      setInitialLoading(false);
    }
  };

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadEntries();
    setRefreshing(false);
  }, []);

  const toggleEmotion = (key) => {
    setSelected((prev) =>
      prev.includes(key)
        ? prev.filter((e) => e !== key)
        : [...prev, key]
    );
  };

  const handleSave = async (note) => {
    if (selected.length === 0) return;

    setLoading(true);
    try {
      await api.createEmotionEntry(selected, note);
      setSelected([]);
      await loadEntries();
      Alert.alert('✅', 'Эмоция сохранена');
    } catch (e) {
      Alert.alert('Ошибка', e.message || 'Не удалось сохранить');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = (id) => {
    Alert.alert('Удалить запись?', '', [
      { text: 'Отмена', style: 'cancel' },
      {
        text: 'Удалить',
        style: 'destructive',
        onPress: async () => {
          try {
            await api.deleteEmotionEntry(id);
            setEntries((prev) => prev.filter((e) => e.id !== id));
          } catch (e) {
            Alert.alert('Ошибка', 'Не удалось удалить');
          }
        },
      },
    ]);
  };

  if (initialLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {/* Title */}
        <Text style={styles.screenTitle}>📔 Дневник эмоций</Text>
        <Text style={styles.screenSubtitle}>
          Отмечайте свои эмоции каждые 3 часа
        </Text>

        {/* Emotion selector */}
        <EmotionSelector
          selected={selected}
          onToggle={toggleEmotion}
          onSubmit={handleSave}
          loading={loading}
        />

        {/* Analysis quick link */}
        <TouchableOpacity
          style={styles.analysisBanner}
          onPress={() => navigation.navigate('EmotionAnalysis')}
        >
          <Text style={styles.analysisBannerText}>
            📊 Анализ за неделю / месяц / год
          </Text>
          <Text style={styles.analysisBannerArrow}>→</Text>
        </TouchableOpacity>

        {/* Entry list */}
        <EntryList
          entries={entries}
          refreshing={refreshing}
          onRefresh={onRefresh}
          onDelete={handleDelete}
          onAnalyze={() => navigation.navigate('EmotionAnalysis')}
        />
      </ScrollView>
    </SafeAreaView>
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
  screenSubtitle: {
    fontSize: 14,
    color: COLORS.textLight,
    marginBottom: 20,
  },

  // ─── Selector ───
  selectorCard: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    ...SHADOWS.medium,
  },
  selectorTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 4,
  },
  selectorHint: {
    fontSize: 13,
    color: COLORS.textLight,
    marginBottom: 16,
  },
  emotionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  emotionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 25,
    borderWidth: 2,
    backgroundColor: COLORS.white,
    gap: 6,
  },
  emotionChipEmoji: {
    fontSize: 16,
  },
  emotionChipLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.text,
  },
  emotionChipLabelSelected: {
    color: COLORS.white,
  },
  noteInput: {
    backgroundColor: COLORS.bg,
    borderRadius: 10,
    padding: 12,
    marginTop: 14,
    fontSize: 14,
    color: COLORS.text,
    minHeight: 60,
    textAlignVertical: 'top',
  },
  selectorActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 14,
  },
  noteToggle: {
    paddingVertical: 8,
  },
  noteToggleText: {
    fontSize: 14,
    color: COLORS.primary,
    fontWeight: '500',
  },
  saveBtn: {
    backgroundColor: COLORS.secondary,
    paddingHorizontal: 28,
    paddingVertical: 12,
    borderRadius: 12,
  },
  saveBtnDisabled: {
    backgroundColor: COLORS.border,
  },
  saveBtnText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: '600',
  },

  // ─── Analysis Banner ───
  analysisBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: COLORS.secondary + '15',
    borderRadius: 14,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: COLORS.secondary + '30',
  },
  analysisBannerText: {
    fontSize: 15,
    fontWeight: '500',
    color: COLORS.secondary,
  },
  analysisBannerArrow: {
    fontSize: 18,
    color: COLORS.secondary,
  },

  // ─── Entries ───
  entriesSection: {
    marginTop: 8,
  },
  entriesHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  entriesTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: COLORS.text,
  },
  analyzeLink: {
    fontSize: 14,
    color: COLORS.primary,
    fontWeight: '500',
  },
  entryCard: {
    backgroundColor: COLORS.card,
    borderRadius: 12,
    padding: 16,
    marginBottom: 10,
    ...SHADOWS.small,
  },
  entryTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  entryTime: {
    fontSize: 13,
    color: COLORS.textLight,
  },
  deleteBtn: {
    fontSize: 16,
    color: COLORS.textLight,
    padding: 4,
  },
  entryEmotions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  entryEmotionTag: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 15,
    gap: 4,
  },
  entryEmotionIcon: {
    fontSize: 13,
  },
  entryEmotionLabel: {
    fontSize: 13,
    fontWeight: '500',
  },
  entryNote: {
    fontSize: 13,
    color: COLORS.textLight,
    marginTop: 8,
    fontStyle: 'italic',
  },

  // ─── Empty State ───
  emptyState: {
    alignItems: 'center',
    paddingVertical: 40,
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
