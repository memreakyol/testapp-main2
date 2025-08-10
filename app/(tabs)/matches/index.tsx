import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { MessageCircle, Clock, Star } from 'lucide-react-native';
import { Colors } from '@/constants/Colors';
import { MessagingService } from '@/lib/messaging';
import { Match } from '@/lib/supabase';
import { useAuth } from '@/hooks/useAuth';

interface MatchWithDetails extends Match {
  other_user: {
    id: string;
    display_name: string;
    photos: Array<{ url: string; is_primary: boolean }>;
  };
  latest_message?: {
    body: string;
    created_at: string;
    from_user_id: string;
  };
  unread_count: number;
  hours_until_expiry?: number;
}

export default function MatchesScreen() {
  const { user } = useAuth();
  const [matches, setMatches] = useState<MatchWithDetails[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      loadMatches();
    }
  }, [user]);

  const loadMatches = async () => {
    if (!user) return;

    setLoading(true);
    try {
      const matchData = await MessagingService.getMatches(user.id);
      // Transform and sort matches
      const transformedMatches = matchData.map(match => ({
        ...match,
        other_user: {
          id: match.user_a_id === user.id ? match.user_b_id : match.user_a_id,
          display_name: match.user_a_id === user.id 
            ? match.user_b?.profiles?.display_name || 'Kullanıcı'
            : match.user_a?.profiles?.display_name || 'Kullanıcı',
          photos: match.user_a_id === user.id ? match.photos_b || [] : match.photos_a || [],
        },
        unread_count: 0, // Calculate unread count
        hours_until_expiry: match.expires_at 
          ? Math.max(0, Math.floor((new Date(match.expires_at).getTime() - Date.now()) / (1000 * 60 * 60)))
          : undefined,
      }));

      setMatches(transformedMatches);
    } catch (error) {
      console.error('Error loading matches:', error);
    } finally {
      setLoading(false);
    }
  };

  const formatTimeAgo = (dateString: string): string => {
    const now = new Date();
    const date = new Date(dateString);
    const diffInMinutes = Math.floor((now.getTime() - date.getTime()) / (1000 * 60));

    if (diffInMinutes < 60) {
      return `${diffInMinutes}dk önce`;
    } else if (diffInMinutes < 1440) {
      return `${Math.floor(diffInMinutes / 60)}s önce`;
    } else {
      return `${Math.floor(diffInMinutes / 1440)}g önce`;
    }
  };

  const renderMatch = ({ item: match }: { item: MatchWithDetails }) => {
    const primaryPhoto = match.other_user.photos.find(p => p.is_primary) || match.other_user.photos[0];
    const isExpiringSoon = (match.hours_until_expiry || 0) < 24;

    return (
      <TouchableOpacity
        style={styles.matchCard}
        onPress={() => router.push(`/chat/${match.id}`)}
      >
        <View style={styles.matchImageContainer}>
          <Image
            source={{ uri: primaryPhoto?.url || 'https://images.pexels.com/photos/1222271/pexels-photo-1222271.jpeg' }}
            style={styles.matchImage}
            resizeMode="cover"
          />
          {match.unread_count > 0 && (
            <View style={styles.unreadBadge}>
              <Text style={styles.unreadText}>{match.unread_count}</Text>
            </View>
          )}
          {isExpiringSoon && (
            <View style={styles.expiryWarning}>
              <Clock size={16} color={Colors.warning} />
            </View>
          )}
        </View>

        <View style={styles.matchInfo}>
          <Text style={styles.matchName} numberOfLines={1}>
            {match.other_user.display_name}
          </Text>
          
          {match.latest_message ? (
            <Text style={styles.lastMessage} numberOfLines={1}>
              {match.latest_message.from_user_id === user?.id ? 'Sen: ' : ''}
              {match.latest_message.body || '📷 Fotoğraf'}
            </Text>
          ) : (
            <Text style={styles.newMatchText}>Yeni eşleşme!</Text>
          )}

          {match.latest_message && (
            <Text style={styles.messageTime}>
              {formatTimeAgo(match.latest_message.created_at)}
            </Text>
          )}

          {isExpiringSoon && (
            <View style={styles.expiryInfo}>
              <Text style={styles.expiryText}>
                {match.hours_until_expiry}s içinde doluyor
              </Text>
            </View>
          )}
        </View>

        <MessageCircle size={20} color={Colors.gray400} />
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Eşleşmeler yükleniyor...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Eşleşmeler</Text>
        <Text style={styles.matchCount}>{matches.length} eşleşme</Text>
      </View>

      {/* Matches List */}
      {matches.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Star size={64} color={Colors.gray400} />
          <Text style={styles.emptyTitle}>Henüz eşleşmen yok</Text>
          <Text style={styles.emptySubtitle}>
            Keşfet sekmesine git ve beğenmeye başla!
          </Text>
        </View>
      ) : (
        <FlatList
          data={matches}
          renderItem={renderMatch}
          keyExtractor={item => item.id}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.listContainer}
        />
      )}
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
  matchCount: {
    fontSize: 14,
    color: Colors.gray600,
  },
  listContainer: {
    padding: 15,
  },
  matchCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.white,
    padding: 15,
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
  matchImageContainer: {
    position: 'relative',
    marginRight: 15,
  },
  matchImage: {
    width: 60,
    height: 60,
    borderRadius: 30,
  },
  unreadBadge: {
    position: 'absolute',
    top: -5,
    right: -5,
    backgroundColor: Colors.primary,
    borderRadius: 12,
    minWidth: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  unreadText: {
    color: Colors.white,
    fontSize: 12,
    fontWeight: 'bold',
  },
  expiryWarning: {
    position: 'absolute',
    bottom: -5,
    right: -5,
    backgroundColor: Colors.white,
    borderRadius: 12,
    width: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 2,
  },
  matchInfo: {
    flex: 1,
  },
  matchName: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.gray900,
    marginBottom: 4,
  },
  lastMessage: {
    fontSize: 14,
    color: Colors.gray600,
    marginBottom: 2,
  },
  newMatchText: {
    fontSize: 14,
    color: Colors.primary,
    fontWeight: '500',
    marginBottom: 2,
  },
  messageTime: {
    fontSize: 12,
    color: Colors.gray500,
  },
  expiryInfo: {
    marginTop: 4,
  },
  expiryText: {
    fontSize: 12,
    color: Colors.warning,
    fontWeight: '500',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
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