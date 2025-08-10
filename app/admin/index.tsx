import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { ArrowLeft, Search, TriangleAlert as AlertTriangle, Users, TrendingUp, Crown } from 'lucide-react-native';
import { Colors } from '@/constants/Colors';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/hooks/useAuth';

export default function AdminDashboard() {
  const { user } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [stats, setStats] = useState<any>({});
  const [reports, setReports] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      checkAdminAccess();
      loadDashboardData();
    }
  }, [user]);

  const checkAdminAccess = async () => {
    if (!user) return;

    try {
      const { data: userData } = await supabase
        .from('users')
        .select('metadata')
        .eq('id', user.id)
        .single();

      if (userData?.metadata?.role !== 'admin') {
        Alert.alert('Erişim Reddedildi', 'Bu sayfaya erişim yetkiniz yok');
        router.back();
        return;
      }
    } catch (error) {
      console.error('Error checking admin access:', error);
      router.back();
    }
  };

  const loadDashboardData = async () => {
    setLoading(true);
    try {
      // Load basic stats
      const [usersCount, matchesCount, reportsCount, activeUsersCount] = await Promise.all([
        supabase.from('users').select('*', { count: 'exact', head: true }),
        supabase.from('matches').select('*', { count: 'exact', head: true }),
        supabase.from('safety_reports').select('*', { count: 'exact', head: true }).eq('status', 'pending'),
        supabase.from('users').select('*', { count: 'exact', head: true }).gte('last_active_at', new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()),
      ]);

      setStats({
        totalUsers: usersCount.count || 0,
        totalMatches: matchesCount.count || 0,
        pendingReports: reportsCount.count || 0,
        activeUsers: activeUsersCount.count || 0,
      });

      // Load recent reports
      const { data: reportsData } = await supabase
        .from('safety_reports')
        .select(`
          *,
          reporter:users!reporter_id(profiles(display_name)),
          target:users!target_user_id(profiles(display_name))
        `)
        .eq('status', 'pending')
        .order('created_at', { ascending: false })
        .limit(10);

      setReports(reportsData || []);
    } catch (error) {
      console.error('Error loading dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleUserSearch = async () => {
    if (!searchQuery.trim()) return;

    try {
      const { data: users } = await supabase
        .from('users')
        .select(`
          id,
          phone,
          created_at,
          banned_at,
          profiles(display_name)
        `)
        .or(`phone.ilike.%${searchQuery}%,profiles.display_name.ilike.%${searchQuery}%`)
        .limit(20);

      if (users && users.length > 0) {
        // Show user results
        Alert.alert(
          'Kullanıcı Arama Sonuçları',
          `${users.length} kullanıcı bulundu`,
          users.slice(0, 5).map(user => ({
            text: `${user.profiles?.display_name || 'İsimsiz'} (${user.phone})`,
            onPress: () => openUserDetails(user.id)
          })).concat([{ text: 'İptal', style: 'cancel' }])
        );
      } else {
        Alert.alert('Sonuç Yok', 'Arama kriterinize uygun kullanıcı bulunamadı');
      }
    } catch (error) {
      console.error('Error searching users:', error);
      Alert.alert('Hata', 'Arama yapılırken hata oluştu');
    }
  };

  const openUserDetails = (userId: string) => {
    // In a full implementation, this would open a detailed user management screen
    Alert.alert('Kullanıcı Detayı', `Kullanıcı ID: ${userId}`, [
      { text: 'Kullanıcıyı Engelle', style: 'destructive', onPress: () => banUser(userId) },
      { text: 'İptal', style: 'cancel' }
    ]);
  };

  const banUser = async (userId: string) => {
    try {
      const { error } = await supabase
        .from('users')
        .update({
          banned_at: new Date().toISOString(),
          ban_reason: 'Admin action',
        })
        .eq('id', userId);

      if (error) throw error;

      Alert.alert('Başarılı', 'Kullanıcı engellendi');
      loadDashboardData();
    } catch (error) {
      console.error('Error banning user:', error);
      Alert.alert('Hata', 'Kullanıcı engellenemedi');
    }
  };

  const handleReport = async (reportId: string, action: 'approve' | 'dismiss') => {
    try {
      const { error } = await supabase
        .from('safety_reports')
        .update({
          status: action === 'approve' ? 'resolved' : 'dismissed',
          reviewed_by: user?.id,
          reviewed_at: new Date().toISOString(),
        })
        .eq('id', reportId);

      if (error) throw error;

      Alert.alert('Başarılı', `Rapor ${action === 'approve' ? 'onaylandı' : 'reddedildi'}`);
      loadDashboardData();
    } catch (error) {
      console.error('Error handling report:', error);
      Alert.alert('Hata', 'Rapor işlenemedi');
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Yönetici paneli yükleniyor...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}>
          <ArrowLeft size={24} color={Colors.gray600} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Yönetici Paneli</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Stats Cards */}
        <View style={styles.statsContainer}>
          <View style={styles.statCard}>
            <Users size={24} color={Colors.primary} />
            <Text style={styles.statValue}>{stats.totalUsers}</Text>
            <Text style={styles.statLabel}>Toplam Kullanıcı</Text>
          </View>

          <View style={styles.statCard}>
            <TrendingUp size={24} color={Colors.success} />
            <Text style={styles.statValue}>{stats.activeUsers}</Text>
            <Text style={styles.statLabel}>Aktif Kullanıcı</Text>
          </View>

          <View style={styles.statCard}>
            <Crown size={24} color={Colors.error} />
            <Text style={styles.statValue}>{stats.totalMatches}</Text>
            <Text style={styles.statLabel}>Toplam Eşleşme</Text>
          </View>

          <View style={styles.statCard}>
            <AlertTriangle size={24} color={Colors.warning} />
            <Text style={styles.statValue}>{stats.pendingReports}</Text>
            <Text style={styles.statLabel}>Bekleyen Rapor</Text>
          </View>
        </View>

        {/* User Search */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Kullanıcı Arama</Text>
          <View style={styles.searchContainer}>
            <TextInput
              style={styles.searchInput}
              placeholder="Telefon numarası veya isim..."
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            <TouchableOpacity style={styles.searchButton} onPress={handleUserSearch}>
              <Search size={20} color={Colors.white} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Reports Queue */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Bekleyen Raporlar</Text>
          {reports.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyText}>Bekleyen rapor yok</Text>
            </View>
          ) : (
            reports.map(report => (
              <View key={report.id} style={styles.reportCard}>
                <View style={styles.reportHeader}>
                  <Text style={styles.reportCategory}>{report.category}</Text>
                  <Text style={styles.reportDate}>
                    {new Date(report.created_at).toLocaleDateString('tr-TR')}
                  </Text>
                </View>
                
                <Text style={styles.reportText}>
                  <Text style={styles.reportUser}>{report.reporter?.profiles?.display_name}</Text>
                  {' → '}
                  <Text style={styles.reportUser}>{report.target?.profiles?.display_name}</Text>
                </Text>
                
                {report.description && (
                  <Text style={styles.reportDescription}>{report.description}</Text>
                )}

                <View style={styles.reportActions}>
                  <TouchableOpacity
                    style={styles.dismissButton}
                    onPress={() => handleReport(report.id, 'dismiss')}
                  >
                    <Text style={styles.dismissButtonText}>Reddet</Text>
                  </TouchableOpacity>
                  
                  <TouchableOpacity
                    style={styles.approveButton}
                    onPress={() => handleReport(report.id, 'approve')}
                  >
                    <Text style={styles.approveButtonText}>Onayla</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))
          )}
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
  statsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 15,
    gap: 10,
  },
  statCard: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: Colors.white,
    padding: 20,
    borderRadius: 12,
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
  statValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: Colors.gray900,
    marginTop: 8,
  },
  statLabel: {
    fontSize: 12,
    color: Colors.gray600,
    marginTop: 4,
    textAlign: 'center',
  },
  section: {
    margin: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: Colors.gray900,
    marginBottom: 12,
  },
  searchContainer: {
    flexDirection: 'row',
    gap: 8,
  },
  searchInput: {
    flex: 1,
    backgroundColor: Colors.white,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    borderWidth: 1,
    borderColor: Colors.gray200,
  },
  searchButton: {
    backgroundColor: Colors.primary,
    borderRadius: 12,
    width: 48,
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
  },
  reportCard: {
    backgroundColor: Colors.white,
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  reportHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  reportCategory: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.warning,
    backgroundColor: Colors.warningLight,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  reportDate: {
    fontSize: 12,
    color: Colors.gray500,
  },
  reportText: {
    fontSize: 14,
    color: Colors.gray700,
    marginBottom: 8,
  },
  reportUser: {
    fontWeight: '600',
    color: Colors.gray900,
  },
  reportDescription: {
    fontSize: 14,
    color: Colors.gray600,
    marginBottom: 12,
    fontStyle: 'italic',
  },
  reportActions: {
    flexDirection: 'row',
    gap: 8,
  },
  dismissButton: {
    flex: 1,
    backgroundColor: Colors.gray100,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
  },
  dismissButtonText: {
    fontSize: 14,
    color: Colors.gray700,
    fontWeight: '500',
  },
  approveButton: {
    flex: 1,
    backgroundColor: Colors.error,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
  },
  approveButtonText: {
    fontSize: 14,
    color: Colors.white,
    fontWeight: '500',
  },
  emptyState: {
    backgroundColor: Colors.white,
    padding: 40,
    borderRadius: 12,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 16,
    color: Colors.gray600,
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