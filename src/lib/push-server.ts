import webpush from 'web-push'
import { createClient } from '@supabase/supabase-js'

const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!
const privateKey = process.env.VAPID_PRIVATE_KEY!
const subject = process.env.VAPID_SUBJECT || 'mailto:admin@vincollins.edu.ng'

if (publicKey && privateKey) {
  webpush.setVapidDetails(subject, publicKey, privateKey)
}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

export interface PushPayload {
  title: string
  body: string
  url?: string
  tag?: string
  badgeCount?: number
}

/**
 * Send push notification to a specific user (student/parent/teacher)
 */
export async function sendPushToUser(userId: string, payload: PushPayload) {
  const supabase = createClient(supabaseUrl, supabaseServiceKey)

  const { data: subs, error } = await supabase
    .from('push_subscriptions')
    .select('*')
    .eq('user_id', userId)

  if (error || !subs || subs.length === 0) return { sent: 0 }

  return dispatchPushToSubscriptions(subs, payload)
}

/**
 * Send push notification to all students in a specific class (e.g. "JSS 1A", "SS 2 Science")
 */
export async function sendPushToClass(className: string, payload: PushPayload) {
  const supabase = createClient(supabaseUrl, supabaseServiceKey)

  // 1. Get user IDs in this class
  const { data: students, error: studentErr } = await supabase
    .from('profiles')
    .select('id')
    .eq('class', className)

  if (studentErr || !students || students.length === 0) return { sent: 0 }

  const userIds = students.map((s) => s.id)

  // 2. Fetch all push subscriptions for these students
  const { data: subs, error: subsErr } = await supabase
    .from('push_subscriptions')
    .select('*')
    .in('user_id', userIds)

  if (subsErr || !subs || subs.length === 0) return { sent: 0 }

  return dispatchPushToSubscriptions(subs, payload)
}

/**
 * Internal helper to send web-push packets and clean up expired tokens (HTTP 410 / 404)
 */
async function dispatchPushToSubscriptions(subscriptions: any[], payload: PushPayload) {
  const supabase = createClient(supabaseUrl, supabaseServiceKey)
  let sentCount = 0
  const expiredEndpoints: string[] = []

  const promises = subscriptions.map(async (sub) => {
    const pushSubscription = {
      endpoint: sub.endpoint,
      keys: {
        p256dh: sub.p256dh,
        auth: sub.auth,
      },
    }

    try {
      await webpush.sendNotification(
        pushSubscription,
        JSON.stringify(payload),
        {
          TTL: 60 * 60 * 24, // Keep for 24 hours if device is offline
          urgency: 'high',
        }
      )
      sentCount++
    } catch (err: any) {
      if (err.statusCode === 410 || err.statusCode === 404) {
        // Device unsubscribed or app uninstalled
        expiredEndpoints.push(sub.endpoint)
      } else {
        console.error('[WebPush] Send error:', err.message)
      }
    }
  })

  await Promise.all(promises)

  // Clean up dead subscriptions
  if (expiredEndpoints.length > 0) {
    await supabase
      .from('push_subscriptions')
      .delete()
      .in('endpoint', expiredEndpoints)
  }

  return { sent: sentCount }
}