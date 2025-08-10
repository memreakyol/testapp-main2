import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
} from 'react-native';
import { MessageCircle, Clock } from 'lucide-react-native';
import { Colors } from '@/constants/Colors';

interface MatchCardProps {
  match: any;
  onPress: () => void;
}

export default function MatchCard({ match, onPress }: MatchCardProps) {
  const isExpiringSoon = (match.hours_until_expiry || 0) < 24;
  const primaryPhoto = match.other_user?.photos?.find((p: { is_primary: any; }) => p.is_primary) || match.other_user?.photos?.[0];

  return (
    <TouchableOpacity style={styles.card} onPress={onPress}>
      <View style={styles.imageContainer}>
        <Image
          source={{ 
            uri: primaryPhoto?.url || 'https://images.pexels.com/photos/1222271/pexels-photo-1222271.jpeg' 
          }}
          style={styles.image}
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

      <View style={styles.content}>
        <Text style={styles.name} numberOfLines={1}>
          {match.other_user?.display_name || 'Kullanıcı'}
        </Text>
        
        {match.latest_message ? (
          <Text style={styles.lastMessage} numberOfLines={1}>
            {match.latest_message.from_user_id === match.current_user_id ? 'Sen: ' : ''}
            {match.latest_message.body || '📷 Fotoğraf'}
          </Text>
        ) : (
          <Text style={styles.newMatch}>Yeni eşleşme!</Text>
        )}

        {isExpiringSoon && (
          <Text style={styles.expiryText}>
            {match.hours_until_expiry}s içinde doluyor
          </Text>
        )}
      </View>

      <MessageCircle size={20} color={Colors.gray400} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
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
  imageContainer: {
    position: 'relative',
    marginRight: 15,
  },
  image: {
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
  content: {
    flex: 1,
  },
  name: {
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
  newMatch: {
    fontSize: 14,
    color: Colors.primary,
    fontWeight: '500',
    marginBottom: 2,
  },
  expiryText: {
    fontSize: 12,
    color: Colors.warning,
    fontWeight: '500',
  },
});