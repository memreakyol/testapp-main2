import { supabase } from './supabase';
import { Message, Match } from './supabase';

export class MessagingService {
  static async getMatches(userId: string): Promise<Match[]> {
    try {
      const { data, error } = await supabase
        .from('matches')
        .select(`
          *,
          user_a:users!user_a_id(id, profiles(display_name)),
          user_b:users!user_b_id(id, profiles(display_name)),
          photos_a:photos!user_a_id(url, order_index, is_primary),
          photos_b:photos!user_b_id(url, order_index, is_primary),
          latest_message:messages(body, created_at, from_user_id)
        `)
        .or(`user_a_id.eq.${userId},user_b_id.eq.${userId}`)
        .eq('status', 'active')
        .order('last_message_at', { ascending: false, nullsLast: true });

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error('Error getting matches:', error);
      return [];
    }
  }

  static async getMessages(matchId: string, userId: string): Promise<Message[]> {
    try {
      // Verify user is part of this match
      const { data: match } = await supabase
        .from('matches')
        .select('user_a_id, user_b_id')
        .eq('id', matchId)
        .single();

      if (!match || (match.user_a_id !== userId && match.user_b_id !== userId)) {
        throw new Error('Unauthorized access to match');
      }

      const { data, error } = await supabase
        .from('messages')
        .select('*')
        .eq('match_id', matchId)
        .order('created_at', { ascending: true });

      if (error) throw error;

      // Mark messages as read
      await this.markMessagesAsRead(matchId, userId);

      return data || [];
    } catch (error) {
      console.error('Error getting messages:', error);
      return [];
    }
  }

  static async sendMessage(matchId: string, fromUserId: string, body?: string, mediaUrl?: string) {
    try {
      // Verify match exists and user can send message
      const { data: match, error: matchError } = await supabase
        .from('matches')
        .select('*')
        .eq('id', matchId)
        .eq('status', 'active')
        .single();

      if (matchError || !match) {
        throw new Error('Invalid or expired match');
      }

      // Check if user is part of this match
      if (match.user_a_id !== fromUserId && match.user_b_id !== fromUserId) {
        throw new Error('Unauthorized');
      }

      // Check female-first messaging rule
      if (match.female_first_message_required && !match.first_message_sent_at) {
        const { data: fromUser } = await supabase
          .from('users')
          .select('gender')
          .eq('id', fromUserId)
          .single();

        if (fromUser?.gender !== 'female') {
          throw new Error('First message must be sent by female user');
        }
      }

      // Send message
      const { data: message, error } = await supabase
        .from('messages')
        .insert({
          match_id: matchId,
          from_user_id: fromUserId,
          body,
          media_url: mediaUrl,
          media_type: mediaUrl ? this.getMediaType(mediaUrl) : null,
        })
        .select()
        .single();

      if (error) throw error;

      // Update match with first message info
      const updateData: any = { last_message_at: new Date().toISOString() };
      if (!match.first_message_sent_at) {
        updateData.first_message_sent_at = new Date().toISOString();
        updateData.opened_by = fromUserId;
      }

      await supabase
        .from('matches')
        .update(updateData)
        .eq('id', matchId);

      // Log analytics
      await this.logAnalyticsEvent(fromUserId, 'message_sent', {
        match_id: matchId,
        is_first_message: !match.first_message_sent_at,
        has_media: !!mediaUrl
      });

      return { success: true, message };
    } catch (error) {
      console.error('Error sending message:', error);
      return { success: false, error: error.message };
    }
  }

  static async extendMatch(matchId: string, userId: string) {
    try {
      // Check if user has extend available
      const subscription = await this.getUserSubscription(userId);
      if (subscription?.tier === 'free') {
        return { success: false, error: 'Extend requires Premium subscription' };
      }

      const { data: match, error } = await supabase
        .from('matches')
        .select('*')
        .eq('id', matchId)
        .eq('status', 'active')
        .single();

      if (error || !match) {
        return { success: false, error: 'Match not found or expired' };
      }

      // Extend match expiration
      const extendHours = await this.getFeatureFlag('EXTEND_HOURS');
      const newExpiresAt = new Date(match.expires_at);
      newExpiresAt.setHours(newExpiresAt.getHours() + parseInt(extendHours));

      await supabase
        .from('matches')
        .update({ expires_at: newExpiresAt.toISOString() })
        .eq('id', matchId);

      // Record extend usage
      await supabase
        .from('extend_usage')
        .insert({
          match_id: matchId,
          user_id: userId,
          minutes_added: parseInt(extendHours) * 60,
        });

      // Log analytics
      await this.logAnalyticsEvent(userId, 'extend_used', { match_id: matchId });

      return { success: true };
    } catch (error) {
      console.error('Error extending match:', error);
      return { success: false, error: error.message };
    }
  }

  private static async markMessagesAsRead(matchId: string, userId: string) {
    // Get unread messages
    const { data: unreadMessages } = await supabase
      .from('messages')
      .select('id')
      .eq('match_id', matchId)
      .neq('from_user_id', userId)
      .not('id', 'in', `(SELECT message_id FROM message_reads WHERE user_id = '${userId}')`);

    if (unreadMessages && unreadMessages.length > 0) {
      const readRecords = unreadMessages.map(msg => ({
        message_id: msg.id,
        user_id: userId,
      }));

      await supabase
        .from('message_reads')
        .insert(readRecords);
    }
  }

  private static getMediaType(url: string): string {
    if (url.includes('.jpg') || url.includes('.png') || url.includes('.jpeg')) {
      return 'image';
    }
    if (url.includes('.mp4') || url.includes('.mov')) {
      return 'video';
    }
    return 'image';
  }

  private static async getUserSubscription(userId: string) {
    const { data } = await supabase
      .from('subscriptions')
      .select('tier, status, features')
      .eq('user_id', userId)
      .single();

    return data;
  }

  private static async getFeatureFlag(key: string): Promise<string> {
    const { data } = await supabase
      .from('feature_flags')
      .select('value')
      .eq('key', key)
      .eq('is_active', true)
      .single();

    return data?.value || '24'; // Default fallback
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