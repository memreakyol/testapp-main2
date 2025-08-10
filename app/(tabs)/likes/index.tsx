import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Alert,
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import { Heart, Crown, Clock as Unlock } from 'lucide-react-native';
import { Colors } from '@/constants/Colors';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/hooks/useAuth';

const { width: screenWidth } = Dimensions.get('window');

interface LikedYouUser {
  id: string;
  display_name: string;
  age: number;
  photos: Array<{ url: string; is_primary: boolean }>;
  distance_km: number;
}

export default function LikesScreen() {
  const { user } = useAuth();
  const [likedYouUsers, setLikedYouUsers] = useState<LikedYouUser[]>([]);
  const [subscription, setSubscription] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      loadLikedYouUsers();
      loadSubscription();
    }
  }, [user]);

  const loadSubscription = async () => {
    if (!user) return;

    try {
      const { data } = await supabase
        .from('subscriptions')
        .select('tier, status, features')
        .eq('user_id', user.id)
        .single();

      setSubscription(data);
    } catch (error) {
      console.error('Error loading subscription:', error);
    }
  };

  const loadLikedYouUsers = async () => {
    if (!user) return;

    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('likes')
        .select(`
          from_user_id,
          created_at,
          users!from_user_id (
            id,
            date_of_birth,
            location
          ),
          profiles!from_user_id (
            display_name
          ),
          photos!from_user_id (
            url,
            is_primary,
            order_index
          )
        `)
        .eq('to_user_id', user.id)
        .order('created_at', { ascending: false });

      if (error) throw error;

      const transformedUsers: LikedYouUser[] = (data || []).map(like => ({
        id: like.from_user_id,
        display_name: like.profiles?.display_name || 'Kullanıcı',
        age: calculateAge(like.users?.date_of_birth || ''),
        photos: (like.photos || [])
          .sort((a, b) => a.order_index - b.order_index)
          .map(photo => ({ url: photo.url, is_primary: photo.is_primary })),
        distance_km: Math.floor(Math.random() * 50) + 1, // Mock distance
      }));

      setLikedYouUsers(transformedUsers);
    } catch (error) {
      console.error('Error loading liked you users:', error);
    } finally {
      setLoading(false);
    }
  };

  const calculateAge = (birthDate: string): number => {
    if (!birthDate) return 0;
    const today = new Date();
    const birth = new Date(birthDate);
    let age = today.getFullYear() - birth.getFullYear();
    const monthDiff = today.getMonth() - birth.getMonth();
    
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
      age--;
    }
    
    return age;
  };

  const handleUpgradeToPremium = () => {
    Alert.alert(
      'Premium\'a Geç',
      'Seni beğenenleri görmek için Premium üyelik gerekli.',
      [
        { text: 'İptal', style: 'cancel' },
        { text: 'Premium Al', onPress: () => {
          // Navigate to premium store
          console.log('Navigate to premium store');
        }}
      ]
    );
  };

  const isPremium = subscription?.tier === 'premium' || subscription?.tier === 'premium_plus';

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Beğeniler yükleniyor...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Seni Beğenenler</Text>
        {!isPremium && (
          <TouchableOpacity style={styles.premiumButton} onPress={handleUpgradeToPremium}>
            <Crown size={20} color={Colors.secondary} />
            <Text style={styles.premiumButtonText}>Premium</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Content */}
      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {likedYouUsers.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Heart size={64} color={Colors.gray400} />
            <Text style={styles.emptyTitle}>Henüz kimse seni beğenmedi</Text>
            <Text style={styles.emptySubtitle}>
              Keşfet sekmesine git ve daha fazla kişiye ulaş!
            </Text>
          </View>
        ) : (
          <View style={styles.grid}>
            {likedYouUsers.map((likedUser, index) => (
              <TouchableOpacity key={likedUser.id} style={styles.card}>
                <View style={styles.imageContainer}>
                  <Image
                    source={{ uri: likedUser.photos[0]?.url || 'https://images.pexels.com/photos/1222271/pexels-photo-1222271.jpeg' }}
                    style={styles.userImage}
                    resizeMode="cover"
                  />
                  
                  {!isPremium && (
                    <BlurView intensity={80} style={styles.blurOverlay}>
                      <View style={styles.blurContent}>
                        <Unlock size={32} color={Colors.white} />
                        <Text style={styles.blurText}>Premium ile gör</Text>
                      </View>
                    </BlurView>
                  )}
                </View>

                {isPremium && (
                  <View style={styles.cardInfo}>
                    <Text style={styles.cardName} numberOfLines={1}>
                      {likedUser.display_name}, {likedUser.age}
                    </Text>
                    <Text style={styles.cardDistance}>
                      {likedUser.distance_km} km
                    </Text>
                  </View>
                )}

                {!isPremium && (
                  <View style={styles.cardInfo}>
                    <Text style={styles.cardName}>👤</Text>
                  </View>
                )}
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Premium Upsell */}
        {!isPremium && likedYouUsers.length > 0 && (
          <View style={styles.upsellContainer}>
            <Text style={styles.upsellTitle}>
              {likedYouUsers.length} kişi seni beğendi!
            </Text>
            <Text style={styles.upsellSubtitle}>
              Seni beğenenleri gör ve şansı kaçırma.
            </Text>
            <TouchableOpacity style={styles.upgradeButton} onPress={handleUpgradeToPremium}>
              <Crown size={20} color={Colors.white} />
              <Text style={styles.upgradeButtonText}>Premium'a Geç</Text>
            </TouchableOpacity>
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
  premiumButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.secondaryLight,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    gap: 4,
  },
  premiumButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.secondary,
  },
  content: {
    flex: 1,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 15,
    gap: 10,
  },
  card: {
    width: (screenWidth - 50) / 2,
    backgroundColor: Colors.white,
    borderRadius: 12,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  imageContainer: {
    position: 'relative',
    height: 200,
  },
  userImage: {
    width: '100%',
    height: '100%',
  },
  blurOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
  },
  blurContent: {
    alignItems: 'center',
    gap: 8,
  },
  blurText: {
    color: Colors.white,
    fontSize: 12,
    fontWeight: '600',
  },
  cardInfo: {
    padding: 12,
  },
  cardName: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.gray900,
  },
  cardDistance: {
    fontSize: 12,
    color: Colors.gray600,
    marginTop: 2,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
    marginTop: 100,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: Colors.gray900,
    textAlign: 'center',
    marginTop: 16,
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 14,
    color: Colors.gray600,
    textAlign: 'center',
  },
  upsellContainer: {
    margin: 20,
    padding: 24,
    backgroundColor: Colors.white,
    borderRadius: 16,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  upsellTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: Colors.gray900,
    textAlign: 'center',
    marginBottom: 8,
  },
  upsellSubtitle: {
    fontSize: 16,
    color: Colors.gray600,
    textAlign: 'center',
    marginBottom: 20,
  },
  upgradeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.secondary,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 24,
    gap: 8,
  },
  upgradeButtonText: {
    color: Colors.white,
    fontSize: 16,
    fontWeight: '600',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 18,
    color: Colors.gray600,
  },
});