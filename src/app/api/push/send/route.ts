// src/app/api/push/send/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import * as webpushLib from 'web-push';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Safe resolution for CommonJS / ESM interop in Next.js
const webpush: any = (webpushLib as any).default || webpushLib;

function initVapid() {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT || 'mailto:admin@vincollins.edu';

  if (!publicKey || !privateKey) {
    throw new Error('VAPID keys missing. Please verify NEXT_PUBLIC_VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY in .env.local');
  }

  webpush.setVapidDetails(subject, publicKey, privateKey);
}

export async function POST(req: NextRequest) {
  try {
    initVapid();

    const body = await req.json().catch(() => ({}));
    const {
      title = 'Vincollins College Notification',
      body: messageBody,
      message,
      url = '/student/assignments',
      tag,
      icon = '/favicon.ico',
      badge = '/favicon.ico',
      userId, // Optional: if omitted, broadcasts to ALL enrolled student devices
    } = body;

    const notificationText = messageBody || message || 'You have a new update from your teacher.';

    // Initialize Supabase admin client (Service Role has bypass RLS permissions)
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Fetch target devices
    let query = supabase.from('push_subscriptions').select('*');
    if (userId) {
      query = query.eq('user_id', userId);
    }

    const { data: subscriptions, error: dbError } = await query;

    if (dbError) {
      console.error('[Push Send] DB Query error:', dbError);
      return NextResponse.json({ error: dbError.message }, { status: 500 });
    }

    if (!subscriptions || subscriptions.length === 0) {
      return NextResponse.json({
        success: true,
        message: 'No active push subscriptions found',
        deliveredTo: 0,
        totalDevices: 0,
      });
    }

    // Build notification payload
    const payload = JSON.stringify({
      title,
      body: notificationText,
      icon,
      badge,
      url,
      tag: tag || `vincollins-${Date.now()}`,
      data: { url },
      silent: false,
      requireInteraction: true,
      renotify: true,
      vibrate: [200, 100, 200, 100, 200],
    });

    let deliveredCount = 0;
    let failedCount = 0;
    const deadSubscriptionIds: string[] = [];

    // Send push notification to every target subscription
    await Promise.allSettled(
      subscriptions.map(async (sub) => {
        const pushSubscription = {
          endpoint: sub.endpoint,
          keys: {
            p256dh: sub.p256dh,
            auth: sub.auth,
          },
        };

        try {
          await webpush.sendNotification(pushSubscription, payload, {
            TTL: 86400, // 24 hours
            urgency: 'high',
          });
          deliveredCount++;
        } catch (err: any) {
          failedCount++;
          console.error(`[Push Send] Failed for ${sub.endpoint.slice(0, 30)}...:`, err.statusCode || err.message);

          // If the endpoint is expired or unsubscribed (410 Gone / 404 Not Found), mark for deletion
          if (err.statusCode === 410 || err.statusCode === 404) {
            deadSubscriptionIds.push(sub.id);
          }
        }
      })
    );

    // Clean up expired or revoked endpoints
    if (deadSubscriptionIds.length > 0) {
      await supabase
        .from('push_subscriptions')
        .delete()
        .in('id', deadSubscriptionIds);
    }

    return NextResponse.json({
      success: true,
      totalDevices: subscriptions.length,
      deliveredTo: deliveredCount,
      failed: failedCount,
    });
  } catch (error: any) {
    console.error('[Push Send API Error]:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to dispatch push notifications' },
      { status: 500 }
    );
  }
}