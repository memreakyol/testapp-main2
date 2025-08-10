// app/auth/phone.tsx — submitBehavior + TR 10 hane sınırı + smooth UX
import React, { useEffect, useRef, useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, ActivityIndicator, Keyboard,
  UIManager, LayoutAnimation, Platform, Pressable, InteractionManager
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft } from 'lucide-react-native';
import { router } from 'expo-router';
import { AuthService } from '@/lib/auth';
import { Country, getCountries } from '@/lib/countries';
import CountryPickerModal from '@/components/CountryPickerModal';
import { userExistsByPhone } from '@/lib/users';

// Android için LayoutAnimation aç
if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const digitsOnly = (s: string) => String(s || '').replace(/\D/g, '');

// TR: +90 + 10 hane
const isValidTR = (local: string) => {
  let d = digitsOnly(local);
  if (d.startsWith('0')) d = d.slice(1);
  return (/^\+90\d{10}$/).test(`+90${d}`);
};

// Generic E.164 (10–15 hane)
const buildE164 = (local: string, phoneCode: string) => {
  const codeDigits = digitsOnly(phoneCode);
  let localDigits = digitsOnly(local);
  if (localDigits.startsWith('0')) localDigits = localDigits.slice(1);
  return `+${codeDigits}${localDigits}`;
};
const isValidGeneric = (e164: string) => /^\+\d{10,15}$/.test(e164);

export default function PhoneScreen() {
  const insets = useSafeAreaInsets();

  // Supabase verisi
  const [countries, setCountries] = useState<Country[]>([]);
  const [loadingCountries, setLoadingCountries] = useState(true);
  const [selected, setSelected] = useState<Country | null>(null);

  const [checking, setChecking] = useState(false); // “kayıtlı mı?” kontrolü sırasında
  const [sending,  setSending]  = useState(false); // OTP gönderimi sırasında
  

  // Form
  const [localNumber, setLocalNumber] = useState('');
  const [loading, setLoading] = useState(false);
  const [isValid, setIsValid] = useState(false);
  const inputRef = useRef<TextInput>(null);
  const ctaDisabled = !isValid || checking || sending;
  const ctaLabel = checking ? 'Checking…' : (sending ? 'Sending…' : 'Send code');

  // Modal state
  const [pickerOpen, setPickerOpen] = useState(false);

  // Ülkeleri çek
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        setLoadingCountries(true);
        const list = await getCountries();
        if (!mounted) return;
        setCountries(list);
        const tr = list.find(c => c.code === 'TR');
        setSelected(tr ?? list[0] ?? null);
      } catch (err) {
        console.error('[countries] fetch error', err);
        Alert.alert('Hata', 'Ülke listesi yüklenemedi.');
      } finally {
        if (mounted) {
          setLoadingCountries(false);
          setTimeout(() => inputRef.current?.focus(), 200);
        }
      }
    })();
    return () => { mounted = false; };
  }, []);

  // Geçerlilik hesapla (smooth)
  useEffect(() => {
    if (!selected) return setIsValid(false);
    let nextValid = false;
    if (selected.code === 'TR') {
      nextValid = isValidTR(localNumber);
    } else {
      const e164 = buildE164(localNumber, selected.phone_code);
      nextValid = isValidGeneric(e164);
    }
    if (nextValid !== isValid) {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setIsValid(nextValid);
    }
  }, [localNumber, selected]);

  // OTP iste
