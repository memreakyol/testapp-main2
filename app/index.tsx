import React, { useEffect, useState, useRef } from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { router } from 'expo-router';
import { Colors } from '@/constants/Colors';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/lib/supabase';

export default function IndexScreen() {
  const { user, loading: authLoading } = useAuth();
  const [checking, setChecking] = useState(true);
  const mounted = useRef(true);

  useEffect(() => {
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    if (!authLoading) {
      checkUserStatus();
    }
  }, [user, authLoading]);

  const checkUserStatus = async () => {
    try {
      if (!mounted.current) return;
      
      if (!user) {
        // Not authenticated, go to welcome
        setChecking(false);
        router.replace('/welcome');
        return;
      }

      // Check if user has completed profile
      const { data: profile } = await supabase
        .from('profiles')
        .select('is_complete')
        .eq('user_id', user.id)
        .single();

      if (!mounted.current) return;
      
      setChecking(false);
      
      if (profile?.is_complete) {
        // Profile complete, go to main app
        router.replace('/(tabs)/discover');
      } else {
        // Profile incomplete, go to onboarding
        router.replace('/onboarding/profile');
      }
    } catch (error) {
      console.error('Error checking user status:', error);
      setChecking(false);
      router.replace('/welcome');
    }
  };

  if (authLoading || checking) {
    return (
      <View style={styles.container}>
        <Text style={styles.logo}>🐝</Text>
        <Text style={styles.brandName}>BeeLine</Text>
        <ActivityIndicator size="large" color={Colors.primary} style={styles.loader} />
      </View>
    );
  }

  return null;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.background,
  },
  logo: {
    fontSize: 80,
    marginBottom: 16,
  },
  brandName: {
    fontSize: 36,
    fontWeight: 'bold',
    color: Colors.primary,
    letterSpacing: -1,
    marginBottom: 40,
  },
  loader: {
    marginTop: 20,
  },
});