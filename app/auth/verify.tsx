// app/auth/verify.tsx
import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Animated,
  Keyboard,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import { AuthService } from '@/lib/auth';
import { supabase } from '@/lib/supabase';

export default function VerifyScreen() {
  // URL param
  const { phone: rawPhone } = useLocalSearchParams<{ phone?: string | string[] }>();
  const phone = String(Array.isArray(rawPhone) ? rawPhone[0] : rawPhone || '');

  const insets = useSafeAreaInsets();
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);

  // Animasyon + odak
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const codeInputRef = useRef<TextInput>(null);

  useEffect(() => {
    Animated.timing(fadeAnim, { toValue: 1, duration: 300, useNativeDriver: true }).start();
    const t = setTimeout(() => codeInputRef.current?.focus(), 300);
    return () => clearTimeout(t);
  }, [fadeAnim]);

  const handleCodeChange = (text: string) => {
    const numbers = text.replace(/\D/g, '');
    setCode(numbers);
    if (numbers.length === 6) handleVerify(numbers);
  };

  const handleVerify = async (verificationCode?: string) => {
    const codeToVerify = verificationCode ?? code;

    if (codeToVerify.length !== 6) {
      Alert.alert('Incomplete Code', 'Please enter the 6-digit verification code');
      return;
    }

    setLoading(true);
    Keyboard.dismiss();

    try {
      // 1) Supabase OTP verify
      const result = await AuthService.verifyOTP(phone, codeToVerify);

      if (!result.success) {
        Alert.alert('Wrong Code', String(result.error ?? 'Verification code is incorrect'));
        setCode('');
        setLoading(false);
        return;
      }

      // 2) Session / user al
      const [{ data: sessionData }, { data: userData }] = await Promise.all([
        supabase.auth.getSession(),
        supabase.auth.getUser(),
      ]);

      const session = sessionData?.session ?? null;
      const user = userData?.user ?? session?.user ?? null;
      const userId = user?.id ?? null;

      if (!session || !userId) {
        Alert.alert('Error', 'A valid session could not be created.');
        setCode('');
        setLoading(false);
        return;
      }

      // 3) Profil tamam mı? (RLS varsa kendi satırını okuyabilir)
      const { data: existingProfile, error: profileErr } = await supabase
        .from('profiles') // sende tablo adı farklıysa burada düzelt
        .select('is_complete')
        .eq('user_id', userId)
        .single();

      if (profileErr) {
        // Profil okunamazsa akışı kesme; onboarding'e alırız
        console.warn('[profiles] select error:', profileErr);
      }

      if (existingProfile?.is_complete) {
        router.replace('/(tabs)/discover');
      } else {
        router.replace('/onboarding/profile');
      }
    } catch (e) {
      console.error('[verify] error', e);
      Alert.alert('Error', 'Something went wrong');
      setCode('');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setResendLoading(true);
    try {
      const result = await AuthService.resendOTP(phone);
      if (!result.success) {
        Alert.alert('Error', String(result.error ?? 'Could not resend code'));
      } else {
        Alert.alert('Code Sent', 'A new verification code has been sent');
      }
    } catch {
      Alert.alert('Error', 'Could not resend code');
    } finally {
      setResendLoading(false);
    }
  };

  // TR görünümü için senin formatın kalsın (phone zaten +90… geliyor)
  const formatPhoneDisplay = (phoneNumber: string) => {
    if (!phoneNumber) return '';
    const cleanPhone = phoneNumber.replace('+90', '');
    if (cleanPhone.length <= 3) return cleanPhone;
    if (cleanPhone.length <= 6) return `${cleanPhone.slice(0, 3)} ${cleanPhone.slice(3)}`;
    if (cleanPhone.length <= 8)
      return `${cleanPhone.slice(0, 3)} ${cleanPhone.slice(3, 6)} ${cleanPhone.slice(6)}`;
    return `${cleanPhone.slice(0, 3)} ${cleanPhone.slice(3, 6)} ${cleanPhone.slice(6, 8)} ${cleanPhone.slice(8, 10)}`;
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={insets.top + 8}
      >
        <Animated.View style={[styles.content, { opacity: fadeAnim }]}>
          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
              <ArrowLeft size={24} color="#2D2D2D" />
            </TouchableOpacity>
          </View>

          {/* Title */}
          <View style={styles.titleContainer}>
            <Text style={styles.title}>Almost there!</Text>
            <Text style={styles.subtitle}>
              Enter the 6-digit code we sent to{'\n'}+90 {formatPhoneDisplay(phone)}
            </Text>
          </View>

          {/* Code Input */}
          <View style={styles.codeContainer}>
            <TextInput
              ref={codeInputRef}
              style={styles.codeInput}
              value={code}
              onChangeText={handleCodeChange}
              keyboardType="number-pad"
              placeholder="• • • • • •"
              placeholderTextColor="rgba(45, 45, 45, 0.3)"
              maxLength={6}
              returnKeyType="done"
              textAlign="center"
              autoFocus
              submitBehavior="blurAndSubmit"
              onSubmitEditing={() => handleVerify()}
            />

            <TouchableOpacity style={styles.resendButton} onPress={handleResend} disabled={resendLoading}>
              <Text style={styles.resendText}>{resendLoading ? 'Sending...' : 'Resend code'}</Text>
            </TouchableOpacity>
          </View>
        </Animated.View>

        {/* Continue Button - Fixed at bottom */}
        <View style={styles.bottomSection}>
          <TouchableOpacity
            style={[styles.continueButton, (code.length < 6 || loading) && styles.disabledButton]}
            onPress={() => handleVerify()}
            disabled={code.length < 6 || loading}
            activeOpacity={0.85}
          >
            <View style={styles.continueButtonContent}>
              <Text style={styles.continueButtonText}>{loading ? 'Verifying...' : 'Continue'}</Text>
              {!loading && (
                <View style={styles.arrowContainer}>
                  <Text style={styles.arrow}>→</Text>
                </View>
              )}
            </View>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFCC02' },
  keyboardView: { flex: 1 },
  content: { flex: 1, paddingHorizontal: 24 },
  header: { paddingTop: 10, paddingBottom: 20 },
  backButton: { width: 40, height: 40, justifyContent: 'center' },
  titleContainer: { marginBottom: 60 },
  title: { fontSize: 28, fontWeight: '800', color: '#2D2D2D', marginBottom: 12, letterSpacing: -0.5 },
  subtitle: { fontSize: 16, color: '#2D2D2D', lineHeight: 22, opacity: 0.8 },
  codeContainer: { alignItems: 'center' },
  codeInput: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 20,
    paddingVertical: 20,
    fontSize: 24,
    fontWeight: '700',
    color: '#2D2D2D',
    letterSpacing: 8,
    textAlign: 'center',
    width: 200,
    marginBottom: 24,
    borderWidth: 2,
    borderColor: '#2D2D2D',
  },
  resendButton: { paddingVertical: 12, paddingHorizontal: 16 },
  resendText: { fontSize: 16, color: '#2D2D2D', fontWeight: '600', textDecorationLine: 'underline' },
  bottomSection: { paddingHorizontal: 24, paddingBottom: 40 },
  continueButton: { backgroundColor: '#2D2D2D', borderRadius: 24, paddingVertical: 16, alignItems: 'center' },
  disabledButton: { backgroundColor: '#CCCCCC' },
  continueButtonContent: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  continueButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '600', letterSpacing: 0.2 },
  arrowContainer: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  arrow: { color: '#FFFFFF', fontSize: 14, fontWeight: 'bold' },
});
