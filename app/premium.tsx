import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { ArrowLeft, Crown, Heart, Eye, Clock, RotateCcw, Zap, Check } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors } from '@/constants/Colors';
import { useAuth } from '@/hooks/useAuth';

const PREMIUM_FEATURES = [
  {
    icon: Heart,
    title: 'Seni Beğenenleri Gör',
    description: 'Kim seni beğendi öğren ve şansı kaçırma',
  },
  {
    icon: RotateCcw,
    title: 'Sınırsız Geri Al',
    description: 'Yanlış geçişleri geri al, fırsatları yakala',
  },
  {
    icon: Clock,
    title: 'Süre Uzatma',
    description: 'Eşleşmelerine ekstra 24 saat kazan',
  },
  {
    icon: Eye,
    title: 'Gelişmiş Filtreler',
    description: 'Boy, eğitim, alışkanlıklar ve daha fazlası',
  },
];

const PREMIUM_PLUS_FEATURES = [
  {
    icon: Zap,
    title: 'Aylık Spotlight',
    description: 'Her ay bedava Spotlight ile öne çık',
  },
  {
    icon: Heart,
    title: 'Aylık SuperSwipe',
    description: 'Her ay bedava SuperSwipe paketi',
  },
];

export default function PremiumScreen() {
  const { user } = useAuth();
  const [selectedPlan, setSelectedPlan] = useState<'premium' | 'premium_plus'>('premium');
  const [currentSubscription, setCurrentSubscription] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user) {
      loadCurrentSubscription();
    }
  }, [user]);

  const loadCurrentSubscription = async () => {
    if (!user) return;

    try {
      const { data } = await supabase
        .from('subscriptions')
        .select('tier, status, current_period_end')
        .eq('user_id', user.id)
        .single();

      setCurrentSubscription(data);
    } catch (error) {
      console.error('Error loading subscription:', error);
    }
  };

  const handlePurchase = async () => {
    if (!user) return;

    Alert.alert(
      'Premium Satın Al',
      'Ödeme işlemi için Stripe entegrasyonu gerekiyor. Şu anda demo modunda çalışıyoruz.',
      [
        { text: 'İptal', style: 'cancel' },
        { 
          text: 'Demo Aktifleştir', 
          onPress: () => activateDemoPremium() 
        }
      ]
    );
  };

  const activateDemoPremium = async () => {
    if (!user) return;

    setLoading(true);
    try {
      const endDate = new Date();
      endDate.setMonth(endDate.getMonth() + 1);

      const { error } = await supabase
        .from('subscriptions')
        .upsert({
          user_id: user.id,
          tier: selectedPlan,
          status: 'active',
          current_period_end: endDate.toISOString(),
          features: selectedPlan === 'premium' ? {
            liked_you: true,
            unlimited_backtrack: true,
            unlimited_extend: true,
            advanced_filters: true,
          } : {
            liked_you: true,
            unlimited_backtrack: true,
            unlimited_extend: true,
            advanced_filters: true,
            monthly_spotlight: true,
            monthly_superswipes: true,
          },
        });

      if (error) throw error;

      Alert.alert('Başarılı! 🎉', 'Premium aboneliğin aktifleştirildi!', [
        { text: 'Harika!', onPress: () => router.back() }
      ]);
    } catch (error) {
      console.error('Error activating demo premium:', error);
      Alert.alert('Hata', 'Premium aktifleştirilemedi');
    } finally {
      setLoading(false);
    }
  };

  const isPremium = currentSubscription?.tier === 'premium' || currentSubscription?.tier === 'premium_plus';

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}>
          <ArrowLeft size={24} color={Colors.gray600} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Premium</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Hero Section */}
        <LinearGradient
          colors={[Colors.secondaryLight, Colors.primaryLight]}
          style={styles.heroSection}
        >
          <Crown size={64} color={Colors.secondary} />
          <Text style={styles.heroTitle}>BeeLine Premium</Text>
          <Text style={styles.heroSubtitle}>
            Daha fazla eşleşme, daha iyi deneyim
          </Text>
        </LinearGradient>

        {/* Current Status */}
        {isPremium && (
          <View style={styles.statusCard}>
            <View style={styles.statusHeader}>
              <Crown size={24} color={Colors.secondary} />
              <Text style={styles.statusTitle}>Premium Aktif</Text>
            </View>
            <Text style={styles.statusDate}>
              {currentSubscription?.current_period_end 
                ? `${new Date(currentSubscription.current_period_end).toLocaleDateString('tr-TR')} tarihine kadar`
                : 'Aktif abonelik'
              }
            </Text>
          </View>
        )}

        {/* Plan Selection */}
        {!isPremium && (
          <View style={styles.plansContainer}>
            <Text style={styles.sectionTitle}>Plan Seç</Text>
            
            <TouchableOpacity
              style={[
                styles.planCard,
                selectedPlan === 'premium' && styles.selectedPlan
              ]}
              onPress={() => setSelectedPlan('premium')}
            >
              <View style={styles.planHeader}>
                <Crown size={24} color={Colors.secondary} />
                <View style={styles.planInfo}>
                  <Text style={styles.planName}>Premium</Text>
                  <Text style={styles.planPrice}>₺79.99/ay</Text>
                </View>
                {selectedPlan === 'premium' && (
                  <Check size={24} color={Colors.success} />
                )}
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.planCard,
                selectedPlan === 'premium_plus' && styles.selectedPlan
              ]}
              onPress={() => setSelectedPlan('premium_plus')}
            >
              <View style={styles.planHeader}>
                <Crown size={24} color={Colors.secondary} />
                <View style={styles.planInfo}>
                  <Text style={styles.planName}>Premium+</Text>
                  <Text style={styles.planPrice}>₺129.99/ay</Text>
                </View>
                {selectedPlan === 'premium_plus' && (
                  <Check size={24} color={Colors.success} />
                )}
              </View>
              <Text style={styles.planBadge}>En Popüler</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Features */}
        <View style={styles.featuresContainer}>
          <Text style={styles.sectionTitle}>Premium Özellikler</Text>
          
          {PREMIUM_FEATURES.map((feature, index) => (
            <View key={index} style={styles.featureItem}>
              <feature.icon size={24} color={Colors.primary} />
              <View style={styles.featureContent}>
                <Text style={styles.featureTitle}>{feature.title}</Text>
                <Text style={styles.featureDescription}>{feature.description}</Text>
              </View>
              <Check size={20} color={Colors.success} />
            </View>
          ))}

          {selectedPlan === 'premium_plus' && (
            <>
              <Text style={styles.plusTitle}>Premium+ Ek Özellikler</Text>
              {PREMIUM_PLUS_FEATURES.map((feature, index) => (
                <View key={index} style={styles.featureItem}>
                  <feature.icon size={24} color={Colors.secondary} />
                  <View style={styles.featureContent}>
                    <Text style={styles.featureTitle}>{feature.title}</Text>
                    <Text style={styles.featureDescription}>{feature.description}</Text>
                  </View>
                  <Check size={20} color={Colors.success} />
                </View>
              ))}
            </>
          )}
        </View>

        {/* Purchase Button */}
        {!isPremium && (
          <View style={styles.purchaseContainer}>
            <TouchableOpacity
              style={styles.purchaseButton}
              onPress={handlePurchase}
              disabled={loading}
            >
              <Text style={styles.purchaseButtonText}>
                {loading ? 'İşleniyor...' : `${selectedPlan === 'premium' ? '₺79.99' : '₺129.99'}/ay ile Başla`}
              </Text>
            </TouchableOpacity>

            <Text style={styles.purchaseNote}>
              İstediğin zaman iptal edebilirsin
            </Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: Colors.gray200,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: Colors.gray900,
  },
  heroSection: {
    alignItems: 'center',
    padding: 40,
    margin: 20,
    borderRadius: 20,
  },
  heroTitle: {
    fontSize: 32,
    fontWeight: 'bold',
    color: Colors.gray900,
    marginTop: 16,
    marginBottom: 8,
  },
  heroSubtitle: {
    fontSize: 16,
    color: Colors.gray600,
    textAlign: 'center',
  },
  statusCard: {
    backgroundColor: Colors.white,
    margin: 20,
    padding: 20,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  statusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    gap: 12,
  },
  statusTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: Colors.gray900,
  },
  statusDate: {
    fontSize: 14,
    color: Colors.gray600,
  },
  plansContainer: {
    margin: 20,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: Colors.gray900,
    marginBottom: 16,
  },
  planCard: {
    backgroundColor: Colors.white,
    borderRadius: 16,
    padding: 20,
    marginBottom: 12,
    borderWidth: 2,
    borderColor: Colors.gray200,
    position: 'relative',
  },
  selectedPlan: {
    borderColor: Colors.primary,
  },
  planHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  planInfo: {
    flex: 1,
  },
  planName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: Colors.gray900,
  },
  planPrice: {
    fontSize: 16,
    color: Colors.gray600,
    marginTop: 2,
  },
  planBadge: {
    position: 'absolute',
    top: -8,
    right: 20,
    backgroundColor: Colors.secondary,
    color: Colors.white,
    fontSize: 12,
    fontWeight: '600',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  featuresContainer: {
    margin: 20,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.white,
    padding: 16,
    borderRadius: 12,
    marginBottom: 8,
    gap: 16,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  featureContent: {
    flex: 1,
  },
  featureTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.gray900,
    marginBottom: 4,
  },
  featureDescription: {
    fontSize: 14,
    color: Colors.gray600,
  },
  plusTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: Colors.secondary,
    marginTop: 20,
    marginBottom: 16,
  },
  purchaseContainer: {
    padding: 20,
  },
  purchaseButton: {
    backgroundColor: Colors.primary,
    borderRadius: 28,
    paddingVertical: 18,
    alignItems: 'center',
    marginBottom: 12,
    shadowColor: Colors.primary,
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  purchaseButtonText: {
    color: Colors.white,
    fontSize: 18,
    fontWeight: 'bold',
  },
  purchaseNote: {
    fontSize: 12,
    color: Colors.gray600,
    textAlign: 'center',
  },
});