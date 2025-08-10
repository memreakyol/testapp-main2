import { supabase } from './supabase';

export class AnalyticsService {
  private static sessionId: string = Math.random().toString(36).substring(7);

  static async trackEvent(
    eventName: string, 
    properties: Record<string, any> = {},
    userId?: string
  ) {
    try {
      await supabase
        .from('analytics_events')
        .insert({
          user_id: userId || null,
          event_name: eventName,
          properties,
          session_id: this.sessionId,
        });
    } catch (error) {
      console.error('Error tracking event:', error);
    }
  }

  // App lifecycle events
  static async trackAppOpen(userId?: string) {
    await this.trackEvent('app_open', {
      timestamp: new Date().toISOString(),
    }, userId);
  }

  static async trackAppBackground(userId?: string) {
    await this.trackEvent('app_background', {
      timestamp: new Date().toISOString(),
    }, userId);
  }

  // Discovery events
  static async trackDiscoveryShow(userId: string, cardUserId: string) {
    await this.trackEvent('discovery_show', {
      card_user_id: cardUserId,
    }, userId);
  }

  static async trackSwipeRight(userId: string, targetUserId: string, matched: boolean = false) {
    await this.trackEvent('swipe_right', {
      target_user_id: targetUserId,
      matched,
    }, userId);
  }

  static async trackSwipeLeft(userId: string, targetUserId: string) {
    await this.trackEvent('swipe_left', {
      target_user_id: targetUserId,
    }, userId);
  }

  static async trackSuperSwipe(userId: string, targetUserId: string, matched: boolean = false) {
    await this.trackEvent('superswipe', {
      target_user_id: targetUserId,
      matched,
    }, userId);
  }

  // Messaging events
  static async trackMatchCreated(userId: string, matchId: string, otherUserId: string) {
    await this.trackEvent('match_created', {
      match_id: matchId,
      other_user_id: otherUserId,
    }, userId);
  }

  static async trackFirstMessageSent(userId: string, matchId: string) {
    await this.trackEvent('first_message_sent', {
      match_id: matchId,
    }, userId);
  }

  static async trackReplySent(userId: string, matchId: string) {
    await this.trackEvent('reply_sent', {
      match_id: matchId,
    }, userId);
  }

  static async trackMatchExpired(userId: string, matchId: string) {
    await this.trackEvent('match_expired', {
      match_id: matchId,
    }, userId);
  }

  // Premium events
  static async trackPremiumPurchaseOpen(userId: string, plan: string) {
    await this.trackEvent('premium_purchase_open', {
      plan,
    }, userId);
  }

  static async trackPremiumPurchaseSuccess(userId: string, plan: string, amount: number) {
    await this.trackEvent('premium_purchase_success', {
      plan,
      amount,
    }, userId);
  }

  static async trackFeatureUsed(userId: string, feature: string, metadata: Record<string, any> = {}) {
    await this.trackEvent(`feature_used_${feature}`, metadata, userId);
  }

  // Safety events
  static async trackReportFiled(userId: string, targetUserId: string, category: string) {
    await this.trackEvent('report_filed', {
      target_user_id: targetUserId,
      category,
    }, userId);
  }

  static async trackUserBlocked(userId: string, blockedUserId: string) {
    await this.trackEvent('user_blocked', {
      blocked_user_id: blockedUserId,
    }, userId);
  }

  // Profile events
  static async trackProfileComplete(userId: string) {
    await this.trackEvent('profile_complete', {}, userId);
  }

  static async trackProfileEdit(userId: string, fields: string[]) {
    await this.trackEvent('profile_edit', {
      fields_changed: fields,
    }, userId);
  }
}