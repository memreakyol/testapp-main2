import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Alert, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { ArrowLeft, Users, Apple } from 'lucide-react-native';
import { AuthService } from '@/lib/auth';

export default function SignInScreen() {
  const [showOtherMethods, setShowOtherMethods] = useState(false);
  const slideAnim = useRef(new Animated.Value(0)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const buttonOpacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 400,
      useNativeDriver: true,
    }).start();
  }, []);

  const handleQuickSignIn = () => {
    router.push('/auth/phone');
  };

  const handleOtherMethods = () => {
    setShowOtherMethods(true);
    
    // Animate existing buttons out and new buttons in
    Animated.parallel([
      Animated.timing(buttonOpacity, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start();
  };

  
const onApple = async () => {
  if (Platform.OS !== 'ios') {
    Alert.alert('Sadece iOS', 'Apple ile giriş yalnızca iOS’ta kullanılabilir.');
    return;
  }
  const res = await AuthService.signInWithApple();
  if (!res.success) return Alert.alert('Hata', String(res.error || 'Apple giriş hatası'));
  //router.replace('/(tabs)/discover');
};

const onFacebook = async () => {
  const res = await AuthService.signInWithFacebook();
  if (!res.success) return Alert.alert('Hata', String(res.error || 'Facebook giriş hatası'));
  //router.replace('/(tabs)/discover');
};

const handlePhoneNumber = () => {
    router.push('/auth/phone');
  };

  return (
    <SafeAreaView style={styles.container}>
      <Animated.View style={[styles.content, { opacity: fadeAnim }]}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <ArrowLeft size={24} color="#2D2D2D" />
          </TouchableOpacity>
        </View>

        {/* Logo and Brand */}
        <View style={styles.logoContainer}>
          <View style={styles.logoIcon}>
            <Text style={styles.logoText}>🐝</Text>
          </View>
          <Text style={styles.brandName}>Bumble</Text>
          <Text style={styles.tagline}>Find your person</Text>
        </View>

        {/* Sign In Message */}
        <View style={styles.messageContainer}>
          <Text style={styles.message}>You last signed in with a cell phone number</Text>
        </View>

        {/* Action Buttons */}
        <View style={styles.actionContainer}>
          {!showOtherMethods ? (
            <Animated.View style={[styles.initialButtons, { opacity: buttonOpacity }]}>
              <TouchableOpacity
                style={styles.quickSignInButton}
                onPress={handleQuickSignIn}
              >
                <Users size={20} color="#2D2D2D" />
                <Text style={styles.quickSignInText}>Quick sign in</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.otherMethodsButton}
                onPress={handleOtherMethods}
              >
                <Text style={styles.otherMethodsText}>Continue with other methods</Text>
              </TouchableOpacity>
            </Animated.View>
          ) : (
            <Animated.View
              style={[
                styles.methodsContainer,
                {
                  transform: [{
                    translateY: slideAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [30, 0],
                    })
                  }],
                  
                }
              ]}
            >
              <TouchableOpacity
                style={styles.quickSignInButton}
                onPress={handleQuickSignIn}
              >
                <Users size={20} color="#2D2D2D" />
                <Text style={styles.quickSignInText}>Quick sign in</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.appleButton} onPress={onApple}>
                <Apple size={20} color="#FFFFFF" fill="#FFFFFF" />
                <Text style={styles.appleButtonText}>Continue with Apple ID</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.facebookButton} onPress={onFacebook}>
                <View style={styles.facebookIcon}>
                  <Text style={styles.facebookIconText}>f</Text>
                </View>
                <Text style={styles.facebookButtonText}>Continue with Facebook</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.phoneButton}
                onPress={handlePhoneNumber}
              >
                <Text style={styles.phoneButtonText}>Use cell phone number</Text>
              </TouchableOpacity>
            </Animated.View>
          )}
        </View>

        {/* Spacer */}
        <View style={styles.spacer} />

        {/* Terms - Fixed at bottom */}
        <View style={styles.termsContainer}>
          <Text style={styles.termsText}>
            By signing up, you agree to our{' '}
            <Text style={styles.termsLink}>Terms</Text>. See how we use{'\n'}
            your data in our{' '}
            <Text style={styles.termsLink}>Privacy Policy</Text>.{'\n'}
            <Text style={styles.facebookNote}>We never post to Facebook.</Text>
          </Text>
        </View>
      </Animated.View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFCC02',
  },
  content: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 24,
    paddingTop: 10,
    paddingBottom: 20,
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
  },
  logoContainer: {
    alignItems: 'center',
    marginTop: 40,
    marginBottom: 60,
  },
  logoIcon: {
    width: 80,
    height: 80,
    backgroundColor: '#2D2D2D',
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 4,
  },
  logoText: {
    fontSize: 40,
  },
  brandName: {
    fontSize: 48,
    fontWeight: '800',
    color: '#2D2D2D',
    letterSpacing: -1.5,
    marginBottom: 8,
  },
  tagline: {
    fontSize: 20,
    fontWeight: '600',
    color: '#2D2D2D',
    letterSpacing: -0.3,
    opacity: 0.9,
  },
  messageContainer: {
    alignItems: 'center',
    marginBottom: 40,
    paddingHorizontal: 24,
  },
  message: {
    fontSize: 16,
    color: '#2D2D2D',
    textAlign: 'center',
    opacity: 0.8,
    fontWeight: '500',
    lineHeight: 22,
  },
  actionContainer: {
    paddingHorizontal: 24,
    minHeight: 200,
  },
  initialButtons: {
    gap: 12,
  },
  quickSignInButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    paddingVertical: 16,
    gap: 8,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  quickSignInText: {
    color: '#2D2D2D',
    fontSize: 16,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  otherMethodsButton: {
    alignItems: 'center',
    paddingVertical: 16,
    marginTop: 8,
  },
  otherMethodsText: {
    color: '#2D2D2D',
    fontSize: 16,
    fontWeight: '600',
    textDecorationLine: 'underline',
    opacity: 0.9,
  },
  methodsContainer: {
    gap: 12,
  },
  appleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#2D2D2D',
    borderRadius: 24,
    paddingVertical: 16,
    gap: 8,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
  },
  appleButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  facebookButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1877F2',
    borderRadius: 24,
    paddingVertical: 16,
    gap: 8,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
  },
  facebookIcon: {
    width: 20,
    height: 20,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  facebookIconText: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#1877F2',
  },
  facebookButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  phoneButton: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    paddingVertical: 16,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  phoneButtonText: {
    color: '#2D2D2D',
    fontSize: 16,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  spacer: {
    flex: 1,
  },
  termsContainer: {
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingBottom: 20,
  },
  termsText: {
    fontSize: 12,
    color: '#2D2D2D',
    textAlign: 'center',
    lineHeight: 16,
    opacity: 0.7,
    fontWeight: '400',
  },
  termsLink: {
    textDecorationLine: 'underline',
    fontWeight: '500',
  },
  facebookNote: {
    fontWeight: '500',
    opacity: 0.8,
  },
});