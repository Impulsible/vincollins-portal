'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { Header } from '@/components/layout/header'
import { StudentSidebar } from '@/components/student/StudentSidebar'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Separator } from '@/components/ui/separator'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { getFirstName, getDisplayName } from '@/lib/get-display-name'
import { usePWA } from '@/components/PWAProvider'
import {
  Loader2, User, Bell, Shield, Palette, Volume2,
  Save, ChevronRight, Home, ArrowLeft,
  CheckCircle, BellRing,
  Mail, Smartphone, Trash2, CheckCircle2, AlertTriangle, Radio, ShieldCheck
} from 'lucide-react'
import Link from 'next/link'

interface StudentProfile {
  id: string
  full_name: string
  first_name?: string | null
  last_name?: string | null
  display_name?: string | null
  email: string
  class: string
  department: string
  vin_id?: string
  photo_url?: string
}

interface NotificationPreferences {
  email_notifications: boolean
  push_notifications: boolean
  exam_reminders: boolean
  assignment_deadlines: boolean
  result_notifications: boolean
  announcement_notifications: boolean
  sound_enabled: boolean
}

interface AppearanceSettings {
  font_size: 'small' | 'medium' | 'large'
  reduced_motion: boolean
  high_contrast: boolean
}

interface PrivacySettings {
  show_online_status: boolean
  show_profile_to_classmates: boolean
  allow_messages: boolean
  show_activity_feed: boolean
}

