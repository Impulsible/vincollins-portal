// app/api/push/send/route.ts
import { NextRequest, NextResponse } from 'next/server'
import webpush from 'web-push'
import { createClient } from '@/lib/supabase/server'

// Configure Web Push with VAPID
if (
  process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY &&
  process.env.VAPID_PRIVATE_KEY
) {
  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT || 'mailto:admin@vincollins.edu',
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
    process.env.VAPID_PRIVATE_KEY
  )
}

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await req.json()
    const {
      userId,
      title = '🎓 Vincollins College',
      message = 'New update posted in your portal.',
      url = '/student/assignments',
    } = body

    // Target either specific user or the current user requesting test
    const targetUserId = userId || user.id

    const { data: subscriptions, error } = await supabase
      .from('push_subscriptions')
      .select('*')
      .eq('user_id', targetUserId)

    if (error || !subscriptions || subscriptions.length === 0) {
      return NextResponse.json(
        { error: 'No registered push devices found for this user.' },
        { status: 404 }
      )
    }

    const payload = JSON.stringify({
      title,
      body: message,
      url,
      tag: 'vincollins-live-alert',
      badgeCount: 1,
    })

    const results = await Promise.allSettled(
      subscriptions.map(async (sub) => {
        const pushSubscription = {
          endpoint: sub.endpoint,
          keys: {
            p256dh: sub.p256dh,
            auth: sub.auth,
          },
        }

        try {
          return await webpush.sendNotification(pushSubscription, payload)
        } catch (sendErr: unknown) {
          // If subscription has expired / user uninstalled (410 Gone), remove it
          const errObj = sendErr as { statusCode?: number }
          if (errObj.statusCode === 410 || errObj.statusCode === 404) {
            await supabase
              .from('push_subscriptions')
              .delete()
              .eq('endpoint', sub.endpoint)
          }
          throw sendErr
        }
      })
    )

    const successful = results.filter((r) => r.status === 'fulfilled').length
    const failed = results.filter((r) => r.status === 'rejected').length

    return NextResponse.json({
      success: true,
      deliveredTo: successful,
      failed,
    })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal error'
    console.error('[API Push Send] Error:', message)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}