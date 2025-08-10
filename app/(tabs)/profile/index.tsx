import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Settings, Crown, Shield, Camera, CreditCard as Edit3, MapPin, Eye, EyeOff, LogOut } from 'lucide-react-native';
import { Colors } from '@/constants/Colors';
import { supabase } from '@/lib/supabase';
import { AuthService } from '@/lib/auth';
import { useAuth } from '@/hooks/useAuth';

export default function ProfileScreen() {
  const { user, signOut } = useAuth();
  const [profile, setProfile] = useState<any>(null);
  const [subscription, setSubscription] = useState<any>(null);
  const [photos, setPhotos] = useState<any[]>([]);
  const [incognitoMode, setIncognitoMode] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      loadProfile();
      loadSubscription();
    }
  }, [user]);

  const loadProfile = async () => {
    if (!user) return;

    try {
      const { data: profileData } = await supabase
        .from('profiles')
        .select('*')
        .eq('user_id', user.id)
        .single();

      const { data: photosData } = await supabase
        .from('photos')
        .select('*')
        .eq('user_id', user.id)
        .order('order_index');

      const { data: userData } = await supabase
        .from('users')
        .select('incognito_mode, is_verified')
        .eq('id', user.id)
        .single();

      setProfile(profileData);
      setPhotos(photosData || []);
      setIncognitoMode(userData?.incognito_mode || false);
    } catch (error) {
      console.error('Error loading profile:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadSubscription = async () => {
    if (!user) return;

    try {
      const { data } = await supabase
        .from('subscriptions')
        .select('tier, status, current_period_end')
        .eq('user_id', user.id)
        .single();

      setSubscription(data);
    } catch (error) {
      console.error('Error loading subscription:', error);
    }
  };

  const toggleIncognito = async () => {
    if (!user) return;

    // Check if user has premium
    if (subscription?.tier === 'free') {
      Alert.alert(
        'Premium Özellik',
        'Gizli mod Premium aboneler için kullanılabilir.',
        [
          { text: 'İptal', style: 'cancel' },
          { text: 'Premium Al', onPress: () => router.push('/premium') }
        ]
      );
      return;
    }

    try {
      const newIncognitoMode = !incognitoMode;
      const { error } = await supabase
        .from('users')
        .update({ incognito_mode: newIncognitoMode })
        .eq('id', user.id);

      if (error) throw error;

      setIncognitoMode(newIncognitoMode);
    } catch (error) {
      console.error('Error toggling incognito:', error);
      Alert.alert('Hata', 'Gizli mod değiştirilemedi');
    }
  };

  const handleSignOut = async () => {
    Alert.alert(
      'Çıkış Yap',
      'BeeLine\'dan çıkış yapmak istediğine emin misin?',
      [
        { text: 'İptal', style: 'cancel' },
        { 
          text: 'Çıkış Yap', 
          style: 'destructive',
          onPress: async () => {
            await signOut();
          }
        }
      ]
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Profil yükleniyor...</Text>
        </View>
      </SafeAreaView>
    );
  }

  const isPremium = subscription?.tier === 'premium' || subscription?.tier === 'premium_plus';
  const primaryPhoto = photos.find(p => p.is_primary) || photos[0];

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Profil</Text>
          <TouchableOpacity onPress={() => router.push('/settings')}>
            <Settings size={24} color={Colors.gray600} />
          </TouchableOpacity>
        </View>

        {/* Profile Card */}
        <View style={styles.profileCard}>
          <View style={styles.photoContainer}>
            <Image
              source={{ 
                uri: primaryPhoto?.url || 'https://images.pexels.com/photos/1222271/pexels-photo-1222271.jpeg' 
              }}
              style={styles.profilePhoto}
              resizeMode="cover"
            />
            <TouchableOpacity style={styles.editPhotoButton}>
              <Camera size={20} color={Colors.white} />
            </TouchableOpacity>
          </View>

          <View style={styles.profileInfo}>
            <Text style={styles.profileName}>
              {profile?.display_name || 'İsim belirtilmemiş'}
            </Text>
            {profile?.bio && (
              <Text style={styles.profileBio}>{profile.bio}</Text>
            )}
            
            <TouchableOpacity style={styles.editProfileButton}>
              <Edit3 size={16} color={Colors.primary} />
              <Text style={styles.editProfileText}>Profili Düzenle</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Subscription Status */}
        <View style={styles.section}>
          <View style={styles.subscriptionCard}>
            <View style={styles.subscriptionHeader}>
              <Crown size={24} color={isPremium ? Colors.secondary : Colors.gray400} />
              <Text style={styles.subscriptionTitle}>
                {isPremium ? 'Premium Üye' : 'Ücretsiz Hesap'}
              </Text>
            </View>
            
            {isPremium ? (
              <Text style={styles.subscriptionDate}>
                {subscription?.current_period_end 
                  ? `${new Date(subscription.current_period_end).toLocaleDateString('tr-TR')} tarihine kadar aktif`
                  : 'Aktif abonelik'
                }
              </Text>
            ) : (
              <TouchableOpacity 
                style={styles.upgradeButton}
                onPress={() => router.push('/premium')}
              >
                <Text style={styles.upgradeButtonText}>Premium'a Geç</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Quick Actions */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Hızlı Erişim</Text>
          
          <TouchableOpacity style={styles.actionItem} onPress={toggleIncognito}>
            {incognitoMode ? (
              <EyeOff size={20} color={Colors.gray600} />
            ) : (
              <Eye size={20} color={Colors.gray600} />
            )}
            <Text style={styles.actionText}>
              Gizli Mod {incognitoMode ? '(Aktif)' : ''}
            </Text>
            {!isPremium && (
              <Crown size={16} color={Colors.secondary} />
            )}
          </TouchableOpacity>

          <TouchableOpacity style={styles.actionItem}>
            <MapPin size={20} color={Colors.gray600} />
            <Text style={styles.actionText}>Seyahat Modu</Text>
            {!isPremium && (
              <Crown size={16} color={Colors.secondary} />
            )}
          </TouchableOpacity>

          <TouchableOpacity style={styles.actionItem}>
            <Shield size={20} color={Colors.gray600} />
            <Text style={styles.actionText}>Güvenlik ve Gizlilik</Text>
          </TouchableOpacity>
        </View>

        {/* Account Actions */}
        <View style={styles.section}>
          <TouchableOpacity style={styles.signOutButton} onPress={handleSignOut}>
            <LogOut size={20} color={Colors.error} />
            <Text style={styles.signOutText}>Çıkış Yap</Text>
          </TouchableOpacity>
        </View>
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
  profileCard: {
    backgroundColor: Colors.white,
    margin: 20,
    borderRadius: 16,
    padding: 20,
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
  photoContainer: {
    position: 'relative',
    marginBottom: 16,
  },
  profilePhoto: {
    width: 120,
    height: 120,
    borderRadius: 60,
  },
  editPhotoButton: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: Colors.primary,
    borderRadius: 20,
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  profileInfo: {
    alignItems: 'center',
  },
  profileName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: Colors.gray900,
    marginBottom: 8,
  },
  profileBio: {
    fontSize: 16,
    color: Colors.gray600,
    textAlign: 'center',
    marginBottom: 16,
  },
  editProfileButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    gap: 6,
  },
  editProfileText: {
    fontSize: 14,
    color: Colors.primary,
    fontWeight: '600',
  },
  section: {
    marginHorizontal: 20,
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: Colors.gray900,
    marginBottom: 12,
  },
  subscriptionCard: {
    backgroundColor: Colors.white,
    padding: 20,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  subscriptionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    gap: 12,
  },
  subscriptionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.gray900,
  },
  subscriptionDate: {
    fontSize: 14,
    color: Colors.gray600,
  },
  upgradeButton: {
    backgroundColor: Colors.secondary,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
    alignSelf: 'flex-start',
    marginTop: 8,
  },
  upgradeButtonText: {
    color: Colors.white,
    fontSize: 14,
    fontWeight: '600',
  },
  actionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.white,
    padding: 16,
    borderRadius: 12,
    marginBottom: 8,
    gap: 12,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  actionText: {
    flex: 1,
    fontSize: 16,
    color: Colors.gray900,
  },
  signOutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.white,
    padding: 16,
    borderRadius: 12,
    gap: 12,
    borderWidth: 1,
    borderColor: Colors.errorLight,
  },
  signOutText: {
    fontSize: 16,
    color: Colors.error,
    fontWeight: '500',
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