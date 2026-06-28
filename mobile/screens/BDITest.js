/**
 * BDI Test Screen — Beck Depression Inventory
 * 21 categories, 4-5 statements each.
 * Includes: instructions, questions, progress, results with interpretation.
 */
import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  ScrollView, SafeAreaView, ActivityIndicator,
  Alert, Animated,
} from 'react-native';
import api from '../services/api';
import { COLORS, SHADOWS, BDI_LEVEL_COLORS, BDI_LEVEL_LABELS } from '../services/theme';

// ──────────────────────── Instructions Screen ─────────────────────────

function InstructionsScreen({ onStart }) {
  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.instructionsContent}>
      <Text style={styles.instTitle}>📋 Шкала депрессии Бека</Text>
      <Text style={styles.instSubtitle}>Beck Depression Inventory (BDI)</Text>

      <View style={styles.instCard}>
        <Text style={styles.instHeading}>Инструкция</Text>
        <Text style={styles.instText}>
          В этом опроснике содержатся группы утверждений. Внимательно прочитайте
          каждую группу утверждений. Затем определите в каждой группе одно
          утверждение, которое лучше всего соответствует тому, как Вы себя
          чувствовали НА ЭТОЙ НЕДЕЛЕ И СЕГОДНЯ.
        </Text>
        <Text style={styles.instText}>
          Если несколько утверждений из одной группы кажутся Вам одинаково хорошо
          подходящими, выберите наиболее подходящее. Прежде чем сделать свой выбор,
          убедитесь, что Вы прочли все утверждения в каждой группе.
        </Text>
      </View>

      <View style={styles.instInfo}>
        <Text style={styles.instInfoTitle}>Что оценивает тест:</Text>
        <Text style={styles.instInfoItem}>• 21 категория симптомов депрессии</Text>
        <Text style={styles.instInfoItem}>• Каждый пункт оценивается от 0 до 3 баллов</Text>
        <Text style={styles.instInfoItem}>• Суммарный балл: от 0 до 63</Text>
        <Text style={styles.instInfoItem}>• Время прохождения: ~5-10 минут</Text>
      </View>

      <TouchableOpacity style={styles.startBtn} onPress={onStart}>
        <Text style={styles.startBtnText}>Начать тест</Text>
      </TouchableOpacity>

      <Text style={styles.disclaimer}>
        ⚠️ Этот тест не является диагнозом. При серьёзных симптомах обратитесь к специалисту.
      </Text>
    </ScrollView>
  );
}

// ──────────────────────── Question Screen ─────────────────────────