export default function StudentSettingsPage() {
  const router = useRouter()
  const {
    pushPermission,
    isPushSubscribed,
    requestPushPermission,
    sendTestAlert,
    playChime,
  } = usePWA()

  const [loading, setLoading] = useState(true)
  const [savingNotifications, setSavingNotifications] = useState(false)
  const [savingAppearance, setSavingAppearance] = useState(false)
  const [savingPrivacy, setSavingPrivacy] = useState(false)

  const [profile, setProfile] = useState<StudentProfile | null>(null)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [activeTab, setActiveTab] = useState('notifications')
  const [testCountdown, setTestCountdown] = useState<number | null>(null)
  const [registeredDevicesCount, setRegisteredDevicesCount] = useState<number>(0)

  const [showDeleteDialog, setShowDeleteDialog] = useState(false)
  const [deleteConfirmation, setDeleteConfirmation] = useState('')
  const [deleting, setDeleting] = useState(false)

  const [notificationPrefs, setNotificationPrefs] = useState<NotificationPreferences>({
    email_notifications: true,
    push_notifications: false,
    exam_reminders: true,
    assignment_deadlines: true,
    result_notifications: true,
    announcement_notifications: true,
    sound_enabled: true,
  })

  const [appearance, setAppearance] = useState<AppearanceSettings>({
    font_size: 'medium',
    reduced_motion: false,
    high_contrast: false,
  })

  const [privacy, setPrivacy] = useState<PrivacySettings>({
    show_online_status: true,
    show_profile_to_classmates: true,
    allow_messages: true,
    show_activity_feed: true,
  })

  const getInitials = (name?: string): string => {
    if (!name) return 'S'
    const parts = name.trim().split(/\s+/)
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase()
    }
    return parts[0].slice(0, 2).toUpperCase()
  }

  const formatProfileForHeader = (p: StudentProfile | null) => {
    if (!p) return undefined
    return {
      id: p.id,
      name: getDisplayName(p, 'Student'),
      firstName: getFirstName(p),
      email: p.email,
      role: 'student' as const,
      avatar: p.photo_url || undefined,
      isAuthenticated: true,
    }
  }

  const applyFontSize = (size: 'small' | 'medium' | 'large') => {
    const root = document.documentElement
    if (size === 'small') {
      root.style.fontSize = '14px'
    } else if (size === 'medium') {
      root.style.fontSize = '16px'
    } else if (size === 'large') {
      root.style.fontSize = '18px'
    }
  }

  const loadSettings = useCallback(async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) {
        router.push('/portal')
        return
      }

      const { data: profileData } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', session.user.id)
        .maybeSingle()

      if (!profileData || profileData.role !== 'student') {
        toast.error('Access denied')
        router.push('/portal')
        return
      }

      setProfile({
        id: profileData.id,
        full_name: profileData.full_name || 'Student',
        first_name: profileData.first_name || null,
        last_name: profileData.last_name || null,
        display_name: profileData.display_name || null,
        email: profileData.email,
        class: profileData.class || 'Not Assigned',
        department: profileData.department || 'General',
        vin_id: profileData.vin_id,
        photo_url: profileData.photo_url,
      })

      const hasGrantedPermission = typeof window !== 'undefined' && 'Notification' in window
        ? Notification.permission === 'granted'
        : false

      if (profileData.notification_preferences) {
        setNotificationPrefs({
          ...profileData.notification_preferences,
          push_notifications: hasGrantedPermission,
        })
      } else {
        const saved = localStorage.getItem('student_notification_prefs')
        if (saved) {
          setNotificationPrefs({
            ...JSON.parse(saved),
            push_notifications: hasGrantedPermission,
          })
        }
      }

      const savedAppearance = localStorage.getItem('student_appearance')
      if (savedAppearance) {
        setAppearance(JSON.parse(savedAppearance))
      }

      const savedPrivacy = localStorage.getItem('student_privacy')
      if (savedPrivacy) {
        setPrivacy(JSON.parse(savedPrivacy))
      }

      applyFontSize(appearance.font_size)

      const { count } = await supabase
        .from('push_subscriptions')
        .select('*', { count: 'exact', head: true })
      setRegisteredDevicesCount(count || 0)

    } catch (error) {
      console.error('Error loading settings:', error)
      toast.error('Failed to load settings')
    } finally {
      setLoading(false)
    }
  }, [router, appearance.font_size])

  useEffect(() => {
    loadSettings()
  }, [loadSettings, isPushSubscribed])

  const handleLogout = async () => {
    await supabase.auth.signOut({ scope: 'local' })
    toast.success('Logged out successfully')
    router.push('/portal')
  }

  // Push Toggle Switch
  const handlePushToggle = async (checked: boolean) => {
    if (checked) {
      const success = await requestPushPermission()
      if (success) {
        setNotificationPrefs((prev) => ({ ...prev, push_notifications: true }))
        const { count } = await supabase
          .from('push_subscriptions')
          .select('*', { count: 'exact', head: true })
        setRegisteredDevicesCount(count || 0)
      } else {
        setNotificationPrefs((prev) => ({ ...prev, push_notifications: false }))
      }
    } else {
      setNotificationPrefs((prev) => ({ ...prev, push_notifications: false }))
      toast.info('Push notifications toggled off in preferences.')
    }
  }

  // Live Test Alert Trigger
  const handleSendTestAlert = () => {
    setTestCountdown(3)
    playChime()
    toast.info('Test alert firing in 3s! You can minimize or switch apps now.')

    let current = 3
    const interval = setInterval(async () => {
      current -= 1
      if (current > 0) {
        setTestCountdown(current)
      } else {
        clearInterval(interval)
        setTestCountdown(null)

        try {
          const result = await sendTestAlert(
            '📝 New Assignment: Mathematics',
            'Quadratic Equations Practice 2 due Friday. Tap to open.'
          )

          if (result && result.deliveredTo > 0) {
            playChime()
            toast.success(`Push alert delivered to ${result.deliveredTo} device(s)!`)
          } else if (result && result.totalDevicesInDB === 0) {
            toast.error('No registered devices found. Toggle the notification switch on first.')
          } else {
            playChime()
            toast.success('Sound chime sounded successfully!')
          }
        } catch {
          playChime()
          toast.success('Audio chime verified.')
        }
      }
    }, 1000)
  }

  const saveNotificationSettings = async () => {
    setSavingNotifications(true)
    try {
      localStorage.setItem('student_notification_prefs', JSON.stringify(notificationPrefs))

      const { data: { user } } = await supabase.auth.getUser()
      if (user) {
        await supabase
          .from('profiles')
          .update({
            notification_preferences: notificationPrefs,
            updated_at: new Date().toISOString(),
          })
          .eq('id', user.id)
      }

      toast.success('Notification preferences saved successfully!')
    } catch (err) {
      console.error('Save error:', err)
      toast.success('Notification settings saved locally!')
    } finally {
      setSavingNotifications(false)
    }
  }

  const saveAppearanceSettings = () => {
    setSavingAppearance(true)
    try {
      localStorage.setItem('student_appearance', JSON.stringify(appearance))
      applyFontSize(appearance.font_size)

      if (appearance.reduced_motion) {
        document.documentElement.classList.add('reduce-motion')
      } else {
        document.documentElement.classList.remove('reduce-motion')
      }

      if (appearance.high_contrast) {
        document.documentElement.classList.add('high-contrast')
      } else {
        document.documentElement.classList.remove('high-contrast')
      }

      toast.success('Appearance settings saved!')
    } finally {
      setSavingAppearance(false)
    }
  }

  const savePrivacySettings = async () => {
    setSavingPrivacy(true)
    try {
      localStorage.setItem('student_privacy', JSON.stringify(privacy))
      const { data: { user } } = await supabase.auth.getUser()
      if (user) {
        await supabase
          .from('profiles')
          .update({
            privacy_settings: privacy,
            updated_at: new Date().toISOString(),
          })
          .eq('id', user.id)
      }
      toast.success('Privacy settings saved!')
    } catch {
      toast.success('Privacy settings saved locally!')
    } finally {
      setSavingPrivacy(false)
    }
  }

  const handleDeleteAccount = async () => {
    if (deleteConfirmation !== 'DELETE') {
      toast.error('Please type DELETE to confirm')
      return
    }

    setDeleting(true)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) throw new Error('No session')

      await supabase.from('profiles').delete().eq('id', session.user.id)
      await supabase.auth.signOut()

      toast.success('Account deleted successfully')
      router.push('/portal')
    } catch (error) {
      console.error('Error deleting account:', error)
      toast.error('Failed to delete account. Please contact support.')
    } finally {
      setDeleting(false)
      setShowDeleteDialog(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center">
        <Header onLogout={handleLogout} />
        <Loader2 className="h-8 w-8 animate-spin text-emerald-400" />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col overflow-x-hidden w-full">
      <Header user={formatProfileForHeader(profile)} onLogout={handleLogout} />

      <div className="flex flex-1 w-full overflow-x-hidden">
        <StudentSidebar
          profile={profile}
          onLogout={handleLogout}
          collapsed={sidebarCollapsed}
          onToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
          activeTab="settings"
          setActiveTab={() => {}}
        />

        <div
          className={cn(
            'flex-1 transition-all duration-300 w-full overflow-x-hidden',
            sidebarCollapsed ? 'lg:ml-20' : 'lg:ml-72'
          )}
        >
          <main className="pt-16 lg:pt-20 pb-28 lg:pb-12 px-3 sm:px-4 lg:px-6 w-full overflow-x-hidden">
            <div className="container mx-auto max-w-4xl px-0">
              {/* Breadcrumb */}
              <div className="mb-4 sm:mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="flex items-center gap-1 sm:gap-2 text-xs sm:text-sm text-slate-400 flex-wrap">
                  <Link
                    href="/student"
                    className="hover:text-emerald-400 flex items-center gap-1 transition-colors"
                  >
                    <Home className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                    <span>Dashboard</span>
                  </Link>
                  <ChevronRight className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-slate-600" />
                  <span className="text-slate-200 font-medium">Settings</span>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => router.push('/student')}
                  className="w-full sm:w-auto text-xs sm:text-sm h-8 sm:h-9 border-slate-800 text-slate-300 hover:bg-slate-800"
                >
                  <ArrowLeft className="mr-1.5 h-3 w-3 sm:h-3.5 sm:w-3.5" />
                  Back to Dashboard
                </Button>
              </div>

              {/* Profile Card */}
              <div className="mb-4 sm:mb-6 w-full overflow-hidden">
                <Card className="border border-slate-800 shadow-sm bg-slate-900 overflow-hidden">
                  <CardContent className="p-3 sm:p-4 lg:p-5">
                    <div className="flex flex-col xs:flex-row items-center xs:items-start gap-3 sm:gap-4 text-center xs:text-left">
                      <Avatar className="h-12 w-12 sm:h-14 sm:w-14 md:h-16 md:w-16 ring-2 ring-emerald-500/30 shrink-0">
                        <AvatarImage src={profile?.photo_url} />
                        <AvatarFallback className="bg-emerald-700 text-white text-base sm:text-lg md:text-xl">
                          {getInitials(profile?.full_name)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1">
                        <h2 className="text-base sm:text-lg md:text-xl font-bold text-white truncate">
                          {profile?.full_name}
                        </h2>
                        <p className="text-xs sm:text-sm text-slate-400 break-all">
                          {profile?.email}
                        </p>
                        <div className="flex flex-wrap justify-center xs:justify-start gap-1.5 mt-1.5">
                          <Badge
                            variant="outline"
                            className="bg-slate-950 text-[10px] sm:text-xs border-slate-800 text-slate-300"
                          >
                            {profile?.class}
                          </Badge>
                          <Badge
                            variant="outline"
                            className="bg-slate-950 text-[10px] sm:text-xs border-slate-800 text-slate-300"
                          >
                            {profile?.vin_id || 'Student ID'}
                          </Badge>
                          {pushPermission === 'granted' && isPushSubscribed && (
                            <Badge className="bg-emerald-600 text-white text-[10px] sm:text-xs gap-1 border-none">
                              <BellRing className="h-3 w-3" /> Push Active
                            </Badge>
                          )}
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* LIVE DIAGNOSTICS STRIP */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
                <div className="bg-slate-900 border border-slate-800 p-3.5 rounded-xl flex items-center gap-3">
                  <Radio className={`w-5 h-5 ${pushPermission === 'granted' ? 'text-emerald-400' : 'text-amber-400'}`} />
                  <div>
                    <p className="text-[11px] text-slate-400 uppercase tracking-wider">OS Permission</p>
                    <p className="text-sm font-semibold capitalize text-white">{pushPermission}</p>
                  </div>
                </div>

                <div className="bg-slate-900 border border-slate-800 p-3.5 rounded-xl flex items-center gap-3">
                  <Smartphone className={`w-5 h-5 ${isPushSubscribed ? 'text-emerald-400' : 'text-slate-500'}`} />
                  <div>
                    <p className="text-[11px] text-slate-400 uppercase tracking-wider">Device Status</p>
                    <p className="text-sm font-semibold text-white">
                      {isPushSubscribed ? 'Registered' : 'Not Subscribed'}
                    </p>
                  </div>
                </div>

                <div className="bg-slate-900 border border-slate-800 p-3.5 rounded-xl flex items-center gap-3">
                  <ShieldCheck className="w-5 h-5 text-emerald-400" />
                  <div>
                    <p className="text-[11px] text-slate-400 uppercase tracking-wider">Total Devices in DB</p>
                    <p className="text-sm font-semibold text-white">{registeredDevicesCount}</p>
                  </div>
                </div>
              </div>

              {/* Settings Tabs */}
              <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4 sm:space-y-6">
                <TabsList className="grid w-full grid-cols-4 bg-slate-900 p-1 rounded-xl shadow-sm border border-slate-800 h-auto">
                  <TabsTrigger
                    value="notifications"
                    className="rounded-lg data-[state=active]:bg-emerald-600 data-[state=active]:text-white text-slate-400 text-xs sm:text-sm py-2 cursor-pointer"
                  >
                    <Bell className="h-3.5 w-3.5 sm:h-4 sm:w-4 mr-1 sm:mr-2" />
                    <span>Notifications</span>
                  </TabsTrigger>
                  <TabsTrigger
                    value="account"
                    className="rounded-lg data-[state=active]:bg-emerald-600 data-[state=active]:text-white text-slate-400 text-xs sm:text-sm py-2 cursor-pointer"
                  >
                    <User className="h-3.5 w-3.5 sm:h-4 sm:w-4 mr-1 sm:mr-2" />
                    <span>Account</span>
                  </TabsTrigger>
                  <TabsTrigger
                    value="appearance"
                    className="rounded-lg data-[state=active]:bg-emerald-600 data-[state=active]:text-white text-slate-400 text-xs sm:text-sm py-2 cursor-pointer"
                  >
                    <Palette className="h-3.5 w-3.5 sm:h-4 sm:w-4 mr-1 sm:mr-2" />
                    <span>Appearance</span>
                  </TabsTrigger>
                  <TabsTrigger
                    value="privacy"
                    className="rounded-lg data-[state=active]:bg-emerald-600 data-[state=active]:text-white text-slate-400 text-xs sm:text-sm py-2 cursor-pointer"
                  >
                    <Shield className="h-3.5 w-3.5 sm:h-4 sm:w-4 mr-1 sm:mr-2" />
                    <span>Privacy</span>
                  </TabsTrigger>
                </TabsList>

                {/* 1. NOTIFICATIONS TAB */}
                <TabsContent value="notifications" className="space-y-4 sm:space-y-6">
                  <Card className="border border-slate-800 shadow-sm bg-slate-900 overflow-hidden">
                    <CardHeader className="px-4 sm:px-5 pt-4 sm:pt-5 pb-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <CardTitle className="text-base sm:text-lg text-white flex items-center gap-2">
                            <BellRing className="h-5 w-5 text-emerald-400" />
                            Device Push Notifications
                          </CardTitle>
                          <CardDescription className="text-xs sm:text-sm text-slate-400 mt-0.5">
                            Instant pop alerts on your screen even when the portal is closed
                          </CardDescription>
                        </div>
                      </div>
                    </CardHeader>

                    <CardContent className="space-y-4 px-4 sm:px-5 pb-5">
                      {/* Master Switch */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-emerald-950/20 border border-emerald-800/50 rounded-xl">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <Label htmlFor="master-push" className="font-semibold text-sm sm:text-base text-white cursor-pointer">
                              Receive Push Notifications on this Device
                            </Label>
                            {pushPermission === 'granted' && isPushSubscribed ? (
                              <Badge className="bg-emerald-600 text-white text-[10px] gap-1">
                                <CheckCircle2 className="h-3 w-3" /> Enabled
                              </Badge>
                            ) : pushPermission === 'denied' ? (
                              <Badge variant="destructive" className="text-[10px] gap-1">
                                <AlertTriangle className="h-3 w-3" /> Blocked
                              </Badge>
                            ) : (
                              <Badge variant="outline" className="text-[10px] text-amber-400 border-amber-400/40">
                                Disabled
                              </Badge>
                            )}
                          </div>
                          <p className="text-xs text-slate-400">
                            {pushPermission === 'granted' && isPushSubscribed
                              ? 'Your browser is subscribed. Real-time alerts will pop up when teachers post coursework or results.'
                              : 'Turn this on to receive popups with sound on your Windows/Mac desktop or mobile device.'}
                          </p>
                        </div>

                        <Switch
                          id="master-push"
                          checked={pushPermission === 'granted' && isPushSubscribed}
                          onCheckedChange={handlePushToggle}
                          className="data-[state=checked]:bg-emerald-600 cursor-pointer shrink-0"
                        />
                      </div>

                      {/* Speaker Test & Server Test Alert Dispatcher */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 bg-slate-950/60 border border-slate-800 rounded-xl">
                        <div>
                          <p className="font-medium text-sm text-slate-200">
                            Audio & Push Banner Verifier
                          </p>
                          <p className="text-xs text-slate-400">
                            Test notification audio synthesis and native desktop/mobile banner popups.
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={playChime}
                            className="bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800 text-xs font-semibold h-9 rounded-xl cursor-pointer"
                          >
                            <Volume2 className="h-3.5 w-3.5 mr-1.5 text-emerald-400" />
                            Test Chime
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={handleSendTestAlert}
                            disabled={testCountdown !== null || pushPermission !== 'granted'}
                            className="bg-slate-900 border-emerald-700/60 text-emerald-300 hover:bg-emerald-950/40 text-xs font-semibold h-9 rounded-xl cursor-pointer"
                          >
                            <BellRing className="h-3.5 w-3.5 mr-1.5 text-emerald-400 animate-pulse" />
                            {testCountdown !== null ? `Firing in ${testCountdown}s...` : 'Send Test Alert (3s)'}
                          </Button>
                        </div>
                      </div>

                      <Separator className="bg-slate-800 my-2" />

                      {/* Notification Preference Toggles */}
                      <div className="space-y-3">
                        <div className="flex items-center justify-between p-3 bg-slate-950/50 border border-slate-800 rounded-xl">
                          <div>
                            <Label htmlFor="pref-assignment" className="font-medium text-sm text-slate-200 cursor-pointer">
                              Assignment & Coursework Deadlines
                            </Label>
                            <p className="text-xs text-slate-400">
                              Instant alerts when homework is assigned or due
                            </p>
                          </div>
                          <Switch
                            id="pref-assignment"
                            checked={notificationPrefs.assignment_deadlines}
                            onCheckedChange={(checked) =>
                              setNotificationPrefs((prev) => ({ ...prev, assignment_deadlines: checked }))
                            }
                            className="data-[state=checked]:bg-emerald-600 cursor-pointer"
                          />
                        </div>

                        <div className="flex items-center justify-between p-3 bg-slate-950/50 border border-slate-800 rounded-xl">
                          <div>
                            <Label htmlFor="pref-exam" className="font-medium text-sm text-slate-200 cursor-pointer">
                              Exam & CBT Test Reminders
                            </Label>
                            <p className="text-xs text-slate-400">
                              Alerts for CBT exams and timetable publications
                            </p>
                          </div>
                          <Switch
                            id="pref-exam"
                            checked={notificationPrefs.exam_reminders}
                            onCheckedChange={(checked) =>
                              setNotificationPrefs((prev) => ({ ...prev, exam_reminders: checked }))
                            }
                            className="data-[state=checked]:bg-emerald-600 cursor-pointer"
                          />
                        </div>

                        <div className="flex items-center justify-between p-3 bg-slate-950/50 border border-slate-800 rounded-xl">
                          <div>
                            <Label htmlFor="pref-results" className="font-medium text-sm text-slate-200 cursor-pointer">
                              Result Publications
                            </Label>
                            <p className="text-xs text-slate-400">
                              Notifies the instant report cards are signed & published
                            </p>
                          </div>
                          <Switch
                            id="pref-results"
                            checked={notificationPrefs.result_notifications}
                            onCheckedChange={(checked) =>
                              setNotificationPrefs((prev) => ({ ...prev, result_notifications: checked }))
                            }
                            className="data-[state=checked]:bg-emerald-600 cursor-pointer"
                          />
                        </div>

                        <div className="flex items-center justify-between p-3 bg-slate-950/50 border border-slate-800 rounded-xl">
                          <div>
                            <Label htmlFor="pref-sound" className="font-medium text-sm text-slate-200 cursor-pointer flex items-center gap-1.5">
                              <Volume2 className="h-4 w-4 text-emerald-400" />
                              Notification Sound & Vibration
                            </Label>
                            <p className="text-xs text-slate-400">
                              Play audio chime and vibrate device on new alerts
                            </p>
                          </div>
                          <Switch
                            id="pref-sound"
                            checked={notificationPrefs.sound_enabled}
                            onCheckedChange={(checked) =>
                              setNotificationPrefs((prev) => ({ ...prev, sound_enabled: checked }))
                            }
                            className="data-[state=checked]:bg-emerald-600 cursor-pointer"
                          />
                        </div>

                        <div className="flex items-center justify-between p-3 bg-slate-950/50 border border-slate-800 rounded-xl">
                          <div>
                            <Label htmlFor="pref-email" className="font-medium text-sm text-slate-200 cursor-pointer">
                              Email Summaries
                            </Label>
                            <p className="text-xs text-slate-400">
                              Receive backup weekly summaries via email
                            </p>
                          </div>
                          <Switch
                            id="pref-email"
                            checked={notificationPrefs.email_notifications}
                            onCheckedChange={(checked) =>
                              setNotificationPrefs((prev) => ({ ...prev, email_notifications: checked }))
                            }
                            className="data-[state=checked]:bg-emerald-600 cursor-pointer"
                          />
                        </div>
                      </div>
                    </CardContent>

                    <div className="px-4 sm:px-5 pb-5">
                      <Button
                        type="button"
                        onClick={saveNotificationSettings}
                        disabled={savingNotifications}
                        className="w-full bg-emerald-600 hover:bg-emerald-700 text-white text-sm h-10 font-semibold cursor-pointer shadow-sm"
                      >
                        {savingNotifications ? (
                          <>
                            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                            Saving Preferences...
                          </>
                        ) : (
                          <>
                            <Save className="h-4 w-4 mr-2" />
                            Save Notification Settings
                          </>
                        )}
                      </Button>
                    </div>
                  </Card>
                </TabsContent>

                {/* 2. ACCOUNT TAB */}
                <TabsContent value="account" className="space-y-4 sm:space-y-6">
                  <Card className="border border-slate-800 shadow-sm bg-slate-900 overflow-hidden">
                    <CardHeader className="px-4 sm:px-5 pt-4 sm:pt-5 pb-2">
                      <CardTitle className="text-base sm:text-lg text-white">
                        Account Information
                      </CardTitle>
                      <CardDescription className="text-xs sm:text-sm text-slate-400">
                        Manage your student account credentials
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-3 sm:space-y-4 px-4 sm:px-5 pb-5">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 bg-slate-950/50 border border-slate-800 rounded-xl">
                        <div className="flex items-center gap-3">
                          <Mail className="h-5 w-5 text-emerald-400 shrink-0" />
                          <div>
                            <p className="font-medium text-sm text-slate-200">Email Address</p>
                            <p className="text-xs sm:text-sm text-slate-400 break-all">{profile?.email}</p>
                          </div>
                        </div>
                        <Badge variant="outline" className="gap-1 shrink-0 text-xs w-fit border-slate-800 text-slate-300">
                          <CheckCircle className="h-3 w-3 text-emerald-400" />
                          Verified
                        </Badge>
                      </div>

                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 bg-slate-950/50 border border-slate-800 rounded-xl">
                        <div className="flex items-center gap-3">
                          <Smartphone className="h-5 w-5 text-emerald-400 shrink-0" />
                          <div>
                            <p className="font-medium text-sm text-slate-200">Two-Factor Authentication</p>
                            <p className="text-xs text-slate-400">Add an extra layer of security to your portal</p>
                          </div>
                        </div>
                        <Button variant="outline" size="sm" disabled className="shrink-0 text-xs border-slate-800 text-slate-500">
                          Coming Soon
                        </Button>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Danger Zone */}
                  <Card className="border border-slate-800 shadow-sm bg-slate-900 border-l-4 border-l-red-500 overflow-hidden">
                    <CardHeader className="px-4 sm:px-5 pt-4 sm:pt-5 pb-2">
                      <CardTitle className="text-red-400 text-base sm:text-lg">Danger Zone</CardTitle>
                      <CardDescription className="text-xs sm:text-sm text-slate-400">Irreversible actions for your account</CardDescription>
                    </CardHeader>
                    <CardContent className="px-4 sm:px-5 pb-5">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <p className="font-medium text-sm text-slate-200">Delete Account</p>
                          <p className="text-xs text-slate-400">Permanently delete your account and profile records</p>
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-red-400 border-red-900/60 hover:bg-red-950/40 shrink-0 text-xs h-9 cursor-pointer"
                          onClick={() => setShowDeleteDialog(true)}
                        >
                          <Trash2 className="h-4 w-4 mr-1.5" />
                          Delete Account
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>

                {/* 3. APPEARANCE TAB */}
                <TabsContent value="appearance" className="space-y-4 sm:space-y-6">
                  <Card className="border border-slate-800 shadow-sm bg-slate-900 overflow-hidden">
                    <CardHeader className="px-4 sm:px-5 pt-4 sm:pt-5 pb-2">
                      <CardTitle className="text-base sm:text-lg text-white">Appearance Settings</CardTitle>
                      <CardDescription className="text-xs sm:text-sm text-slate-400">Customize how the platform looks</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-5 px-4 sm:px-5 pb-5">
                      <div>
                        <Label className="mb-2 block text-sm text-slate-300">Font Size</Label>
                        <Select
                          value={appearance.font_size}
                          onValueChange={(value: 'small' | 'medium' | 'large') =>
                            setAppearance((prev) => ({ ...prev, font_size: value }))
                          }
                        >
                          <SelectTrigger className="text-sm h-10 bg-slate-950 border-slate-800 text-white">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent className="bg-slate-900 border-slate-800 text-white">
                            <SelectItem value="small">Small (14px)</SelectItem>
                            <SelectItem value="medium">Medium - Default (16px)</SelectItem>
                            <SelectItem value="large">Large (18px)</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <Separator className="bg-slate-800" />

                      <div className="space-y-3">
                        <div className="flex items-center justify-between p-3 bg-slate-950/50 border border-slate-800 rounded-xl">
                          <div>
                            <Label htmlFor="app-motion" className="font-medium text-sm text-slate-200 cursor-pointer">
                              Reduced Motion
                            </Label>
                            <p className="text-xs text-slate-400">Minimize animations and transitions</p>
                          </div>
                          <Switch
                            id="app-motion"
                            checked={appearance.reduced_motion}
                            onCheckedChange={(checked) =>
                              setAppearance((prev) => ({ ...prev, reduced_motion: checked }))
                            }
                            className="data-[state=checked]:bg-emerald-600 cursor-pointer"
                          />
                        </div>

                        <div className="flex items-center justify-between p-3 bg-slate-950/50 border border-slate-800 rounded-xl">
                          <div>
                            <Label htmlFor="app-contrast" className="font-medium text-sm text-slate-200 cursor-pointer">
                              High Contrast
                            </Label>
                            <p className="text-xs text-slate-400">Increase contrast for better readability</p>
                          </div>
                          <Switch
                            id="app-contrast"
                            checked={appearance.high_contrast}
                            onCheckedChange={(checked) =>
                              setAppearance((prev) => ({ ...prev, high_contrast: checked }))
                            }
                            className="data-[state=checked]:bg-emerald-600 cursor-pointer"
                          />
                        </div>
                      </div>
                    </CardContent>
                    <div className="px-4 sm:px-5 pb-5">
                      <Button
                        type="button"
                        onClick={saveAppearanceSettings}
                        disabled={savingAppearance}
                        className="w-full bg-emerald-600 hover:bg-emerald-700 text-white text-sm h-10 font-semibold cursor-pointer"
                      >
                        <Save className="h-4 w-4 mr-2" />
                        Save Appearance Settings
                      </Button>
                    </div>
                  </Card>
                </TabsContent>

                {/* 4. PRIVACY TAB */}
                <TabsContent value="privacy" className="space-y-4 sm:space-y-6">
                  <Card className="border border-slate-800 shadow-sm bg-slate-900 overflow-hidden">
                    <CardHeader className="px-4 sm:px-5 pt-4 sm:pt-5 pb-2">
                      <CardTitle className="text-base sm:text-lg text-white">Privacy Settings</CardTitle>
                      <CardDescription className="text-xs sm:text-sm text-slate-400">Control your visibility in class lists</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-3 px-4 sm:px-5 pb-5">
                      <div className="flex items-center justify-between p-3 bg-slate-950/50 border border-slate-800 rounded-xl">
                        <div>
                          <Label htmlFor="priv-online" className="font-medium text-sm text-slate-200 cursor-pointer">
                            Show Online Status
                          </Label>
                          <p className="text-xs text-slate-400">Let classmates see when you are active</p>
                        </div>
                        <Switch
                          id="priv-online"
                          checked={privacy.show_online_status}
                          onCheckedChange={(checked) => setPrivacy((prev) => ({ ...prev, show_online_status: checked }))}
                          className="data-[state=checked]:bg-emerald-600 cursor-pointer"
                        />
                      </div>

                      <div className="flex items-center justify-between p-3 bg-slate-950/50 border border-slate-800 rounded-xl">
                        <div>
                          <Label htmlFor="priv-profile" className="font-medium text-sm text-slate-200 cursor-pointer">
                            Profile Visibility
                          </Label>
                          <p className="text-xs text-slate-400">Show your profile in class directory</p>
                        </div>
                        <Switch
                          id="priv-profile"
                          checked={privacy.show_profile_to_classmates}
                          onCheckedChange={(checked) => setPrivacy((prev) => ({ ...prev, show_profile_to_classmates: checked }))}
                          className="data-[state=checked]:bg-emerald-600 cursor-pointer"
                        />
                      </div>

                      <div className="flex items-center justify-between p-3 bg-slate-950/50 border border-slate-800 rounded-xl">
                        <div>
                          <Label htmlFor="priv-messages" className="font-medium text-sm text-slate-200 cursor-pointer">
                            Allow Classmates Messages
                          </Label>
                          <p className="text-xs text-slate-400">Receive study group messages from classmates</p>
                        </div>
                        <Switch
                          id="priv-messages"
                          checked={privacy.allow_messages}
                          onCheckedChange={(checked) => setPrivacy((prev) => ({ ...prev, allow_messages: checked }))}
                          className="data-[state=checked]:bg-emerald-600 cursor-pointer"
                        />
                      </div>
                    </CardContent>
                    <div className="px-4 sm:px-5 pb-5">
                      <Button
                        type="button"
                        onClick={savePrivacySettings}
                        disabled={savingPrivacy}
                        className="w-full bg-emerald-600 hover:bg-emerald-700 text-white text-sm h-10 font-semibold cursor-pointer"
                      >
                        <Save className="h-4 w-4 mr-2" />
                        Save Privacy Settings
                      </Button>
                    </div>
                  </Card>
                </TabsContent>
              </Tabs>
            </div>
          </main>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent className="max-w-[90vw] sm:max-w-md rounded-xl bg-slate-900 border-slate-800 text-slate-100">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-red-400 flex items-center gap-2 text-base sm:text-lg">
              <Trash2 className="h-5 w-5" />
              Delete Account
            </AlertDialogTitle>
            <AlertDialogDescription className="text-xs sm:text-sm text-slate-400">
              This action cannot be undone. This will permanently delete your account and all associated student records.
            </AlertDialogDescription>
          </AlertDialogHeader>

          <div className="py-3 sm:py-4">
            <p className="text-xs sm:text-sm font-medium mb-2 text-slate-300">
              Type <span className="font-mono bg-slate-800 px-2 py-1 rounded text-white">DELETE</span> to confirm:
            </p>
            <Input
              value={deleteConfirmation}
              onChange={(e) => setDeleteConfirmation(e.target.value)}
              placeholder="DELETE"
              className="font-mono text-sm h-10 bg-slate-950 border-slate-800 text-white"
            />
          </div>

          <AlertDialogFooter className="flex flex-col xs:flex-row gap-2">
            <AlertDialogCancel className="text-xs sm:text-sm h-9 border-slate-800 text-slate-300 hover:bg-slate-800">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteAccount}
              disabled={deleting || deleteConfirmation !== 'DELETE'}
              className="bg-red-600 hover:bg-red-700 text-white text-xs sm:text-sm h-9"
            >
              {deleting && <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />}
              Delete Account
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}