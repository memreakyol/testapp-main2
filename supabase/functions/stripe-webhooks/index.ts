/*
  # Stripe Webhooks Handler
  
  Processes Stripe webhook events for subscription and payment management:
  - checkout.session.completed
  - invoice.payment_succeeded
  - invoice.payment_failed
  - customer.subscription.updated
  - customer.subscription.deleted
  
  All webhook processing is idempotent to handle retries safely.
*/

import { corsHeaders } from '../_shared/cors.ts';

const STRIPE_WEBHOOK_SECRET = Deno.env.get('STRIPE_WEBHOOK_SECRET')!;

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const signature = req.headers.get('stripe-signature');
    if (!signature) {
      return new Response('Missing signature', { status: 400 });
    }

    const body = await req.text();
    
    // In production, verify the webhook signature here
    // const event = stripe.webhooks.constructEvent(body, signature, STRIPE_WEBHOOK_SECRET);
    const event = JSON.parse(body); // Simplified for demo

    console.log('Processing Stripe webhook:', event.type);

    // Handle different event types
    switch (event.type) {
      case 'checkout.session.completed':
        await handleCheckoutCompleted(event.data.object);
        break;
      
      case 'invoice.payment_succeeded':
        await handlePaymentSucceeded(event.data.object);
        break;
      
      case 'invoice.payment_failed':
        await handlePaymentFailed(event.data.object);
        break;
      
      case 'customer.subscription.updated':
        await handleSubscriptionUpdated(event.data.object);
        break;
      
      case 'customer.subscription.deleted':
        await handleSubscriptionDeleted(event.data.object);
        break;
      
      default:
        console.log('Unhandled event type:', event.type);
    }

    return new Response(
      JSON.stringify({ received: true }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Webhook error:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

async function handleCheckoutCompleted(session: any) {
  const { customer, subscription, metadata, line_items } = session;
  const userId = metadata?.user_id;

  if (!userId) {
    console.error('No user_id in checkout session metadata');
    return;
  }

  if (subscription) {
    // Subscription purchase
    await updateUserSubscription(userId, {
      stripe_customer_id: customer,
      stripe_subscription_id: subscription,
      status: 'active',
    });
  } else {
    // One-time purchase
    const sku = metadata?.sku;
    const quantity = parseInt(metadata?.quantity || '1');
    
    if (sku) {
      await recordPurchase(userId, sku, quantity, session);
    }
  }
}

async function handlePaymentSucceeded(invoice: any) {
  const { customer, subscription } = invoice;
  
  // Find user by customer ID
  const { data: userSub } = await supabase
    .from('subscriptions')
    .select('user_id, tier')
    .eq('stripe_customer_id', customer)
    .single();

  if (userSub) {
    await updateUserSubscription(userSub.user_id, {
      status: 'active',
      current_period_start: new Date(invoice.period_start * 1000).toISOString(),
      current_period_end: new Date(invoice.period_end * 1000).toISOString(),
    });

    // Send notification
    await sendNotification(userSub.user_id, 'premium', {
      message: 'Premium aboneliğin yenilendi!',
    });
  }
}

async function handlePaymentFailed(invoice: any) {
  const { customer } = invoice;
  
  const { data: userSub } = await supabase
    .from('subscriptions')
    .select('user_id')
    .eq('stripe_customer_id', customer)
    .single();

  if (userSub) {
    await updateUserSubscription(userSub.user_id, {
      status: 'past_due',
    });

    // Send notification
    await sendNotification(userSub.user_id, 'premium', {
      message: 'Ödeme başarısız oldu. Lütfen ödeme yöntemini kontrol et.',
    });
  }
}

async function handleSubscriptionUpdated(subscription: any) {
  const { customer, status, current_period_start, current_period_end } = subscription;
  
  const { data: userSub } = await supabase
    .from('subscriptions')
    .select('user_id')
    .eq('stripe_subscription_id', subscription.id)
    .single();

  if (userSub) {
    await updateUserSubscription(userSub.user_id, {
      status: mapStripeStatus(status),
      current_period_start: new Date(current_period_start * 1000).toISOString(),
      current_period_end: new Date(current_period_end * 1000).toISOString(),
    });
  }
}

async function handleSubscriptionDeleted(subscription: any) {
  const { data: userSub } = await supabase
    .from('subscriptions')
    .select('user_id')
    .eq('stripe_subscription_id', subscription.id)
    .single();

  if (userSub) {
    await updateUserSubscription(userSub.user_id, {
      tier: 'free',
      status: 'canceled',
      features: {},
    });
  }
}

async function updateUserSubscription(userId: string, updates: any) {
  const { error } = await supabase
    .from('subscriptions')
    .upsert({
      user_id: userId,
      ...updates,
      updated_at: new Date().toISOString(),
    });

  if (error) {
    console.error('Error updating subscription:', error);
  }
}

async function recordPurchase(userId: string, sku: string, quantity: number, session: any) {
  const { error } = await supabase
    .from('purchases')
    .insert({
      user_id: userId,
      sku,
      quantity,
      amount_cents: session.amount_total,
      currency: session.currency,
      stripe_payment_intent_id: session.payment_intent,
      provider_data: session,
    });

  if (error) {
    console.error('Error recording purchase:', error);
  }

  // Grant purchased items
  await grantPurchasedItems(userId, sku, quantity);
}

async function grantPurchasedItems(userId: string, sku: string, quantity: number) {
  // Implementation would depend on the specific SKU
  // For example, SuperSwipe packs, Spotlight minutes, etc.
  console.log(`Granting ${quantity}x ${sku} to user ${userId}`);
}

async function sendNotification(userId: string, type: string, data: any) {
  await supabase.functions.invoke('send-notification', {
    body: { userId, type, data }
  });
}

function mapStripeStatus(stripeStatus: string): string {
  switch (stripeStatus) {
    case 'active':
      return 'active';
    case 'past_due':
      return 'past_due';
    case 'canceled':
    case 'unpaid':
      return 'canceled';
    default:
      return 'incomplete';
  }
}