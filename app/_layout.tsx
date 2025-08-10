import 'react-native-gesture-handler';
import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFrameworkReady } from '@/hooks/useFrameworkReady';
import { AuthProvider } from '@/hooks/useAuth';
import * as Notifications from 'expo-notifications';


Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});


export default function RootLayout() {
  useFrameworkReady();

  useEffect(() => {
    // Configure notification categories
    Notifications.setNotificationCategoryAsync('match', [
      {
        identifier: 'view_match',
        buttonTitle: 'Eşleşmeyi Gör',
        options: { opensAppToForeground: true },
      },
    ]);

    Notifications.setNotificationCategoryAsync('message', [
      {
        identifier: 'reply',
        buttonTitle: 'Yanıtla',
        textInput: { submitButtonTitle: 'Gönder', placeholder: 'Mesajını yaz...' },
      },
    ]);
  }, []);

  return (
    <AuthProvider>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="welcome" />
        <Stack.Screen name="auth/signup" />
        <Stack.Screen name="auth/signin" />
        <Stack.Screen name="auth/phone" />
        <Stack.Screen name="auth/verify" />
        <Stack.Screen name="onboarding/profile" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="chat/[matchId]" />
        <Stack.Screen name="premium" />
        <Stack.Screen name="settings" />
        <Stack.Screen name="+not-found" />
      </Stack>
      <StatusBar style="auto" />
    </AuthProvider>
  );
}