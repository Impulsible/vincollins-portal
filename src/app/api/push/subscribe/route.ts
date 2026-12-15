// app/api/push/subscribe/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { subscription, userId } = body

    if (!subscription || !subscription.endpoint || !subscription.keys) {
      return NextResponse.json(
        { error: 'Invalid subscription object' },
        { status: 400 }
      )
    }

    const supabase = await createClient()

    // Determine current user ID if not explicitly passed
    let finalUserId = userId
    if (!finalUserId) {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      finalUserId = user?.id || null
    }

    const { endpoint, keys } = subscription
    const userAgent = req.headers.get('user-agent') || 'Unknown'

    // Upsert subscription (replace existing if endpoint already registered)
    const { error } = await supabase.from('push_subscriptions').upsert(
      {
        user_id: finalUserId,
        endpoint,
        p256dh: keys.p256dh,
        auth: keys.auth,
        user_agent: userAgent,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'endpoint' }
    )

    if (error) {
      console.error('[API Subscribe] Supabase error:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal error'
    console.error('[API Subscribe] Error:', message)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}