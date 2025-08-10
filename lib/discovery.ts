import { supabase } from './supabase';
import { DiscoveryCard } from './supabase';

export class DiscoveryService {
  static async getNextCards(userId: string, limit: number = 10): Promise<DiscoveryCard[]> {
    try {
      // Get cards from pre-computed view queue
      const { data: queueItems, error } = await supabase
        .from('view_queue')
        .select(`
          candidate_user_id,
          score,
          users!candidate_user_id (
            id,
            date_of_birth,
            location
          ),
          profiles!candidate_user_id (
            display_name,
            bio,
            badges,
            opening_move_question
          ),
          photos!candidate_user_id (
            url,
            order_index,
            is_primary
          )
        `)
        .eq('user_id', userId)
        .is('surfaced_at', null)
        .order('score', { ascending: false })
        .limit(limit);

      if (error) throw error;

      if (!queueItems || queueItems.length === 0) {
        // Generate new cards if queue is empty
        await this.generateCandidateQueue(userId);
        return this.getNextCards(userId, limit);
      }

      // Mark cards as surfaced
      const cardIds = queueItems.map(item => item.id);
      await supabase
        .from('view_queue')
        .update({ surfaced_at: new Date().toISOString() })
        .in('id', cardIds);

      // Transform to DiscoveryCard format
      const cards: DiscoveryCard[] = queueItems.map(item => ({
        user_id: item.candidate_user_id,
        display_name: item.profiles?.display_name || '',
        age: this.calculateAge(item.users?.date_of_birth || ''),
        distance_km: this.calculateDistance(item.users?.location, userId),
        photos: (item.photos || []).sort((a, b) => a.order_index - b.order_index),
        badges: item.profiles?.badges || [],
        bio: item.profiles?.bio,
        opening_move_badge: !!item.profiles?.opening_move_question,
      }));

      return cards;
    } catch (error) {
      console.error('Error getting discovery cards:', error);
      return [];
    }
  }

  static async swipeLeft(userId: string, targetUserId: string) {
    try {
      // Record pass
      const { error } = await supabase
        .from('passes')
        .insert({
          from_user_id: userId,
          to_user_id: targetUserId,
        });

      if (error) throw error;

      // Log analytics
      await this.logAnalyticsEvent(userId, 'swipe_left', { target_user_id: targetUserId });

      return { success: true };
    } catch (error) {
      console.error('Error recording left swipe:', error);
      return { success: false, error: error.message };
    }
  }

  static async swipeRight(userId: string, targetUserId: string, isSuper: boolean = false) {
    try {
      // Check daily limits for free users
      const subscription = await this.getUserSubscription(userId);
      if (subscription?.tier === 'free') {
        const dailyLikes = await this.getDailyLikeCount(userId);
        const maxLikes = await this.getFeatureFlag('MAX_DAILY_LIKES');
        
        if (dailyLikes >= parseInt(maxLikes)) {
          return { success: false, error: 'Daily like limit reached' };
        }

        if (isSuper) {
          const dailySupers = await this.getDailySuperLikeCount(userId);
          const maxSupers = await this.getFeatureFlag('MAX_DAILY_SUPERLIKES_FREE');
          
          if (dailySupers >= parseInt(maxSupers)) {
            return { success: false, error: 'Daily SuperSwipe limit reached' };
          }
        }
      }

      // Record like
      const weight = isSuper ? parseFloat(await this.getFeatureFlag('SUPERSWIPE_BOOST_MULTIPLIER')) : 1.0;
      
      const { error: likeError } = await supabase
        .from('likes')
        .insert({
          from_user_id: userId,
          to_user_id: targetUserId,
          via: isSuper ? 'superswipe' : 'swipe',
          weight,
        });

      if (likeError) throw likeError;

      // Record SuperSwipe separately if applicable
      if (isSuper) {
        await supabase
          .from('super_swipes')
          .insert({
            from_user_id: userId,
            to_user_id: targetUserId,
          });
      }

      // Check for mutual match (handled by trigger)
      const { data: match } = await supabase
        .from('matches')
        .select('id')
        .or(`and(user_a_id.eq.${userId},user_b_id.eq.${targetUserId}),and(user_a_id.eq.${targetUserId},user_b_id.eq.${userId})`)
        .single();

      // Log analytics
      await this.logAnalyticsEvent(userId, isSuper ? 'superswipe' : 'swipe_right', { 
        target_user_id: targetUserId,
        matched: !!match
      });

      return { 
        success: true, 
        matched: !!match,
        matchId: match?.id 
      };
    } catch (error) {
      console.error('Error recording right swipe:', error);
      return { success: false, error: error.message };
    }
  }

