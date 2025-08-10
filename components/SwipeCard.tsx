import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  Dimensions,
  TouchableOpacity,
} from 'react-native';
import { Heart, Star, MessageCircle } from 'lucide-react-native';
import { Colors } from '@/constants/Colors';
import { DiscoveryCard } from '@/lib/supabase';

interface SwipeCardProps {
  card: DiscoveryCard;
  style?: any;
  onReport?: () => void;
}

const { width: screenWidth } = Dimensions.get('window');
const CARD_WIDTH = screenWidth * 0.9;

export default function SwipeCard({ card, style, onReport }: SwipeCardProps) {
  const primaryPhoto = card.photos.find(p => p.is_primary) || card.photos[0];

  return (
    <View style={[styles.card, style]}>
      <Image
        source={{ uri: primaryPhoto?.url || 'https://images.pexels.com/photos/1222271/pexels-photo-1222271.jpeg' }}
        style={styles.cardImage}
        resizeMode="cover"
      />
      
      {/* Photo indicators */}
      {card.photos.length > 1 && (
        <View style={styles.photoIndicators}>
          {card.photos.map((_, index) => (
            <View
              key={index}
              style={[
                styles.photoIndicator,
                index === 0 && styles.activePhotoIndicator
              ]}
            />
          ))}
        </View>
      )}

      {/* Card Content */}
      <View style={styles.cardContent}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardName}>
            {card.display_name}, {card.age}
          </Text>
          <Text style={styles.cardDistance}>{card.distance_km} km</Text>
        </View>
        
        {card.bio && (
          <Text style={styles.cardBio} numberOfLines={2}>
            {card.bio}
          </Text>
        )}

        {card.badges.length > 0 && (
          <View style={styles.badgeContainer}>
            {card.badges.slice(0, 3).map((badge, index) => (
              <View key={index} style={styles.badge}>
                <Text style={styles.badgeText}>{badge}</Text>
              </View>
            ))}
            {card.badges.length > 3 && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>+{card.badges.length - 3}</Text>
              </View>
            )}
          </View>
        )}

        {card.opening_move_badge && (
          <View style={styles.openingMoveBadge}>
            <MessageCircle size={16} color={Colors.secondary} />
            <Text style={styles.openingMoveText}>Soru hazır — cevapla ve başlat!</Text>
          </View>
        )}
      </View>

      {/* Report Button */}
      <TouchableOpacity style={styles.reportButton} onPress={onReport}>
        <Text style={styles.reportButtonText}>⚠️</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: CARD_WIDTH,
    height: '80%',
    borderRadius: 16,
    backgroundColor: Colors.white,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
    overflow: 'hidden',
  },
  cardImage: {
    width: '100%',
    height: '75%',
  },
  photoIndicators: {
    position: 'absolute',
    top: 20,
    left: 20,
    right: 20,
    flexDirection: 'row',
    gap: 4,
  },
  photoIndicator: {
    flex: 1,
    height: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.4)',
    borderRadius: 2,
  },
  activePhotoIndicator: {
    backgroundColor: Colors.white,
  },
  reportButton: {
    position: 'absolute',
    top: 20,
    right: 20,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  reportButtonText: {
    fontSize: 16,
  },
  cardContent: {
    flex: 1,
    padding: 20,
    justifyContent: 'space-between',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  cardName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: Colors.gray900,
  },
  cardDistance: {
    fontSize: 16,
    color: Colors.gray600,
  },
  cardBio: {
    fontSize: 16,
    color: Colors.gray700,
    lineHeight: 22,
    marginBottom: 12,
  },
  badgeContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  badge: {
    backgroundColor: Colors.gray100,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  badgeText: {
    fontSize: 12,
    color: Colors.gray700,
    fontWeight: '500',
  },
  openingMoveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.secondaryLight,
    padding: 12,
    borderRadius: 12,
    gap: 8,
  },
  openingMoveText: {
    fontSize: 14,
    color: Colors.secondary,
    fontWeight: '600',
    flex: 1,
  },
});