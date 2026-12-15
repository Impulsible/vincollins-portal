import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const { subscription, userId } = body;

    // Normalize keys regardless of how the client serialized PushSubscription
    const endpoint = subscription?.endpoint || body.endpoint;
    const p256dh = subscription?.keys?.p256dh || body.keys?.p256dh || body.p256dh;
    const auth = subscription?.keys?.auth || body.keys?.auth || body.auth;

    if (!endpoint || !p256dh || !auth) {
      return NextResponse.json(
        { error: 'Invalid subscription object. Missing endpoint or encryption keys.' },
        { status: 400 }
      );
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const userAgent = req.headers.get('user-agent') || 'Unknown Device';

    const payload = {
      endpoint,
      p256dh,
      auth,
      user_id: userId || null,
      user_agent: userAgent,
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await supabase
      .from('push_subscriptions')
      .upsert(payload, { onConflict: 'endpoint' })
      .select()
      .single();

    if (error) {
      console.error('[Push Subscribe API] Database Upsert Error:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Get total devices currently registered
    const { count } = await supabase
      .from('push_subscriptions')
      .select('*', { count: 'exact', head: true });

    return NextResponse.json({
      success: true,
      message: 'Push subscription successfully registered and active.',
      subscriptionId: data?.id,
      totalRegisteredDevices: count || 1,
    });
  } catch (err: any) {
    console.error('[Push Subscribe API] Unexpected Exception:', err);
    return NextResponse.json({ error: err.message || 'Internal server error' }, { status: 500 });
  }
}