  static async backtrack(userId: string) {
    try {
      // Check if user has backtrack available
      const subscription = await this.getUserSubscription(userId);
      if (subscription?.tier === 'free') {
        return { success: false, error: 'Backtrack requires Premium subscription' };
      }

      // Get last pass
      const { data: lastPass, error } = await supabase
        .from('passes')
        .select('*')
        .eq('from_user_id', userId)
        .order('created_at', { ascending: false })
        .limit(1)
        .single();

      if (error || !lastPass) {
        return { success: false, error: 'No recent swipe to undo' };
      }

      // Remove the pass
      await supabase
        .from('passes')
        .delete()
        .eq('id', lastPass.id);

      // Record backtrack usage
      await supabase
        .from('backtrack_usage')
        .insert({
          user_id: userId,
          restored_card_user_id: lastPass.to_user_id,
        });

      // Log analytics
      await this.logAnalyticsEvent(userId, 'backtrack_used', { 
        restored_user_id: lastPass.to_user_id 
      });

      return { success: true, restoredUserId: lastPass.to_user_id };
    } catch (error) {
      console.error('Error performing backtrack:', error);
      return { success: false, error: error.message };
    }
  }

  private static calculateAge(birthDate: string): number {
    if (!birthDate) return 0;
    const today = new Date();
    const birth = new Date(birthDate);
    let age = today.getFullYear() - birth.getFullYear();
    const monthDiff = today.getMonth() - birth.getMonth();
    
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
      age--;
    }
    
    return age;
  }

  private static calculateDistance(location: any, userId: string): number {
    // Simplified distance calculation - in production would use PostGIS
    return Math.floor(Math.random() * 50) + 1; // Mock distance
  }

  private static async generateCandidateQueue(userId: string) {
    // Call edge function to generate candidate queue
    const { error } = await supabase.functions.invoke('generate-candidates', {
      body: { userId }
    });

    if (error) {
      console.error('Error generating candidate queue:', error);
    }
  }

  private static async getUserSubscription(userId: string) {
    const { data } = await supabase
      .from('subscriptions')
      .select('tier, status, features')
      .eq('user_id', userId)
      .single();

    return data;
  }

  private static async getDailyLikeCount(userId: string): Promise<number> {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const { count } = await supabase
      .from('likes')
      .select('*', { count: 'exact', head: true })
      .eq('from_user_id', userId)
      .gte('created_at', today.toISOString());

    return count || 0;
  }

  private static async getDailySuperLikeCount(userId: string): Promise<number> {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const { count } = await supabase
      .from('super_swipes')
      .select('*', { count: 'exact', head: true })
      .eq('from_user_id', userId)
      .gte('created_at', today.toISOString());

    return count || 0;
  }

  private static async getFeatureFlag(key: string): Promise<string> {
    const { data } = await supabase
      .from('feature_flags')
      .select('value')
      .eq('key', key)
      .eq('is_active', true)
      .single();

    return data?.value || '0';
  }

  private static async logAnalyticsEvent(userId: string, eventName: string, properties: any = {}) {
    await supabase
      .from('analytics_events')
      .insert({
        user_id: userId,
        event_name: eventName,
        properties,
      });
  }
}