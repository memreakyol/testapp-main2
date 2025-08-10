import { supabase } from './supabase';
import { AnalyticsService } from './analytics';

export class SafetyService {
  static async reportUser(
    reporterId: string,
    targetUserId: string,
    category: string,
    description?: string,
    matchId?: string,
    messageId?: string
  ) {
    try {
      const { data, error } = await supabase
        .from('safety_reports')
        .insert({
          reporter_id: reporterId,
          target_user_id: targetUserId,
          category,
          description,
          match_id: matchId,
          message_id: messageId,
        })
        .select()
        .single();

      if (error) throw error;

      // Track analytics
      await AnalyticsService.trackReportFiled(reporterId, targetUserId, category);

      // Update target user's trust score
      await this.updateTrustScore(targetUserId, -0.1);

      return { success: true, reportId: data.id };
    } catch (error) {
      console.error('Error reporting user:', error);
      return { success: false, error: error.message };
    }
  }

  static async blockUser(blockerId: string, blockedId: string) {
    try {
      // Create block relationship
      const { error: blockError } = await supabase
        .from('blocks')
        .insert({
          blocker_id: blockerId,
          blocked_id: blockedId,
        });

      if (blockError) throw blockError;

      // Remove any existing matches
      await supabase
        .from('matches')
        .update({ status: 'unmatched' })
        .or(`and(user_a_id.eq.${blockerId},user_b_id.eq.${blockedId}),and(user_a_id.eq.${blockedId},user_b_id.eq.${blockerId})`);

      // Track analytics
      await AnalyticsService.trackUserBlocked(blockerId, blockedId);

      return { success: true };
    } catch (error) {
      console.error('Error blocking user:', error);
      return { success: false, error: error.message };
    }
  }

  static async getBlockedUsers(userId: string) {
    try {
      const { data, error } = await supabase
        .from('blocks')
        .select(`
          blocked_id,
          created_at,
          blocked_user:users!blocked_id(
            profiles(display_name)
          )
        `)
        .eq('blocker_id', userId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error('Error getting blocked users:', error);
      return [];
    }
  }

  static async unblockUser(blockerId: string, blockedId: string) {
    try {
      const { error } = await supabase
        .from('blocks')
        .delete()
        .eq('blocker_id', blockerId)
        .eq('blocked_id', blockedId);

      if (error) throw error;
      return { success: true };
    } catch (error) {
      console.error('Error unblocking user:', error);
      return { success: false, error: error.message };
    }
  }

  private static async updateTrustScore(userId: string, delta: number) {
    try {
      const { data: user } = await supabase
        .from('users')
        .select('trust_score')
        .eq('id', userId)
        .single();

      if (user) {
        const newScore = Math.max(0, Math.min(1, (user.trust_score || 1.0) + delta));
        
        await supabase
          .from('users')
          .update({ trust_score: newScore })
          .eq('id', userId);
      }
    } catch (error) {
      console.error('Error updating trust score:', error);
    }
  }

  static async moderateContent(content: string): Promise<boolean> {
    // Basic content moderation
    const inappropriateWords = [
      'spam', 'scam', 'fake', 'bot', 'money', 'bitcoin', 'crypto',
      // Add more inappropriate words as needed
    ];

    const lowerContent = content.toLowerCase();
    return inappropriateWords.some(word => lowerContent.includes(word));
  }

  static async checkSpamBehavior(userId: string): Promise<boolean> {
    try {
      // Check for rapid messaging
      const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
      const { count: messageCount } = await supabase
        .from('messages')
        .select('*', { count: 'exact', head: true })
        .eq('from_user_id', userId)
        .gte('created_at', oneHourAgo.toISOString());

      // Check for rapid swiping
      const { count: swipeCount } = await supabase
        .from('likes')
        .select('*', { count: 'exact', head: true })
        .eq('from_user_id', userId)
        .gte('created_at', oneHourAgo.toISOString());

      return (messageCount || 0) > 50 || (swipeCount || 0) > 100;
    } catch (error) {
      console.error('Error checking spam behavior:', error);
      return false;
    }
  }
}