// app/auth/phone.tsx içinde
const onRequestOtp = async () => {
  if (checking || sending) return;          // double tap / yarış önleme
  if (!selected) return;

  // 1) E164 hazırla + son format kontrolü
  const e164 = selected.code === 'TR'
    ? (() => {
        let d = digitsOnly(localNumber);
        if (d.startsWith('0')) d = d.slice(1);
        return `+90${d}`;
      })()
    : buildE164(localNumber, selected.phone_code);

  const ok = selected.code === 'TR'
    ? /^\+90\d{10}$/.test(e164)
    : isValidGeneric(e164);

  if (!ok) {
    Alert.alert('Hatalı numara', 'Lütfen geçerli bir telefon numarası giriniz.');
    return;
  }

  // 2) RPC ile kullanıcı var mı?
  try {
    console.log('[phone] exists-check start', e164);
    setChecking(true);
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);

    const { exists, error } = await userExistsByPhone(e164);
    console.log('[phone] exists-check result', { exists, error });

    setChecking(false);

    if (error) {
      Alert.alert('Bağlantı sorunu', 'Şu an kontrol edemiyoruz. Lütfen tekrar deneyin.');
      return;                                 // ❗ OTP yok
    }

    if (!exists) {
      Alert.alert(
        'Kullanıcı bulunamadı',
        'Bu telefon numarasıyla kayıtlı kullanıcı yok.',
        [{ text: 'Tamam', onPress: () => router.replace('/') }]
      );
      return;                                 // ❗ OTP yok
    }
  } catch (e) {
    setChecking(false);
    console.warn('[phone] exists-check exception', e);
    Alert.alert('Bağlantı sorunu', 'Lütfen daha sonra tekrar deneyin.');
    return;                                   // ❗ OTP yok
  }

  // 3) Buraya SADECE kullanıcı varsa gelinir → OTP iste
  try {
    setSending(true);
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);

    const res = await AuthService.requestOTP(e164);
    if (!res.success) {
      // Buradaki hata şu an “Unsupported phone provider” olabilir — provider kurulunca düzelecek
      Alert.alert('Hata', String(res.error ?? 'OTP isteği başarısız'));
      return;
    }
    router.push({ pathname: '/auth/verify', params: { phone: e164 } });
  } finally {
    setSending(false);
  }
};


  const displayCode = selected?.phone_code ?? '+';
  const displayFlag = selected?.flag ?? '🌍';

  return (
    <SafeAreaView style={styles.root}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: Math.max(insets.top, 8) }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <ArrowLeft size={24} color="#2D2D2D" />
        </TouchableOpacity>
      </View>

      {/* Body (Pressable: boş alana dokununca klavye kapanır) */}
      <Pressable style={{ flex: 1 }} onPress={Keyboard.dismiss}>
        <View style={styles.body}>
          <Text style={styles.title}>Enter your phone</Text>
          <Text style={styles.subtitle}>We’ll send you a verification code</Text>

          <View style={styles.inputRow}>
            <TouchableOpacity
              style={styles.ccBox}
              onPress={() => {
                inputRef.current?.blur();
                Keyboard.dismiss();
                setPickerOpen(true);
              }}
              activeOpacity={0.7}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              {loadingCountries ? (
                <ActivityIndicator />
              ) : (
                <Text style={styles.ccText}>{displayFlag} {displayCode}</Text>
              )}
            </TouchableOpacity>

            <TextInput
              ref={inputRef}
              style={[
                styles.input,
                selected?.code === 'TR'
                  ? (isValid ? styles.inputOk : styles.inputWarn)
                  : null,
              ]}
              value={localNumber}
              onChangeText={(t) => {
                let digits = digitsOnly(t);
                if (selected?.code === 'TR') {
                  digits = digits.slice(0, 10); // TR → maksimum 10 hane (5xxxxxxxxx)
                }
                setLocalNumber(digits);
              }}
              placeholder={selected?.code === 'TR' ? '5xx xxx xx xx' : 'phone number'}
              keyboardType="phone-pad"
              textContentType="telephoneNumber"
              returnKeyType="done"
              // deprecated yerine:
              submitBehavior="blurAndSubmit"
              onSubmitEditing={onRequestOtp}
              // TR için görsel yardımcı: kullanıcı 10 haneye ulaşmadan uyarı rengi (styles.inputWarn)
              maxLength={selected?.code === 'TR' ? 10 : undefined}
            />
          </View>

          <TouchableOpacity
            style={[styles.cta, ctaDisabled && styles.ctaDisabled]}
            onPress={onRequestOtp}
            disabled={ctaDisabled}
          >
            <Text style={styles.ctaText}>{loading ? 'Sending…' : 'Send code'}</Text>
          </TouchableOpacity>
        </View>
      </Pressable>

      {/* Footer */}
      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        <Text style={styles.terms}>
          By signing up, you agree to our <Text style={styles.link}>Terms</Text>. See how we use your data in our{' '}
          <Text style={styles.link}>Privacy Policy</Text>.
        </Text>
      </View>

      {/* Country Picker Modal */}
      <CountryPickerModal
        visible={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSelect={(c) => {
          LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
          setSelected(c);
          setPickerOpen(false);
          // Modal kapandıktan sonra soft focus → klavye otomatik açılır
          InteractionManager.runAfterInteractions(() => {
            setTimeout(() => inputRef.current?.focus(), 140);
          });
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFCC02' },

  header: { paddingHorizontal: 24, paddingBottom: 10 },
  backButton: { width: 40, height: 40, justifyContent: 'center' },

  body: { paddingHorizontal: 24, paddingTop: 8 },
  title: { fontSize: 28, fontWeight: '800', color: '#2D2D2D', marginBottom: 8 },
  subtitle: { fontSize: 15, color: '#2D2D2D', opacity: 0.8, marginBottom: 18 },

  inputRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 },
  ccBox: {
    backgroundColor: '#fff',
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#2D2D2D',
    minWidth: 98,
  },
  ccText: { fontSize: 16, fontWeight: '700', color: '#2D2D2D' },

  input: {
    flex: 1, backgroundColor: '#fff', borderRadius: 14, paddingHorizontal: 14,
    height: 52, fontSize: 18, color: '#2D2D2D', borderWidth: 1.5, borderColor: '#2D2D2D',
  },
  inputWarn: { borderColor: '#9CA3AF' },
  inputOk: { borderColor: '#10B981' },

  cta: { backgroundColor: '#2D2D2D', borderRadius: 16, paddingVertical: 14, alignItems: 'center', marginTop: 8 },
  ctaDisabled: { backgroundColor: '#A8A8A8' },
  ctaText: { color: '#fff', fontSize: 16, fontWeight: '700' },

  footer: { paddingHorizontal: 24, paddingTop: 12 },
  terms: { fontSize: 12, color: '#2D2D2D', textAlign: 'center', opacity: 0.7, lineHeight: 16 },
  link: { textDecorationLine: 'underline', fontWeight: '500' },
});
