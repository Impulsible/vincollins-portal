'use client'

import { useState, useEffect, useCallback } from 'react'
import { Bell, X, CheckCircle2 } from 'lucide-react'
import { supabase } from '@/lib/supabase'

function urlBase64ToUint8Array(base64String: string) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const rawData = window.atob(base64)
  const outputArray = new Uint8Array(rawData.length)
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i)
  }
  return outputArray
}

export function PushNotificationPrompt() {
  const [showPrompt, setShowPrompt] = useState(false)
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)

  const registerSubscriptionSilently = useCallback(async () => {
    try {
      const reg = await navigator.serviceWorker.ready
      const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
      if (!vapidKey) return

      let sub = await reg.pushManager.getSubscription()
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidKey),
        })
      }

      const { data: { user } } = await supabase.auth.getUser()

      await fetch('/api/push/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subscription: sub, userId: user?.id || null }),
      })
    } catch {
      // Silent fail
    }
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined' || !('Notification' in window) || !('serviceWorker' in navigator)) {
      return
    }

    if (Notification.permission === 'granted') {
      registerSubscriptionSilently()
      return
    }

    if (Notification.permission === 'denied') {
      return
    }

    const dismissed = localStorage.getItem('vincollins-push-dismissed')
    const lastDismissed = dismissed ? parseInt(dismissed, 10) : 0
    const threeDays = 3 * 24 * 60 * 60 * 1000

    if (Date.now() - lastDismissed > threeDays) {
      const timer = setTimeout(() => setShowPrompt(true), 6000)
      return () => clearTimeout(timer)
    }
  }, [registerSubscriptionSilently])

  const handleEnable = async () => {
    setLoading(true)
    try {
      const permission = await Notification.requestPermission()
      if (permission !== 'granted') {
        setShowPrompt(false)
        return
      }

      const reg = await navigator.serviceWorker.ready
      const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
      if (!vapidKey) throw new Error('VAPID key not configured')

      let sub = await reg.pushManager.getSubscription()
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidKey),
        })
      }

      const { data: { user } } = await supabase.auth.getUser()

      await fetch('/api/push/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subscription: sub, userId: user?.id || null }),
      })

      // Immediate visual confirmation on device
      reg.showNotification('🎓 Vincollins College', {
        body: 'Instant alerts activated! You will receive pop notifications for new assignments.',
        icon: '/favicon.ico',
        badge: '/favicon.ico',
        tag: `vincollins-welcome-${Date.now()}`,
        requireInteraction: true,
        data: { url: '/student/assignments' },
      }).catch(() => {})

      setSuccess(true)
      setTimeout(() => setShowPrompt(false), 2500)
    } catch (err) {
      console.error('[PushPrompt] Error:', err)
      setShowPrompt(false)
    } finally {
      setLoading(false)
    }
  }

  const handleDismiss = () => {
    setShowPrompt(false)
    localStorage.setItem('vincollins-push-dismissed', Date.now().toString())
  }

  if (!showPrompt) return null

  return (
    <div className="fixed bottom-20 left-3 right-3 sm:bottom-6 sm:left-auto sm:right-6 sm:w-96 z-50 bg-[#0A2472] text-white rounded-2xl shadow-2xl shadow-[#0A2472]/50 border border-white/20 p-4 animate-in slide-in-from-bottom-4 duration-300">
      <button
        onClick={handleDismiss}
        className="absolute top-3 right-3 p-1 text-white/50 hover:text-white transition-colors"
        aria-label="Dismiss alert"
      >
        <X className="h-4 w-4" />
      </button>

      {success ? (
        <div className="flex items-center gap-3 py-2 text-emerald-300">
          <CheckCircle2 className="h-6 w-6 flex-shrink-0" />
          <div>
            <p className="font-bold text-sm">Instant Alerts Activated!</p>
            <p className="text-xs text-white/80">You will be alerted for assignments & report cards.</p>
          </div>
        </div>
      ) : (
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center flex-shrink-0 text-xl">
            <Bell className="h-5 w-5 text-amber-300 animate-bounce" />
          </div>
          <div className="flex-1 min-w-0 pr-2">
            <p className="font-bold text-sm">Enable Instant Alerts</p>
            <p className="text-xs text-white/70 mt-0.5 leading-relaxed">
              Get pop notifications on your phone or laptop icon whenever homework, exams, or report cards are posted.
            </p>
            <div className="flex items-center gap-2 mt-3">
              <button
                onClick={handleEnable}
                disabled={loading}
                className="flex-1 bg-white text-[#0A2472] rounded-xl py-2 px-3 text-xs font-bold hover:bg-white/90 active:scale-95 transition-all text-center"
              >
                {loading ? 'Activating...' : 'Turn On Notifications'}
              </button>
              <button
                onClick={handleDismiss}
                className="px-3 py-2 text-xs text-white/60 hover:text-white transition-colors rounded-xl"
              >
                Later
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}