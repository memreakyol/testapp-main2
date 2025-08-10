import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Dimensions,
  PanResponder,
  Animated,
  Image,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Heart, X, Star, RotateCcw, Zap } from 'lucide-react-native';
import { Colors } from '@/constants/Colors';
import { DiscoveryService } from '@/lib/discovery';
import { DiscoveryCard } from '@/lib/supabase';
import { useAuth } from '@/hooks/useAuth';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');
const CARD_WIDTH = screenWidth * 0.9;
const CARD_HEIGHT = screenHeight * 0.7;

export default function DiscoverScreen() {
  const { user } = useAuth();
  const [cards, setCards] = useState<DiscoveryCard[]>([]);
  const [currentCardIndex, setCurrentCardIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [canBacktrack, setCanBacktrack] = useState(false);

  const pan = useRef(new Animated.ValueXY()).current;
  const scale = useRef(new Animated.Value(1)).current;
  const nextCardScale = useRef(new Animated.Value(0.95)).current;
  const nextCardOpacity = useRef(new Animated.Value(0.8)).current;

  useEffect(() => {
    if (user) {
      loadCards();
    }
  }, [user]);

  const loadCards = async () => {
    if (!user) return;
    
    setLoading(true);
    try {
      const newCards = await DiscoveryService.getNextCards(user.id, 10);
      setCards(newCards);
    } catch (error) {
      console.error('Error loading cards:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSwipe = async (direction: 'left' | 'right' | 'super', targetUserId: string) => {
    if (!user) return;

    try {
      let result;
      if (direction === 'left') {
        result = await DiscoveryService.swipeLeft(user.id, targetUserId);
      } else {
        result = await DiscoveryService.swipeRight(user.id, targetUserId, direction === 'super');
      }

      if (result.success) {
        if (result.matched) {
          Alert.alert('🎉 Eşleşme!', 'Birbirinizi beğendiniz! Şimdi mesajlaşabilirsiniz.', [
            { text: 'Harika!', style: 'default' }
          ]);
        }
        
        // Move to next card
        setCurrentCardIndex(prev => prev + 1);
        setCanBacktrack(direction === 'left');
        
        // Reset animations
        pan.setValue({ x: 0, y: 0 });
        scale.setValue(1);
        nextCardScale.setValue(0.95);
        nextCardOpacity.setValue(0.8);

        // Load more cards if running low
        if (currentCardIndex >= cards.length - 3) {
          const newCards = await DiscoveryService.getNextCards(user.id, 5);
          setCards(prev => [...prev, ...newCards]);
        }
      } else {
        Alert.alert('Hata', result.error || 'Bir şeyler yanlış gitti');
      }
    } catch (error) {
      console.error('Error handling swipe:', error);
      Alert.alert('Hata', 'Bir şeyler yanlış gitti');
    }
  };

  const handleBacktrack = async () => {
    if (!user) return;

    try {
      const result = await DiscoveryService.backtrack(user.id);
      if (result.success) {
        setCurrentCardIndex(prev => Math.max(0, prev - 1));
        setCanBacktrack(false);
        Alert.alert('✨ Geri Alındı', 'Son geçişin geri alındı');
      } else {
        Alert.alert('Hata', result.error || 'Geri alma başarısız');
      }
    } catch (error) {
      console.error('Error backtracking:', error);
    }
  };

  const animateSwipe = (direction: 'left' | 'right' | 'up') => {
    const toValue = direction === 'left' 
      ? { x: -screenWidth, y: 0 }
      : direction === 'right'
      ? { x: screenWidth, y: 0 }
      : { x: 0, y: -screenHeight };

    Animated.parallel([
      Animated.timing(pan, {
        toValue,
        duration: 300,
        useNativeDriver: false,
      }),
      Animated.timing(scale, {
        toValue: 0.8,
        duration: 300,
        useNativeDriver: false,
      }),
      Animated.timing(nextCardScale, {
        toValue: 1,
        duration: 300,
        useNativeDriver: false,
      }),
      Animated.timing(nextCardOpacity, {
        toValue: 1,
        duration: 300,
        useNativeDriver: false,
      }),
    ]).start(() => {
      const currentCard = cards[currentCardIndex];
      if (currentCard) {
        if (direction === 'left') {
          handleSwipe('left', currentCard.user_id);
        } else if (direction === 'right') {
          handleSwipe('right', currentCard.user_id);
        } else {
          handleSwipe('super', currentCard.user_id);
        }
      }
    });
  };

  const panResponder = PanResponder.create({
    onMoveShouldSetPanResponder: (_, gestureState) => {
      return Math.abs(gestureState.dx) > 20 || Math.abs(gestureState.dy) > 20;
    },
    onPanResponderMove: (_, gestureState) => {
      pan.setValue({ x: gestureState.dx, y: gestureState.dy });
      
      // Scale effect
      const distance = Math.sqrt(gestureState.dx ** 2 + gestureState.dy ** 2);
      const scaleValue = Math.max(0.95, 1 - distance / 1000);
      scale.setValue(scaleValue);

      // Next card animation
      const nextScale = Math.min(1, 0.95 + distance / 1000);
      const nextOpacity = Math.min(1, 0.8 + distance / 500);
      nextCardScale.setValue(nextScale);
      nextCardOpacity.setValue(nextOpacity);
    },
    onPanResponderRelease: (_, gestureState) => {
      const { dx, dy } = gestureState;
      const swipeThreshold = 120;
      const superSwipeThreshold = -150;

      if (Math.abs(dx) > swipeThreshold) {
        animateSwipe(dx > 0 ? 'right' : 'left');
      } else if (dy < superSwipeThreshold) {
        animateSwipe('up');
      } else {
        // Snap back
        Animated.parallel([
          Animated.spring(pan, {
            toValue: { x: 0, y: 0 },
            useNativeDriver: false,
          }),
          Animated.spring(scale, {
            toValue: 1,
            useNativeDriver: false,
          }),
          Animated.spring(nextCardScale, {
            toValue: 0.95,
            useNativeDriver: false,
          }),
          Animated.spring(nextCardOpacity, {
            toValue: 0.8,
            useNativeDriver: false,
          }),
        ]).start();
      }
    },
  });

  const currentCard = cards[currentCardIndex];
  const nextCard = cards[currentCardIndex + 1];

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Kişiler yükleniyor...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!currentCard) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyTitle}>🐝 Tüm kişileri gördün!</Text>
          <Text style={styles.emptySubtitle}>Yeni kişiler için biraz sonra tekrar dene</Text>
          <TouchableOpacity style={styles.refreshButton} onPress={loadCards}>
            <Text style={styles.refreshButtonText}>Yenile</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>BeeLine</Text>
        <View style={styles.headerIcons}>
          {canBacktrack && (
            <TouchableOpacity onPress={handleBacktrack} style={styles.backtrackButton}>
              <RotateCcw size={24} color={Colors.primary} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Cards Stack */}
      <View style={styles.cardContainer}>
        {/* Next Card (Behind) */}
        {nextCard && (
          <Animated.View
            style={[
              styles.card,
              styles.nextCard,
              {
                transform: [{ scale: nextCardScale }],
                opacity: nextCardOpacity,
              }
            ]}
          >
            <Image
              source={{ uri: nextCard.photos[0]?.url }}
              style={styles.cardImage}
              resizeMode="cover"
            />
            <View style={styles.cardInfo}>
              <Text style={styles.cardName}>
                {nextCard.display_name}, {nextCard.age}
              </Text>
            </View>
          </Animated.View>
        )}

        {/* Current Card */}
        <Animated.View
          style={[
            styles.card,
            {
              transform: [
                { translateX: pan.x },
                { translateY: pan.y },
                { scale },
                { rotate: pan.x.interpolate({
                  inputRange: [-200, 0, 200],
                  outputRange: ['-15deg', '0deg', '15deg'],
                  extrapolate: 'clamp',
                }) }
              ],
            }
          ]}
          {...panResponder.panHandlers}
        >
          <Image
            source={{ uri: currentCard.photos[0]?.url || 'https://images.pexels.com/photos/1222271/pexels-photo-1222271.jpeg' }}
            style={styles.cardImage}
            resizeMode="cover"
          />
          
          {/* Swipe Indicators */}
          <Animated.View 
            style={[
              styles.swipeIndicator,
              styles.likeIndicator,
              {
                opacity: pan.x.interpolate({
                  inputRange: [0, 100],
                  outputRange: [0, 1],
                  extrapolate: 'clamp',
                }),
              }
            ]}
          >
            <Text style={styles.indicatorText}>BEĞENDİN</Text>
          </Animated.View>

          <Animated.View 
            style={[
              styles.swipeIndicator,
              styles.passIndicator,
              {
                opacity: pan.x.interpolate({
                  inputRange: [-100, 0],
                  outputRange: [1, 0],
                  extrapolate: 'clamp',
                }),
              }
            ]}
          >
            <Text style={styles.indicatorText}>GEÇTİN</Text>
          </Animated.View>

          <Animated.View 
            style={[
              styles.swipeIndicator,
              styles.superIndicator,
              {
                opacity: pan.y.interpolate({
                  inputRange: [-100, 0],
                  outputRange: [1, 0],
                  extrapolate: 'clamp',
                }),
              }
            ]}
          >
            <Text style={styles.indicatorText}>SÜPER BEĞENİ</Text>
          </Animated.View>

          {/* Card Content */}
          <View style={styles.cardInfo}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardName}>
                {currentCard.display_name}, {currentCard.age}
              </Text>
              <Text style={styles.cardDistance}>{currentCard.distance_km} km</Text>
            </View>
            
            {currentCard.bio && (
              <Text style={styles.cardBio}>{currentCard.bio}</Text>
            )}

            {currentCard.badges.length > 0 && (
              <View style={styles.badgeContainer}>
                {currentCard.badges.slice(0, 3).map((badge, index) => (
                  <View key={index} style={styles.badge}>
                    <Text style={styles.badgeText}>{badge}</Text>
                  </View>
                ))}
              </View>
            )}

            {currentCard.opening_move_badge && (
              <View style={styles.openingMoveBadge}>
                <Text style={styles.openingMoveText}>💬 Soru hazır — cevapla ve başlat!</Text>
              </View>
            )}
          </View>
        </Animated.View>
      </View>

      {/* Action Buttons */}
      <View style={styles.actionButtons}>
        <TouchableOpacity 
          style={[styles.actionButton, styles.passButton]}
          onPress={() => animateSwipe('left')}
        >
          <X size={32} color={Colors.gray600} />
        </TouchableOpacity>

        <TouchableOpacity 
          style={[styles.actionButton, styles.superButton]}
          onPress={() => animateSwipe('up')}
        >
          <Star size={28} color={Colors.secondary} />
        </TouchableOpacity>

        <TouchableOpacity 
          style={[styles.actionButton, styles.likeButton]}
          onPress={() => animateSwipe('right')}
        >
          <Heart size={32} color={Colors.primary} fill={Colors.primary} />
        </TouchableOpacity>
      </View>

      {/* Spotlight Banner */}
      <TouchableOpacity style={styles.spotlightBanner}>
        <Zap size={20} color={Colors.secondary} />
        <Text style={styles.spotlightText}>Spotlight ile daha çok görüln!</Text>
      </TouchableOpacity>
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
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: Colors.primary,
  },
  headerIcons: {
    flexDirection: 'row',
    gap: 15,
  },
  backtrackButton: {
    padding: 8,
    borderRadius: 20,
    backgroundColor: Colors.gray100,
  },
  cardContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  card: {
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    borderRadius: 16,
    backgroundColor: Colors.white,
    position: 'absolute',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  nextCard: {
    zIndex: 1,
  },
  cardImage: {
    width: '100%',
    height: '75%',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
  },
  cardInfo: {
    flex: 1,
    padding: 20,
    justifyContent: 'space-between',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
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
    marginVertical: 8,
  },
  badgeContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginVertical: 8,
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
    backgroundColor: Colors.primaryLight,
    padding: 12,
    borderRadius: 12,
    marginTop: 8,
  },
  openingMoveText: {
    fontSize: 14,
    color: Colors.primary,
    fontWeight: '600',
    textAlign: 'center',
  },
  swipeIndicator: {
    position: 'absolute',
    top: 50,
    padding: 20,
    borderRadius: 12,
    borderWidth: 3,
    zIndex: 10,
  },
  likeIndicator: {
    right: 20,
    borderColor: Colors.success,
    backgroundColor: Colors.white,
  },
  passIndicator: {
    left: 20,
    borderColor: Colors.error,
    backgroundColor: Colors.white,
  },
  superIndicator: {
    top: 30,
    left: '50%',
    marginLeft: -60,
    borderColor: Colors.secondary,
    backgroundColor: Colors.white,
  },
  indicatorText: {
    fontSize: 18,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  actionButtons: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 50,
    paddingBottom: 20,
    gap: 30,
  },
  actionButton: {
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  passButton: {
    backgroundColor: Colors.white,
    borderWidth: 2,
    borderColor: Colors.gray300,
  },
  likeButton: {
    backgroundColor: Colors.white,
    borderWidth: 2,
    borderColor: Colors.primary,
  },
  superButton: {
    backgroundColor: Colors.white,
    borderWidth: 2,
    borderColor: Colors.secondary,
    width: 50,
    height: 50,
    borderRadius: 25,
  },
  spotlightBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.secondaryLight,
    paddingVertical: 12,
    paddingHorizontal: 20,
    marginHorizontal: 20,
    borderRadius: 12,
    marginBottom: 10,
    gap: 8,
  },
  spotlightText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.secondary,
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
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  emptyTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: Colors.gray900,
    textAlign: 'center',
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 16,
    color: Colors.gray600,
    textAlign: 'center',
    marginBottom: 24,
  },
  refreshButton: {
    backgroundColor: Colors.primary,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 24,
  },
  refreshButtonText: {
    color: Colors.white,
    fontSize: 16,
    fontWeight: '600',
  },
});