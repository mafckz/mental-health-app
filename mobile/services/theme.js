/**
 * Mental Health App — Theme & Styles
 */
export const COLORS = {
  // Primary palette — calming, therapeutic
  primary: '#4B7BEC',        // Blue
  primaryDark: '#3867D6',
  primaryLight: '#A5C1FF',

  secondary: '#8854D0',      // Purple
  secondaryDark: '#6C3EB8',
  secondaryLight: '#C5A3F0',

  // Emotion colors
  fear: '#8B0000',
  shame: '#4B0082',
  guilt: '#2F4F4F',
  resentment: '#B8860B',
  loneliness: '#1E3A5F',
  sadness: '#2E5090',
  boredom: '#696969',
  anger: '#B22222',

  // Backgrounds
  bg: '#F5F6FA',
  bgDark: '#1A1A2E',
  card: '#FFFFFF',
  cardDark: '#252540',

  // Text
  text: '#2D3436',
  textLight: '#636E72',
  textDark: '#DFE6E9',

  // Status
  success: '#00B894',
  warning: '#FDCB6E',
  danger: '#E17055',
  info: '#74B9FF',

  // BDI levels
  bdiNone: '#00B894',
  bdiMild: '#FDCB6E',
  bdiModerate: '#E17055',
  bdiSevere: '#D63031',
  bdiExtreme: '#8B0000',

  // Misc
  white: '#FFFFFF',
  black: '#000000',
  border: '#DFE6E9',
  overlay: 'rgba(0,0,0,0.5)',
};

export const BDI_LEVEL_COLORS = {
  none: COLORS.bdiNone,
  mild: COLORS.bdiMild,
  moderate: COLORS.bdiModerate,
  severe: COLORS.bdiSevere,
  extreme: COLORS.bdiExtreme,
};

export const BDI_LEVEL_LABELS = {
  none: 'Норма',
  mild: 'Лёгкая',
  moderate: 'Умеренная',
  severe: 'Выраженная',
  extreme: 'Тяжёлая',
};

export const EMOTION_MAP = {
  fear: { label: 'Страх', desc: 'Ощущение угрозы, небезопасности', color: COLORS.fear, icon: '😨' },
  shame: { label: 'Стыд', desc: 'Ощущение неполноценности', color: COLORS.shame, icon: '😳' },
  guilt: { label: 'Вина', desc: 'Несправедливость к другим', color: COLORS.guilt, icon: '😔' },
  resentment: { label: 'Обида', desc: 'Несправедливость ко мне', color: COLORS.resentment, icon: '😤' },
  loneliness: { label: 'Одиночество', desc: 'Отсутствие близких отношений', color: COLORS.loneliness, icon: '😞' },
  sadness: { label: 'Грусть', desc: 'Потеря ценного', color: COLORS.sadness, icon: '😢' },
  boredom: { label: 'Скука', desc: 'Отсутствие изменений', color: COLORS.boredom, icon: '😐' },
  anger: { label: 'Злость', desc: 'Боль, нарушение границ', color: COLORS.anger, icon: '😠' },
};

export const SHADOWS = {
  small: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  medium: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 4,
  },
  large: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 8,
  },
};
