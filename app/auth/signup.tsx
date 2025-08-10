// app/auth/signup.tsx — Create Account ekranı, ülke seçici navigate ile
import React, { useEffect, useRef, useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator, Keyboard, Alert,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft } from 'lucide-react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Country, getCountries } from '@/lib/countries';
// Gerekliyse kendi Auth servislerini import edebilirsin
// import { AuthService } from '@/lib/auth';

const digitsOnly = (s: string) => String(s || '').replace(/\D/g, '');

export default function SignUpScreen() {
  const insets = useSafeAreaInsets();

  // Form alanları (örnek)
  const [fullName, setFullName] = useState('');
  const [phoneLocal, setPhoneLocal] = useState(''); // ülke kodu hariç yerel numara
  const [loading, setLoading] = useState(false);

  // Ülke seçimi (Supabase’ten liste çekmek için)
  const [countries, setCountries] = useState<Country[]>([]);
  const [loadingCountries, setLoadingCountries] = useState(true);
  const [selectedCountry, setSelectedCountry] = useState<Country | null>(null);

  // selectCountry ekranından dönen paramlar
  const params = useLocalSearchParams<{
    preselect?: string;
    preselect_code?: string;
    preselect_flag?: string;
  }>();

  const phoneRef = useRef<TextInput>(null);

  // Ülkeleri çek
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        setLoadingCountries(true);
        const list = await getCountries(); // Supabase sorgusu
        if (!mounted) return;
        setCountries(list);
        // Varsayılan TR ya da ilk ülke
        const tr = list.find(c => c.code === 'TR');
        setSelectedCountry(tr ?? list[0] ?? null);
      } catch (err) {
        console.error('[signup] countries fetch error', err);
        Alert.alert('Hata', 'Ülke listesi yüklenemedi.');
      } finally {
        if (mounted) {
          setLoadingCountries(false);
          setTimeout(() => phoneRef.current?.focus(), 250);
        }
      }
    })();
    return () => { mounted = false; };
  }, []);

  // selectCountry’den dönüşte paramları işle
  useFocusEffect(
    React.useCallback(() => {
      if (!countries.length) return;
      if (params?.preselect) {
        const found = countries.find(c => c.code === String(params.preselect));
        if (found) {
          setSelectedCountry(found);
        } else if (params.preselect_code) {
          setSelectedCountry(prev => prev ? prev : {
            id: -1,
            name: 'Selected',
            code: String(params.preselect),
            phone_code: String(params.preselect_code),
            flag: params.preselect_flag || '🌍',
          } as any);
        }
      }
    }, [countries, params?.preselect, params?.preselect_code, params?.preselect_flag])
  );

  const onCreateAccount = async () => {
    if (!fullName.trim()) {
      Alert.alert('Eksik bilgi', 'Lütfen adınızı girin.');
      return;
    }
    if (!selectedCountry) {
      Alert.alert('Eksik bilgi', 'Lütfen ülke seçin.');
      return;
    }
    if (digitsOnly(phoneLocal).length < 6) {
      Alert.alert('Hatalı numara', 'Lütfen geçerli bir telefon numarası girin.');
      return;
    }

    // Burada gerekli kayıt/OTP vs. akışını başlat
    // setLoading(true);
    // try {
    //   const phoneE164 = normalizeToE164(phoneLocal, selectedCountry.phone_code);
    //   const res = await AuthService.requestOTP(phoneE164);
    //   ...
    // } finally {
    //   setLoading(false);
    // }

    Alert.alert('Tamam', 'Create account akışını burada sürdürebilirsin.');
  };

  const displayCode = selectedCountry?.phone_code ?? '+';
  const displayFlag = selectedCountry?.flag ?? '🌍';

  return (
    <SafeAreaView style={styles.root}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: Math.max(insets.top, 8) }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <ArrowLeft size={24} color="#2D2D2D" />
        </TouchableOpacity>
      </View>

      {/* Body */}
      <View style={styles.body}>
        <Text style={styles.title}>Create an account</Text>
        <Text style={styles.subtitle}>Please enter your details</Text>

        {/* Ad Soyad */}
        <View style={styles.field}>
          <Text style={styles.label}>Full name</Text>
          <TextInput
            style={styles.input}
            value={fullName}
            onChangeText={setFullName}
            placeholder="Your name"
            returnKeyType="next"
          />
        </View>

        {/* Ülke + telefon */}
        <View style={[styles.field, { marginTop: 12 }]}>
          <Text style={styles.label}>Phone</Text>

          <View style={styles.phoneRow}>
            {/* Ülke seçici (navigate) */}
            <TouchableOpacity
              style={styles.ccBox}
              onPress={() => {
                Keyboard.dismiss();
                router.push({ pathname: '/auth/selectCountry', params: { returnTo: '/auth/signup' } } as any);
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
              ref={phoneRef}
              style={[styles.input, { flex: 1 }]}
              value={phoneLocal}
              onChangeText={t => setPhoneLocal(digitsOnly(t))}
              placeholder={selectedCountry?.code === 'TR' ? '5xx xxx xx xx' : 'phone number'}
              keyboardType="phone-pad"
              textContentType="telephoneNumber"
              returnKeyType="done"
            />
          </View>
        </View>

        <TouchableOpacity
          style={[styles.cta, loading && styles.ctaDisabled]}
          onPress={onCreateAccount}
          disabled={loading}
        >
          <Text style={styles.ctaText}>{loading ? 'Please wait…' : 'Create account'}</Text>
        </TouchableOpacity>
      </View>

      {/* Footer (opsiyonel) */}
      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        <Text style={styles.terms}>
          By signing up, you agree to our <Text style={styles.link}>Terms</Text>. See how we use your data in our{' '}
          <Text style={styles.link}>Privacy Policy</Text>.
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFCC02' },

  header: { paddingHorizontal: 24, paddingBottom: 10 },
  backButton: { width: 40, height: 40, justifyContent: 'center' },

  body: { flex: 1, paddingHorizontal: 24, paddingTop: 8 },
  title: { fontSize: 28, fontWeight: '800', color: '#2D2D2D', marginBottom: 8 },
  subtitle: { fontSize: 15, color: '#2D2D2D', opacity: 0.8, marginBottom: 18 },

  field: { marginBottom: 8 },
  label: { fontSize: 13, color: '#333', marginBottom: 6, fontWeight: '600' },

  phoneRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },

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
    backgroundColor: '#fff',
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 52,
    fontSize: 16,
    color: '#2D2D2D',
    borderWidth: 1.5,
    borderColor: '#2D2D2D',
  },

  cta: { backgroundColor: '#2D2D2D', borderRadius: 16, paddingVertical: 14, alignItems: 'center', marginTop: 16 },
  ctaDisabled: { backgroundColor: '#A8A8A8' },
  ctaText: { color: '#fff', fontSize: 16, fontWeight: '700' },

  footer: { paddingHorizontal: 24, paddingTop: 12 },
  terms: { fontSize: 12, color: '#2D2D2D', textAlign: 'center', opacity: 0.7, lineHeight: 16 },
  link: { textDecorationLine: 'underline', fontWeight: '500' },
});
