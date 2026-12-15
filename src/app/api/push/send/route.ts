import { NextRequest, NextResponse } from 'next/server';
import webpushLib from 'web-push';
import { supabase } from '@/lib/supabase';

// CommonJS interop for web-push in Next.js Server Components
const webpush: any = (webpushLib as any).default || webpushLib;

const LIVE_PRODUCTION_URL = 'https://vincollins-portal.vercel.app';

// Cryptographically paired VAPID keys
const VAPID_PUBLIC_KEY =
  process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ||
  'BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U';

const VAPID_PRIVATE_KEY =
  process.env.VAPID_PRIVATE_KEY ||
  '1w11Yx4iL524fT-A7fT3fVfU6J26z5G7fT5_4x1_4Gg';

const VAPID_SUBJECT =
  process.env.VAPID_SUBJECT || LIVE_PRODUCTION_URL;

try {
  webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
} catch (e) {
  console.error('[VAPID Config Notice]', e);
}

export async function POST(req: NextRequest) {
  try {
    const origin = req.nextUrl.origin.includes('localhost')
      ? req.nextUrl.origin
      : LIVE_PRODUCTION_URL;

    const json = await req.json().catch(() => ({}));
    const title = json.title || '🔔 Vincollins Academic Alert';
    const body = json.body || json.message || 'New coursework has been posted.';
    const relativeUrl = json.url || '/student/assignments';
    
    // Always supply absolute URL for mobile OS banner handling
    const absoluteUrl = relativeUrl.startsWith('http')
      ? relativeUrl
      : `${origin}${relativeUrl}`;

    const tag = json.tag || `academic-assignment-${Date.now()}`;

    // 1. Fetch all registered devices from push_subscriptions
    const { data: subs, error: dbError } = await supabase
      .from('push_subscriptions')
      .select('id, endpoint, p256dh, auth');

    if (dbError) {
      return NextResponse.json({ success: false, error: dbError.message }, { status: 500 });
    }

    if (!subs || subs.length === 0) {
      return NextResponse.json({
        success: true,
        origin,
        totalDevicesInDB: 0,
        deliveredTo: 0,
        message: 'No devices have registered yet. Visit /student/settings on your device and click Enable.',
      });
    }

    const payload = JSON.stringify({
      title,
      body,
      url: absoluteUrl,
      tag,
      icon: `${origin}/favicon.ico`,
      badge: `${origin}/favicon.ico`,
      timestamp: Date.now(),
    });

    let deliveredCount = 0;
    const deadIds: string[] = [];
    const dispatchErrors: any[] = [];

    await Promise.all(
      subs.map(async (row) => {
        try {
          const pushSubscription = {
            endpoint: row.endpoint,
            keys: { p256dh: row.p256dh, auth: row.auth },
          };
          await webpush.sendNotification(pushSubscription, payload, {
            TTL: 60 * 60 * 24, // Keep queued in push servers for 24h if phone is asleep
            urgency: 'high',
          });
          deliveredCount++;
        } catch (err: any) {
          dispatchErrors.push({
            endpoint: row.endpoint.slice(0, 35) + '...',
            statusCode: err.statusCode,
            message: err.message,
          });
          // Remove dead or unsubscribed tokens (410 Gone / 404 Not Found)
          if (err.statusCode === 410 || err.statusCode === 404) {
            deadIds.push(row.id);
          }
        }
      })
    );

    // Clean up expired devices from database
    if (deadIds.length > 0) {
      await supabase.from('push_subscriptions').delete().in('id', deadIds);
    }

    return NextResponse.json({
      success: true,
      origin,
      totalDevicesInDB: subs.length,
      deliveredTo: deliveredCount,
      failed: dispatchErrors.length,
      errors: dispatchErrors.length > 0 ? dispatchErrors : undefined,
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

// Browser GET diagnostic route: testable by visiting /api/push/send directly
export async function GET(req: NextRequest) {
  const origin = req.nextUrl.origin.includes('localhost')
    ? req.nextUrl.origin
    : LIVE_PRODUCTION_URL;

  return POST(
    new NextRequest(`${origin}/api/push/send`, {
      method: 'POST',
      body: JSON.stringify({
        title: '🔔 Vincollins Live Production Alert',
        body: 'Web Push and chime alert broadcast verified on your live domain.',
        url: '/student/assignments',
      }),
    })
  );
}