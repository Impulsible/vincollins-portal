import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

export async function POST(req: NextRequest) {
  try {
    const { subscription, userId } = await req.json()

    if (!subscription || !subscription.endpoint) {
      return NextResponse.json({ error: 'Invalid subscription payload' }, { status: 400 })
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey)

    const endpoint = subscription.endpoint
    const p256dh = subscription.keys?.p256dh
    const auth = subscription.keys?.auth
    const userAgent = req.headers.get('user-agent') || ''

    if (!p256dh || !auth) {
      return NextResponse.json({ error: 'Missing encryption keys' }, { status: 400 })
    }

    // Upsert subscription into Supabase
    const { error } = await supabase.from('push_subscriptions').upsert(
      {
        user_id: userId || null,
        endpoint,
        p256dh,
        auth,
        user_agent: userAgent,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'endpoint' }
    )

    if (error) {
      console.error('[Push API] Upsert error:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, message: 'Subscribed successfully' })
  } catch (err: any) {
    console.error('[Push API] Server error:', err)
    return NextResponse.json({ error: err.message || 'Internal error' }, { status: 500 })
  }
}