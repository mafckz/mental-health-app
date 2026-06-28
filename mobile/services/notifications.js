/**
 * Mental Health App — Notification Service
 * Manages local push notifications for emotion diary reminders.
 */
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const SCHEDULED_KEY = 'scheduled_notifications';

// Configure notification handler (foreground)
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/**
 * Request notification permissions.
 */
export async function requestPermissions() {
  if (!Device.isDevice) {
    console.log('Notifications not available in simulator');
    return false;
  }

  const { status: existing } = await Notifications.getPermissionsAsync();
  let finalStatus = existing;

  if (existing !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== 'granted') {
    console.log('Notification permission not granted');
    return false;
  }

  // Android: set channel
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('emotion-diary', {
      name: 'Дневник эмоций',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#4B0082',
    });
  }

  return true;
}

/**
 * Schedule emotion diary reminders based on user preferences.
 * @param {Object} schedule - { times: ["06:00", "09:00", ...], interval_hours, start_hour, end_hour }
 */
export async function scheduleEmotionReminders(schedule) {
  // Cancel all existing reminders first
  await cancelAllReminders();

  if (!schedule || !schedule.times || schedule.times.length === 0) {
    return;
  }

  const identifiers = [];

  for (const timeStr of schedule.times) {
    const [hour, minute] = timeStr.split(':').map(Number);

    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title: '📝 Дневник эмоций',
        body: 'Как вы себя чувствуете сейчас? Запишите свои эмоции.',
        data: { screen: 'EmotionDiary', type: 'emotion_reminder' },
        sound: true,
        ...(Platform.OS === 'android' ? { channelId: 'emotion-diary' } : {}),
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour,
        minute,
      },
    });

    identifiers.push(id);
  }

  // Store scheduled identifiers
  await AsyncStorage.setItem(SCHEDULED_KEY, JSON.stringify(identifiers));
  console.log(`✅ Scheduled ${identifiers.length} daily reminders`);
}

/**
 * Schedule weekly report notification (Monday at 08:00).
 */
export async function scheduleWeeklyReportReminder() {
  const id = await Notifications.scheduleNotificationAsync({
    content: {
      title: '📊 Еженедельный отчёт',
      body: 'Готов анализ ваших эмоций за неделю. Откройте приложение, чтобы посмотреть.',
      data: { screen: 'EmotionAnalysis', type: 'weekly_report' },
      sound: true,
      ...(Platform.OS === 'android' ? { channelId: 'emotion-diary' } : {}),
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
      weekday: 2, // Monday (1=Sunday, 2=Monday)
      hour: 8,
      minute: 0,
    },
  });

  await AsyncStorage.setItem('weekly_report_notification', id);
}

/**
 * Cancel all scheduled reminders.
 */
export async function cancelAllReminders() {
  try {
    const stored = await AsyncStorage.getItem(SCHEDULED_KEY);
    if (stored) {
      const ids = JSON.parse(stored);
      for (const id of ids) {
        await Notifications.cancelScheduledNotificationAsync(id);
      }
    }
    await AsyncStorage.removeItem(SCHEDULED_KEY);

    const weeklyId = await AsyncStorage.getItem('weekly_report_notification');
    if (weeklyId) {
      await Notifications.cancelScheduledNotificationAsync(weeklyId);
      await AsyncStorage.removeItem('weekly_report_notification');
    }
  } catch (e) {
    console.warn('Failed to cancel notifications:', e);
  }
}

/**
 * Get the last notification response (for handling taps).
 */
export function addNotificationResponseListener(callback) {
  return Notifications.addNotificationResponseReceivedListener(callback);
}
