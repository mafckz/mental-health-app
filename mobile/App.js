/**
 * Mental Health App — Main Entry Point
 * React Native (Expo) Cross-Platform Mobile App
 *
 * Navigation:
 *   Auth (login/register) → MainMenu → BDITest / EmotionDiary / EmotionAnalysis / Processing / Music
 */
import React, { useState, useEffect, useRef } from 'react';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import api from './services/api';
import { requestPermissions, scheduleEmotionReminders, scheduleWeeklyReportReminder, addNotificationResponseListener, cancelAllReminders } from './services/notifications';

import AuthScreen from './screens/AuthScreen';
import MainMenu from './screens/MainMenu';
import BDITestScreen from './screens/BDITest';
import EmotionDiaryScreen from './screens/EmotionDiary';
import EmotionAnalysisScreen from './screens/EmotionAnalysis';
import ProcessingScreen from './screens/Processing';
import MusicScreen from './screens/Music';

import { COLORS } from './services/theme';

const Stack = createNativeStackNavigator();

export default function App() {
  const [isAuth, setIsAuth] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const notificationListener = useRef();

  useEffect(() => {
    // Quick init — skip notifications for web debug
    initApp();
    return () => {
      if (notificationListener.current) {
        notificationListener.current.remove();
      }
    };
  }, []);

  const initApp = async () => {
    try {
      await api.init();
      if (api.isAuthenticated()) {
        try { await api.getMe(); setIsAuth(true); }
        catch (e) { await api.logout(); setIsAuth(false); }
      } else {
        setIsAuth(false);
      }
    } catch (e) {
      console.warn('Init error:', e);
      setIsAuth(false);
    } finally {
      setIsLoading(false);
    }
  };

  const setupNotifications = async () => {
    try {
      const hasPermission = await requestPermissions();
      if (!hasPermission) return;

      // Set up notification tap handler
      notificationListener.current = addNotificationResponseListener((response) => {
        const screen = response.notification.request.content.data?.screen;
        // Navigation will be handled by the navigator
        console.log('Notification tapped:', screen);
      });

      // Schedule emotion diary reminders
      const schedule = await api.getNotificationSchedule();
      if (schedule) {
        await scheduleEmotionReminders(schedule);
      }

      // Schedule weekly report reminder (Monday 8am)
      await scheduleWeeklyReportReminder();
    } catch (e) {
      console.warn('Notification setup failed:', e);
    }
  };

  const handleAuthSuccess = async () => {
    setIsAuth(true);
    await setupNotifications();
  };

  if (isLoading) {
    // Splash screen would go here
    return null;
  }

  return (
    <NavigationContainer>
      <StatusBar style="dark" />
      <Stack.Navigator
        screenOptions={{
          headerStyle: {
            backgroundColor: COLORS.bg,
          },
          headerTintColor: COLORS.text,
          headerTitleStyle: {
            fontWeight: '600',
          },
          headerShadowVisible: false,
          contentStyle: {
            backgroundColor: COLORS.bg,
          },
        }}
      >
        {!isAuth ? (
          // Auth flow
          <Stack.Screen
            name="Auth"
            options={{ headerShown: false }}
          >
            {(props) => <AuthScreen {...props} onAuthSuccess={handleAuthSuccess} />}
          </Stack.Screen>
        ) : (
          // Main app flow
          <>
            <Stack.Screen
              name="MainMenu"
              component={MainMenu}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="BDITest"
              component={BDITestScreen}
              options={{
                title: 'Тест на депрессию',
                headerBackTitle: 'Меню',
              }}
            />
            <Stack.Screen
              name="EmotionDiary"
              component={EmotionDiaryScreen}
              options={{
                title: 'Дневник эмоций',
                headerBackTitle: 'Меню',
              }}
            />
            <Stack.Screen
              name="EmotionAnalysis"
              component={EmotionAnalysisScreen}
              options={{
                title: 'Аналитика',
                headerBackTitle: 'Назад',
              }}
            />
            <Stack.Screen
              name="Processing"
              component={ProcessingScreen}
              options={{
                title: 'Проработка',
                headerBackTitle: 'Меню',
              }}
            />
            <Stack.Screen
              name="Music"
              component={MusicScreen}
              options={{
                title: 'Фоновая музыка',
                headerBackTitle: 'Меню',
              }}
            />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
