/*
  # Send Push Notification Function
  
  Handles sending push notifications to users for various events:
  - New matches
  - New messages
  - Match expiration warnings
  - Premium notifications
  
  Input: { 
    userId: string, 
    type: 'match' | 'message' | 'expiry' | 'premium',
    data: any 
  }
*/

import { corsHeaders } from '../_shared/cors.ts';

interface NotificationPayload {
  userId: string;
  type: 'match' | 'message' | 'expiry' | 'premium';
  data: any;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const { userId, type, data }: NotificationPayload = await req.json();

    if (!userId || !type) {
      return new Response(
        JSON.stringify({ error: 'userId and type are required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Get user's devices
    const { data: devices, error: devicesError } = await supabase
      .from('devices')
      .select('push_token, platform')
      .eq('user_id', userId);

    if (devicesError || !devices || devices.length === 0) {
      return new Response(
        JSON.stringify({ error: 'No devices found for user' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Generate notification content based on type
    const notificationContent = generateNotificationContent(type, data);

    // Send notifications to all user devices
    const notifications = devices.map(device => ({
      to: device.push_token,
      sound: 'default',
      title: notificationContent.title,
      body: notificationContent.body,
      data: {
        type,
        ...data,
      },
      categoryId: type === 'message' ? 'message' : 'match',
    }));

    // Send via Expo Push API (in production, you'd use the actual Expo Push service)
    const results = await Promise.allSettled(
      notifications.map(async (notification) => {
        // Mock notification sending - in production use Expo Push API
        console.log('Sending notification:', notification);
        return { success: true };
      })
    );

    const successCount = results.filter(r => r.status === 'fulfilled').length;

    return new Response(
      JSON.stringify({ 
        success: true, 
        sent: successCount,
        total: notifications.length 
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error sending notification:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

function generateNotificationContent(type: string, data: any) {
  switch (type) {
    case 'match':
      return {
        title: '🎉 Yeni Eşleşme!',
        body: `${data.otherUserName} ile eşleştiniz! Şimdi mesajlaşabilirsiniz.`,
      };
    
    case 'message':
      return {
        title: data.senderName || 'Yeni Mesaj',
        body: data.messagePreview || 'Size yeni bir mesaj gönderdi',
      };
    
    case 'expiry':
      return {
        title: '⏰ Eşleşme Dolmak Üzere',
        body: `${data.otherUserName} ile eşleşmeniz ${data.hoursLeft} saat içinde dolacak`,
      };
    
    case 'premium':
      return {
        title: '👑 Premium Özellik',
        body: data.message || 'Premium özelliği keşfedin',
      };
    
    default:
      return {
        title: 'BeeLine',
        body: 'Yeni bildiriminiz var',
      };
  }
}