'use client'

import { useState, useEffect, useCallback, useMemo } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { MobileBottomNav } from '@/components/layout/MobileBottomNav'
import { StudentPresence } from '@/components/student/StudentPresence'
import StudentLoading from '@/components/student/StudentLoading'
import { ErrorBoundary } from '@/components/error-boundary'
import { toast } from 'sonner'

interface StudentProfile {
  id: string
  full_name?: string
  display_name?: string
  first_name?: string
  email?: string
  photo_url?: string
  class?: string
  department?: string
  vin_id?: string
  is_active?: boolean
}

const PATH_TO_TAB: Record<string, string> = {
  '/student': 'overview',
  '/student/announcements': 'announcements',
  '/student/exams': 'exams',
  '/student/results': 'results',
  '/student/past-questions': 'past-questions',
  '/student/profile': 'profile',
  '/student/assignments': 'assignments',
  '/student/attendance': 'attendance',
  '/student/courses': 'courses',
  '/student/performance': 'performance',
  '/student/notifications': 'notifications',
  '/student/settings': 'settings',
  '/student/report-card': 'report-card',
}

// Archived students can only view records and profile
const INACTIVE_ALLOWED_TABS = [
  'overview',
  'results',
  'profile',
  'report-card',
] as const

function getTabFromPath(pathname: string): string {
  if (PATH_TO_TAB[pathname]) return PATH_TO_TAB[pathname]
  for (const [path, tab] of Object.entries(PATH_TO_TAB)) {
    if (path !== '/student' && pathname.startsWith(path)) return tab
  }
  return 'overview'
}

const TAB_TO_PATH: Record<string, string> = {
  overview: '/student',
  announcements: '/student/announcements',
  exams: '/student/exams',
  results: '/student/results',
  'past-questions': '/student/past-questions',
  profile: '/student/profile',
  assignments: '/student/assignments',
  attendance: '/student/attendance',
  courses: '/student/courses',
  performance: '/student/performance',
  notifications: '/student/notifications',
  settings: '/student/settings',
  'report-card': '/student/report-card',
}

export default function StudentLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()

  const [profile, setProfile] = useState<StudentProfile | null>(null)
  const [userId, setUserId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [notificationCount, setNotificationCount] = useState(0)
  const [announcementCount, setAnnouncementCount] = useState(0)

  const isExamPage = pathname?.startsWith('/student/exam/')
  const activeTab = useMemo(
    () => getTabFromPath(pathname || '/student'),
    [pathname]
  )

  const loadProfile = useCallback(async () => {
    setLoading(true)
    try {
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession()

      if (sessionError || !session?.user) {
        console.error('[StudentLayout] Session error:', sessionError)
        router.replace('/portal')
        return
      }

      setUserId(session.user.id)

      const { data, error: profileError } = await supabase
        .from('profiles')
        .select(
          'id, full_name, display_name, first_name, email, photo_url, class, department, vin_id, is_active'
        )
        .eq('id', session.user.id)
        .single()

      if (profileError) {
        console.error('[StudentLayout] Profile error:', profileError)
        toast.error('Failed to load profile. Please try again.')
        return
      }

      const { data: roleData } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', session.user.id)
        .single()

      if (roleData?.role && !['student'].includes(roleData.role.toLowerCase())) {
        toast.error('Access denied. This portal is for students only.')
        await supabase.auth.signOut()
        router.replace('/portal')
        return
      }

      setProfile(data)

      // Fetch badge counts safely (preventing 400 bad request error)
      try {
        const notifRes = await supabase
          .from('notifications')
          .select('id', { count: 'exact', head: true })
          .eq('user_id', session.user.id)
          .eq('read', false)

        if (typeof notifRes.count === 'number') {
          setNotificationCount(notifRes.count)
        }

        const announceRes = await supabase
          .from('announcements')
          .select('id', { count: 'exact', head: true })
          .limit(10)

        if (typeof announceRes.count === 'number') {
          setAnnouncementCount(announceRes.count)
        }
      } catch {
        // Non-fatal
      }
    } catch (error) {
      console.error('[StudentLayout] Unexpected error:', error)
      toast.error('Something went wrong. Please refresh.')
    } finally {
      setLoading(false)
    }
  }, [router])

  useEffect(() => {
    loadProfile()
  }, [loadProfile])

  // Guard against archived/inactive students accessing restricted routes
  useEffect(() => {
    if (!profile) return
    if (profile.is_active === false) {
      const currentTab = getTabFromPath(pathname || '/student')
      if (!INACTIVE_ALLOWED_TABS.includes(currentTab as typeof INACTIVE_ALLOWED_TABS[number])) {
        toast.error('Past Questions and active academic services are disabled for archived student accounts.')
        router.replace('/student')
      }
    }
  }, [pathname, profile, router])

  // Exam pages are strictly blocked for archived accounts
  useEffect(() => {
    if (isExamPage && profile?.is_active === false) {
      router.replace('/student')
    }
  }, [isExamPage, profile, router])

  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT' || !session) {
        localStorage.removeItem('auth_user')
        localStorage.removeItem('auth_role')
        localStorage.removeItem('user_profile')
        router.replace('/portal')
      }
    })

    return () => subscription.unsubscribe()
  }, [router])

  const handleLogout = useCallback(async () => {
    try {
      if (userId) {
        try {
          const channel = supabase.channel('online-students')
          await channel.subscribe()
          await channel.track({
            user_id: userId,
            status: 'offline',
            last_seen: new Date().toISOString(),
          })
          await channel.unsubscribe()
        } catch {
          // Non-fatal
        }
      }

      localStorage.removeItem('auth_user')
      localStorage.removeItem('auth_role')
      localStorage.removeItem('user_profile')
      sessionStorage.removeItem('login_attempts')

      await supabase.auth.signOut({ scope: 'local' })
      toast.success('Logged out successfully')
      router.replace('/portal')
    } catch (err) {
      console.error('[StudentLayout] Logout error:', err)
      router.replace('/portal')
    }
  }, [userId, router])

  const handleTabChange = useCallback(
    (tab: string) => {
      if (profile && profile.is_active === false) {
        if (!INACTIVE_ALLOWED_TABS.includes(tab as typeof INACTIVE_ALLOWED_TABS[number])) {
          toast.error('This action is disabled for archived accounts.')
          return
        }
      }

      const path = TAB_TO_PATH[tab]
      if (path) router.push(path)
    },
    [router, profile]
  )

  if (loading) {
    return <StudentLoading profile={profile} onLogout={handleLogout} />
  }

  if (isExamPage) {
    if (profile?.is_active === false) return null

    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 transition-colors duration-300">
        <ErrorBoundary variant="student">{children}</ErrorBoundary>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors duration-300">
      <ErrorBoundary variant="student">
        {userId && profile?.is_active !== false && <StudentPresence userId={userId} />}
        {children}
        <MobileBottomNav
          role="student"
          activeTab={activeTab}
          onTabChange={handleTabChange}
          notificationCount={notificationCount}
          announcementCount={announcementCount}
          profile={
            profile
              ? {
                  full_name: profile.full_name,
                  email: profile.email,
                  photo_url: profile.photo_url,
                }
              : null
          }
          onLogout={handleLogout}
        />
      </ErrorBoundary>
    </div>
  )
}