function QuestionScreen({ questions, onSubmit }) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [weightLossCheck, setWeightLossCheck] = useState(null); // null, true, false
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(progress, {
      toValue: (currentIndex + 1) / (questions.length + (weightLossCheck === null ? 1 : 0)),
      duration: 300,
      useNativeDriver: false,
    }).start();
  }, [currentIndex]);

  const currentQuestion = questions[currentIndex];
  const selectedAnswer = answers[String(currentQuestion.category)];

  const handleSelect = (scoreIdx) => {
    setAnswers((prev) => ({
      ...prev,
      [String(currentQuestion.category)]: scoreIdx,
    }));
  };

  const handleNext = () => {
    if (currentIndex < questions.length - 1) {
      setCurrentIndex(currentIndex + 1);
    } else if (weightLossCheck === null) {
      // Show weight loss question (for category 19)
      // Don't change index yet — render weight loss screen
    } else {
      onSubmit(answers, weightLossCheck);
    }
  };

  // Weight loss extra question (triggers after last BDI question)
  const showWeightLoss = currentIndex === questions.length - 1 && selectedAnswer !== undefined;

  // After weight loss answer, submit
  const handleWeightLossAnswer = (val) => {
    setWeightLossCheck(val);
    // Small delay then submit
    setTimeout(() => onSubmit(answers, val), 200);
  };

  if (!currentQuestion) {
    return <ActivityIndicator size="large" color={COLORS.primary} />;
  }

  // Render weight loss extra question
  if (showWeightLoss && weightLossCheck === null && currentIndex === questions.length - 1) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.weightLossContainer}>
          <Text style={styles.weightLossTitle}>Дополнительный вопрос (пункт 19)</Text>
          <Text style={styles.weightLossText}>
            Я намеренно стараюсь похудеть и ем меньше?
          </Text>
          <Text style={styles.weightLossNote}>
            {">"}2 кг — {">"}5 кг — {">"}7 кг
          </Text>
          <View style={styles.weightLossBtns}>
            <TouchableOpacity
              style={styles.weightBtn}
              onPress={() => handleWeightLossAnswer(true)}
            >
              <Text style={styles.weightBtnText}>Да</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.weightBtn, styles.weightBtnNo]}
              onPress={() => handleWeightLossAnswer(false)}
            >
              <Text style={[styles.weightBtnText, styles.weightBtnTextNo]}>Нет</Text>
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  const showWeightLossOption = currentIndex === 18; // 0-indexed, category 19

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        {/* Progress bar */}
        <View style={styles.progressBar}>
          <Animated.View
            style={[
              styles.progressFill,
              { width: progress.interpolate({
                inputRange: [0, 1],
                outputRange: ['0%', '100%'],
              })},
            ]}
          />
        </View>
        <Text style={styles.progressText}>
          Вопрос {currentIndex + 1} из {questions.length}
        </Text>

        {/* Question */}
        <ScrollView style={styles.questionScroll} contentContainerStyle={styles.questionContent}>
          <Text style={styles.categoryNum}>Категория {currentQuestion.category}</Text>
          <Text style={styles.questionHint}>Выберите одно утверждение:</Text>

          {currentQuestion.statements.map((stmt, idx) => {
            const isSelected = selectedAnswer === idx;
            return (
              <TouchableOpacity
                key={idx}
                style={[
                  styles.statement,
                  isSelected && styles.statementSelected,
                  isSelected && { borderColor: COLORS.primary },
                ]}
                onPress={() => handleSelect(idx)}
                activeOpacity={0.7}
              >
                <View style={[styles.radio, isSelected && styles.radioSelected]}>
                  {isSelected && <View style={styles.radioInner} />}
                </View>
                <Text style={[
                  styles.statementText,
                  isSelected && styles.statementTextSelected,
                ]}>
                  {stmt}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Next / Submit button */}
        <TouchableOpacity
          style={[
            styles.nextBtn,
            selectedAnswer === undefined && styles.nextBtnDisabled,
          ]}
          onPress={handleNext}
          disabled={selectedAnswer === undefined}
        >
          <Text style={styles.nextBtnText}>
            {currentIndex < questions.length - 1 ? 'Далее' : 'Завершить тест'}
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

// ──────────────────────── Results Screen ─────────────────────────

function ResultsScreen({ result, onBack }) {
  const { total_score, level, level_label, interpretation, cognitive_affective, somatic } = result;
  const levelColor = BDI_LEVEL_COLORS[level] || COLORS.text;

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView style={styles.container} contentContainerStyle={styles.resultsContent}>
        <Text style={styles.resultsTitle}>Результаты теста</Text>

        {/* Score Circle */}
        <View style={[styles.scoreCircle, { borderColor: levelColor }]}>
          <Text style={[styles.scoreNumber, { color: levelColor }]}>{total_score}</Text>
          <Text style={styles.scoreMax}>/ 63</Text>
        </View>

        <View style={[styles.levelBadge, { backgroundColor: levelColor }]}>
          <Text style={styles.levelText}>{BDI_LEVEL_LABELS[level] || level_label}</Text>
        </View>
        <Text style={styles.levelDesc}>{level_label}</Text>

        {/* Subscales */}
        <View style={styles.subscales}>
          <View style={styles.subscaleItem}>
            <Text style={styles.subscaleValue}>{cognitive_affective}</Text>
            <Text style={styles.subscaleLabel}>Когнитивно-{'\n'}аффективная</Text>
            <Text style={styles.subscaleRange}>0–39</Text>
          </View>
          <View style={styles.subscaleDivider} />
          <View style={styles.subscaleItem}>
            <Text style={styles.subscaleValue}>{somatic}</Text>
            <Text style={styles.subscaleLabel}>Соматические{'\n'}проявления</Text>
            <Text style={styles.subscaleRange}>0–24</Text>
          </View>
        </View>

        {/* Interpretation */}
        <View style={styles.interpCard}>
          <Text style={styles.interpTitle}>📝 Интерпретация</Text>
          <Text style={styles.interpText}>{interpretation}</Text>
        </View>

        {/* Actions */}
        <TouchableOpacity style={styles.backBtn} onPress={onBack}>
          <Text style={styles.backBtnText}>Вернуться в меню</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.historyBtn}
          onPress={() => {
            // Navigate to history — will be handled by parent
            if (onBack) onBack('history');
          }}
        >
          <Text style={styles.historyBtnText}>История тестов</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

// ──────────────────────── Main BDI Screen ─────────────────────────

export default function BDITestScreen({ navigation }) {
  const [screen, setScreen] = useState('instructions'); // instructions | questions | results
  const [questions, setQuestions] = useState(null);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (screen === 'instructions') {
      loadQuestions();
    }
  }, []);

  const loadQuestions = async () => {
    try {
      const data = await api.getBDIQuestions();
      setQuestions(data.questions);
    } catch (e) {
      Alert.alert('Ошибка', 'Не удалось загрузить вопросы теста');
    }
  };

  const handleSubmit = async (answers, intentionalWeightLoss) => {
    setLoading(true);
    try {
      const res = await api.submitBDI(answers, intentionalWeightLoss);
      setResult(res);
      setScreen('results');
    } catch (e) {
      Alert.alert('Ошибка', e.message || 'Не удалось обработать результаты');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadingText}>Обработка результатов...</Text>
      </View>
    );
  }

  if (screen === 'instructions') {
    return <InstructionsScreen onStart={() => setScreen('questions')} />;
  }

  if (screen === 'questions' && questions) {
    return <QuestionScreen questions={questions} onSubmit={handleSubmit} />;
  }

  if (screen === 'results' && result) {
    return (
      <ResultsScreen
        result={result}
        onBack={(target) => {
          if (target === 'history') {
            // Could navigate to BDI history screen
            navigation.goBack();
          } else {
            navigation.goBack();
          }
        }}
      />
    );
  }

  return (
    <View style={styles.loadingContainer}>
      <ActivityIndicator size="large" color={COLORS.primary} />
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
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.bg,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: COLORS.textLight,
  },

  // ─── Instructions ───
  instructionsContent: {
    padding: 20,
    paddingBottom: 40,
  },
  instTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: COLORS.text,
    textAlign: 'center',
    marginBottom: 4,
  },
  instSubtitle: {
    fontSize: 14,
    color: COLORS.textLight,
    textAlign: 'center',
    marginBottom: 24,
  },
  instCard: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    ...SHADOWS.small,
  },
  instHeading: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.primary,
    marginBottom: 12,
  },
  instText: {
    fontSize: 15,
    color: COLORS.text,
    lineHeight: 22,
    marginBottom: 10,
  },
  instInfo: {
    backgroundColor: '#EBF0FF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 24,
  },
  instInfoTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.primary,
    marginBottom: 8,
  },
  instInfoItem: {
    fontSize: 14,
    color: COLORS.text,
    lineHeight: 22,
  },
  startBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    padding: 18,
    alignItems: 'center',
    marginBottom: 16,
  },
  startBtnText: {
    color: COLORS.white,
    fontSize: 18,
    fontWeight: '600',
  },
  disclaimer: {
    textAlign: 'center',
    color: COLORS.warning,
    fontSize: 13,
    lineHeight: 18,
  },

  // ─── Questions ───
  progressBar: {
    height: 4,
    backgroundColor: COLORS.border,
    marginHorizontal: 20,
    marginTop: 12,
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: COLORS.primary,
    borderRadius: 2,
  },
  progressText: {
    textAlign: 'center',
    fontSize: 13,
    color: COLORS.textLight,
    marginTop: 6,
    marginBottom: 16,
  },
  questionScroll: {
    flex: 1,
  },
  questionContent: {
    padding: 20,
    paddingBottom: 100,
  },
  categoryNum: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.primary,
    marginBottom: 4,
  },
  questionHint: {
    fontSize: 14,
    color: COLORS.textLight,
    marginBottom: 16,
  },
  statement: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: COLORS.card,
    borderRadius: 12,
    padding: 16,
    marginBottom: 10,
    borderWidth: 2,
    borderColor: 'transparent',
    ...SHADOWS.small,
  },
  statementSelected: {
    backgroundColor: '#EBF0FF',
    borderColor: COLORS.primary,
  },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: COLORS.border,
    marginRight: 14,
    marginTop: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  radioSelected: {
    borderColor: COLORS.primary,
  },
  radioInner: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: COLORS.primary,
  },
  statementText: {
    flex: 1,
    fontSize: 15,
    color: COLORS.text,
    lineHeight: 22,
  },
  statementTextSelected: {
    color: COLORS.primary,
    fontWeight: '500',
  },
  nextBtn: {
    backgroundColor: COLORS.primary,
    marginHorizontal: 20,
    marginBottom: 20,
    borderRadius: 14,
    padding: 16,
    alignItems: 'center',
  },
  nextBtnDisabled: {
    backgroundColor: COLORS.border,
  },
  nextBtnText: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: '600',
  },

  // ─── Weight Loss ───
  weightLossContainer: {
    flex: 1,
    justifyContent: 'center',
    padding: 30,
  },
  weightLossTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.text,
    textAlign: 'center',
    marginBottom: 20,
  },
  weightLossText: {
    fontSize: 16,
    color: COLORS.text,
    textAlign: 'center',
    marginBottom: 12,
    lineHeight: 24,
  },
  weightLossNote: {
    fontSize: 13,
    color: COLORS.textLight,
    textAlign: 'center',
    marginBottom: 30,
  },
  weightLossBtns: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 20,
  },
  weightBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 40,
    paddingVertical: 14,
    borderRadius: 12,
  },
  weightBtnNo: {
    backgroundColor: COLORS.border,
  },
  weightBtnText: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: '600',
  },
  weightBtnTextNo: {
    color: COLORS.text,
  },

  // ─── Results ───
  resultsContent: {
    padding: 20,
    paddingBottom: 40,
    alignItems: 'center',
  },
  resultsTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 20,
  },
  scoreCircle: {
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 5,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
    backgroundColor: COLORS.card,
    ...SHADOWS.medium,
  },
  scoreNumber: {
    fontSize: 40,
    fontWeight: '800',
  },
  scoreMax: {
    fontSize: 16,
    color: COLORS.textLight,
    marginTop: -5,
  },
  levelBadge: {
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 20,
    marginBottom: 6,
  },
  levelText: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: '700',
  },
  levelDesc: {
    fontSize: 14,
    color: COLORS.textLight,
    marginBottom: 20,
  },
  subscales: {
    flexDirection: 'row',
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
    width: '100%',
    ...SHADOWS.small,
  },
  subscaleItem: {
    flex: 1,
    alignItems: 'center',
  },
  subscaleValue: {
    fontSize: 28,
    fontWeight: '700',
    color: COLORS.secondary,
    marginBottom: 4,
  },
  subscaleLabel: {
    fontSize: 12,
    color: COLORS.textLight,
    textAlign: 'center',
    lineHeight: 16,
  },
  subscaleRange: {
    fontSize: 11,
    color: COLORS.textLight,
    marginTop: 4,
  },
  subscaleDivider: {
    width: 1,
    backgroundColor: COLORS.border,
    marginHorizontal: 10,
  },
  interpCard: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
    width: '100%',
    ...SHADOWS.small,
  },
  interpTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 10,
  },
  interpText: {
    fontSize: 15,
    color: COLORS.text,
    lineHeight: 22,
  },
  backBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    padding: 16,
    alignItems: 'center',
    width: '100%',
    marginBottom: 12,
  },
  backBtnText: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: '600',
  },
  historyBtn: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 16,
    alignItems: 'center',
    width: '100%',
    borderWidth: 1,
    borderColor: COLORS.primary,
  },
  historyBtnText: {
    color: COLORS.primary,
    fontSize: 16,
    fontWeight: '600',
  },
});
