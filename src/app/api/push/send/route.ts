// app/api/push/send/route.ts
import { NextRequest, NextResponse } from 'next/server'
import webpush from 'web-push'
import { createClient } from '@supabase/supabase-js'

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
    const body = await req.json()
    const {
      userId,
      userIds,
      classes, // Optional: e.g. ['JSS 1', 'SSS 2']
      title = '🎓 Vincollins College',
      message,
      body: messageBody,
      url = '/student/assignments',
      tag,
    } = body

    const contentText = messageBody || message || 'New coursework update posted in your portal.'

    // 1. Initialize Supabase Admin (bypasses RLS so teachers can notify students)
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    const supabase = createClient(supabaseUrl, supabaseKey, {
      auth: { persistSession: false },
    })

    // 2. Build the query to find target device subscriptions
    let query = supabase.from('push_subscriptions').select('*')

    if (userId) {
      // Send to one specific user
      query = query.eq('user_id', userId)
    } else if (userIds && Array.isArray(userIds) && userIds.length > 0) {
      // Send to list of specific users
      query = query.in('user_id', userIds)
    } else if (classes && Array.isArray(classes) && classes.length > 0) {
      // If target classes are specified, find student user_ids in those classes
      const { data: studentProfiles } = await supabase
        .from('profiles')
        .select('id')
        .in('class_name', classes)

      if (studentProfiles && studentProfiles.length > 0) {
        const studentIds = studentProfiles.map((s) => s.id)
        query = query.in('user_id', studentIds)
      }
    }

    const { data: subscriptions, error } = await query

    if (error) {
      console.error('[API Push Send] Supabase error:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    if (!subscriptions || subscriptions.length === 0) {
      console.warn('[API Push Send] No devices found for query')
      return NextResponse.json({
        success: false,
        message: 'No subscribed devices found in the database. Enable push notifications in Student Settings first.',
        deliveredTo: 0,
      })
    }

    // 3. Prepare Notification Payload with sound, renotify, and unique tag
    const payload = JSON.stringify({
      title,
      body: contentText,
      url,
      tag: tag || `vincollins-alert-${Date.now()}`,
      icon: '/icons/icon-192x192.png',
      badge: '/icons/icon-72x72.png',
      data: { url },
      silent: false,
      requireInteraction: true,
      renotify: true,
    })

    // 4. Dispatch Web Push to all matched devices in parallel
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
          return await webpush.sendNotification(pushSubscription, payload, {
            TTL: 86400,
            urgency: 'high',
          })
        } catch (sendErr: unknown) {
          // If subscription has expired or user revoked permission (HTTP 404/410), delete it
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
      totalDevices: subscriptions.length,
      deliveredTo: successful,
      failed,
    })
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : 'Internal error'
    console.error('[API Push Send] Fatal Error:', errorMsg)
    return NextResponse.json({ error: errorMsg }, { status: 500 })
  }
}