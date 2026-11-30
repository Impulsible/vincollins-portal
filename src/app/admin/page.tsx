// app/admin/page.tsx - OPTIMIZED: Payload reduction & cached settings
'use client'

import React, { Suspense, useState, useEffect, useCallback, useRef, useMemo } from 'react'
import dynamic from 'next/dynamic'
import { useRouter, usePathname } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { useUser } from '@/contexts/UserContext'
import { AuthGuard } from '@/components/AuthGuard'
import { WelcomeBanner } from '@/components/admin/dashboard/WelcomeBanner'
import { StatsCards } from '@/components/admin/dashboard/StatsCards'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { toast } from 'sonner'
import { motion, AnimatePresence } from 'framer-motion'
import { cn } from '@/lib/utils'
import {
  Loader2, ArrowRight, MonitorPlay, School, MessageSquare,
  CheckCircle2, XCircle, Clock, Bell, BookOpen,
  RefreshCw, AlertTriangle, X, Megaphone,
  ChevronRight, GraduationCap
} from 'lucide-react'
import AdminLoading from '@/components/admin/AdminLoading'
import type { Student } from '@/components/admin/students/types'

// Lazy-loaded heavy components
const StudentManagement = dynamic(
  () => import('@/components/admin/students/StudentManagement').then(m => ({ default: m.StudentManagement })),
  { ssr: false }
)
const StaffManagement = dynamic(
  () => import('@/components/admin/staff/StaffManagement').then(m => ({ default: m.StaffManagement })),
  { ssr: false }
)
const ReportCardApproval = dynamic(
  () => import('@/components/admin/report-cards/ReportCardApproval').then(m => ({ default: m.ReportCardApproval })),
  { ssr: false }
)
const BroadSheetPage = dynamic(() => import('@/app/admin/broad-sheet/page'), { ssr: false })
const AdminInquiriesTab = dynamic(
  () => import('@/components/admin/inquiries/AdminInquiriesTab').then(m => ({ default: m.AdminInquiriesTab })),
  { ssr: false }
)
const AnnouncementsManager = dynamic(
  () => import('@/components/admin/announcements/AnnouncementsManager').then(m => ({ default: m.AnnouncementsManager })),
  { ssr: false }
)
const AdminPromotionsPage = dynamic(
  () => import('@/app/admin/promotions/page').then(m => ({ default: m.default })),
  { ssr: false }
)

interface PendingExam {
  id: string; title: string; subject: string; class: string
  duration: number; total_questions: number; total_marks: number
  has_theory: boolean; instructions: string; passing_percentage: number
  teacher_name: string; department: string; created_at: string; created_by: string
}

interface Staff {
  id: string; role: string; full_name: string; email: string
  photo_url?: string; vin_id: string; department: string
  phone: string; address: string; is_active: boolean
  password_changed: boolean; created_at: string; title?: string; date_joined?: string
}

interface Inquiry { id: string; status: string; [key: string]: unknown }

interface Exam {
  id: string; title: string; subject: string; class: string
  teacher_name: string; status: string; duration?: number
  total_questions?: number; total_marks?: number; has_theory?: boolean
  instructions?: string; passing_percentage?: number; pass_mark?: number
  department?: string; created_at: string; created_by: string
}

const CACHE_DURATION = 120000 // Cache for 2 minutes

const cardIsolationStyle = {
  WebkitTransform: 'translateZ(0)' as const,
  transform: 'translateZ(0)' as const,
  contain: 'paint' as const,
}

const routeToTabMap: Record<string, string> = {
  '/admin': 'overview',
  '/admin/broad-sheet': 'broad-sheet',
  '/admin/students': 'students',
  '/admin/staff': 'staff',
  '/admin/exams': 'exams',
  '/admin/report-cards': 'report-cards',
  '/admin/inquiries': 'inquiries',
  '/admin/monitor': 'cbt-monitor',
  '/admin/announcements': 'announcements',
  '/admin/promotions': 'promotions',
}

const tabToRouteMap: Record<string, string> = {
  'overview': '/admin',
  'broad-sheet': '/admin/broad-sheet',
  'students': '/admin/students',
  'staff': '/admin/staff',
  'exams': '/admin/exams',
  'report-cards': '/admin/report-cards',
  'inquiries': '/admin/inquiries',
  'cbt-monitor': '/admin/monitor',
  'announcements': '/admin/announcements',
  'promotions': '/admin/promotions',
}

const getTabFromPathname = (pathname: string | null): string => {
  if (!pathname) return 'overview'
  if (routeToTabMap[pathname]) return routeToTabMap[pathname]
  for (const [route, tab] of Object.entries(routeToTabMap)) {
    if (pathname.startsWith(route + '/')) return tab
  }
  return 'overview'
}

function mapToStudent(p: Record<string, unknown>): Student {
  return {
    id: p.id as string, role: p.role as string, full_name: p.full_name as string,
    email: p.email as string, photo_url: p.photo_url as string | undefined,
    vin_id: (p.vin_id as string) || '', class: (p.class as string) || '',
    department: (p.department as string) || '', is_active: (p.is_active as boolean) ?? true,
    phone: (p.phone as string) || '', address: (p.address as string) || '',
    password_changed: (p.password_changed as boolean) ?? false,
    created_at: (p.created_at as string) || new Date().toISOString(),
  } as Student
}

function mapToStaff(p: Record<string, unknown>): Staff {
  return {
    id: p.id as string, role: p.role as string, full_name: p.full_name as string,
    email: p.email as string, photo_url: p.photo_url as string | undefined,
    vin_id: (p.vin_id as string) || '', department: (p.department as string) || '',
    phone: (p.phone as string) || '', address: (p.address as string) || '',
    is_active: (p.is_active as boolean) ?? true,
    password_changed: (p.password_changed as boolean) ?? false,
    created_at: (p.created_at as string) || new Date().toISOString(),
  }
}

const TabFallback = () => (
  <div className="flex flex-col items-center justify-center py-20 gap-3">
    <div className="w-10 h-10 rounded-2xl bg-white dark:bg-slate-900 shadow-md flex items-center justify-center">
      <Loader2 className="h-5 w-5 animate-spin text-violet-600 dark:text-violet-400" />
    </div>
    <p className="text-sm text-slate-400 dark:text-slate-500 font-medium">Loading…</p>
  </div>
)

interface QuickActionCardProps {
  icon: React.ElementType
  label: string
  desc: string
  onClick: () => void
  alert?: boolean
  color?: string
}

const quickActionColors: Record<string, { bg: string; icon: string; ring: string }> = {
  violet: { bg: 'bg-violet-50 dark:bg-violet-950/30', icon: 'text-violet-600 dark:text-violet-400', ring: 'hover:ring-violet-200 dark:hover:ring-violet-800' },
  emerald: { bg: 'bg-emerald-50 dark:bg-emerald-950/30', icon: 'text-emerald-600 dark:text-emerald-400', ring: 'hover:ring-emerald-200 dark:hover:ring-emerald-800' },
  blue: { bg: 'bg-blue-50 dark:bg-blue-950/30', icon: 'text-blue-600 dark:text-blue-400', ring: 'hover:ring-blue-200 dark:hover:ring-blue-800' },
  amber: { bg: 'bg-amber-50 dark:bg-amber-950/30', icon: 'text-amber-600 dark:text-amber-400', ring: 'hover:ring-amber-200 dark:hover:ring-amber-800' },
  rose: { bg: 'bg-rose-50 dark:bg-rose-950/30', icon: 'text-rose-600 dark:text-rose-400', ring: 'hover:ring-rose-200 dark:hover:ring-rose-800' },
  purple: { bg: 'bg-purple-50 dark:bg-purple-950/30', icon: 'text-purple-600 dark:text-purple-400', ring: 'hover:ring-purple-200 dark:hover:ring-purple-800' },
}

function QuickActionCard({ icon: Icon, label, desc, onClick, alert, color = 'violet' }: QuickActionCardProps) {
  const colors = quickActionColors[color] || quickActionColors.violet
  return (
    <button
      onClick={onClick}
      style={cardIsolationStyle}
      className={cn(
        'group relative w-full text-left p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900',
        'hover:border-slate-300 dark:hover:border-slate-700 hover:shadow-md transition-all duration-200',
        'focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500',
        'ring-2 ring-transparent',
        colors.ring,
        alert && 'border-amber-200 dark:border-amber-900/50 bg-amber-50/30 dark:bg-amber-950/20'
      )}
      aria-label={`${label}: ${desc}`}
    >
      <div className="flex items-center gap-3">
        <div className={cn(
          'h-10 w-10 rounded-xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-110',
          alert ? 'bg-amber-100 dark:bg-amber-950/50' : colors.bg
        )}>
          <Icon className={cn('h-5 w-5', alert ? 'text-amber-600 dark:text-amber-400' : colors.icon)} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-slate-800 dark:text-white truncate">{label}</p>
          <p className="text-xs text-slate-400 dark:text-slate-500 truncate mt-0.5">{desc}</p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {alert && (
            <span className="h-2 w-2 rounded-full bg-amber-500 animate-pulse" aria-label="Alert" />
          )}
          <ChevronRight className="h-3.5 w-3.5 text-slate-300 dark:text-slate-600 group-hover:text-slate-500 dark:group-hover:text-slate-400 group-hover:translate-x-0.5 transition-all" />
        </div>
      </div>
    </button>
  )
}

function PendingExamCard({
  exam, onApprove, onReject, approving,
}: {
  exam: PendingExam
  onApprove: (e: PendingExam) => void
  onReject: (e: PendingExam) => void
  approving: boolean
}) {
  return (
    <div
      style={cardIsolationStyle}
      className="group rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 hover:shadow-md transition-all duration-200"
    >
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <h3 className="font-bold text-sm sm:text-base text-slate-800 dark:text-white break-words min-w-0 flex-1">{exam.title}</h3>
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-900/50 whitespace-nowrap">
                <Clock className="h-3 w-3" /> Pending
              </span>
              {exam.has_theory && (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-violet-50 dark:bg-violet-950/50 text-violet-700 dark:text-violet-400 border border-violet-200 dark:border-violet-900/50 whitespace-nowrap">
                  Theory
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 sm:gap-3 text-xs mb-3">
            {[
              { label: 'Subject', value: exam.subject },
              { label: 'Class', value: exam.class },
              { label: 'Teacher', value: exam.teacher_name },
            ].map(({ label, value }) => (
              <div key={label} className="min-w-0">
                <p className="text-slate-400 dark:text-slate-500 mb-0.5 uppercase tracking-wider text-[10px] font-medium">{label}</p>
                <p className="font-semibold text-slate-700 dark:text-slate-200 truncate">{value}</p>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-1.5 sm:gap-2">
            {[
              `${exam.total_questions} Qs`,
              `${exam.total_marks} Marks`,
              `${exam.duration} min`,
              `Pass: ${exam.passing_percentage}%`,
            ].map(label => (
              <span
                key={label}
                className="px-2 sm:px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] sm:text-[11px] font-medium border border-slate-200 dark:border-slate-700 whitespace-nowrap"
              >
                {label}
              </span>
            ))}
          </div>
        </div>

        <div className="flex sm:flex-col gap-2 sm:self-center shrink-0 w-full sm:w-auto">
          <Button
            onClick={() => onApprove(exam)}
            disabled={approving}
            size="sm"
            className="flex-1 sm:flex-none bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white shadow-sm h-8 text-xs px-4"
          >
            {approving
              ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
              : <CheckCircle2 className="h-3.5 w-3.5 mr-1.5" />}
            Approve
          </Button>
          <Button
            variant="outline"
            onClick={() => onReject(exam)}
            size="sm"
            className="flex-1 sm:flex-none border-red-200 dark:border-red-900/50 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/20 h-8 text-xs px-4"
          >
            <XCircle className="h-3.5 w-3.5 mr-1.5" />
            Reject
          </Button>
        </div>
      </div>
    </div>
  )
}

function AdminDashboardContent() {
  const router = useRouter()
  const pathname = usePathname()
  const { user: contextUser, loading: authLoading } = useUser()

  const [loading, setLoading] = useState(true)
  const [profile, setProfile] = useState<any>(null)
  const [activeTab, setActiveTab] = useState(() => getTabFromPathname(pathname))
  const [error, setError] = useState<Error | null>(null)
  const [dataLoaded, setDataLoaded] = useState(false)

  const [termInfo, setTermInfo] = useState<{ term: string; session: string } | null>(null)

  const [students, setStudents] = useState<Student[]>([])
  const [staff, setStaff] = useState<Staff[]>([])
  const [pendingExams, setPendingExams] = useState<PendingExam[]>([])
  const [publishedExams, setPublishedExams] = useState<Exam[]>([])
  const [inquiries, setInquiries] = useState<Inquiry[]>([])
  const [refreshing, setRefreshing] = useState(false)
  const [approvingId, setApprovingId] = useState<string | null>(null)
  const [dismissedBanner, setDismissedBanner] = useState(false)

  const [pendingExamsCount, setPendingExamsCount] = useState(0)
  const [pendingReports, setPendingReports] = useState(0)
  const [pendingInquiries, setPendingInquiries] = useState(0)
  const [pendingPromotions, setPendingPromotions] = useState(0)

  const [stats, setStats] = useState({
    totalStudents: 0, totalStaff: 0, activeExams: 0, pendingSubmissions: 0,
  })

  const isMountedRef = useRef(true)
  const lastLoadTimeRef = useRef(0)
  const cacheRef = useRef<Map<string, { data: any; timestamp: number }>>(new Map())
  const initialLoadDoneRef = useRef(false)

  useEffect(() => {
    if (contextUser && isMountedRef.current) {
      setProfile({
        id: contextUser.id,
        full_name: contextUser.full_name || 'Administrator',
        email: contextUser.email || '',
        role: contextUser.role?.toLowerCase() || 'admin',
        photo_url: contextUser.photo_url || undefined,
      })
    }
  }, [contextUser])

  useEffect(() => {
    const t = getTabFromPathname(pathname)
    if (t !== activeTab) setActiveTab(t)
  }, [pathname, activeTab])

  useEffect(() => {
    isMountedRef.current = true
    return () => { isMountedRef.current = false }
  }, [])

  useEffect(() => {
    const fetchCurrentTerm = async () => {
      try {
        const cached = typeof window !== 'undefined' ? sessionStorage.getItem('admin_term_info') : null
        if (cached) {
          try {
            const parsed = JSON.parse(cached)
            if (isMountedRef.current) setTermInfo(parsed)
            return
          } catch {}
        }

        const { data, error } = await supabase
          .from('school_settings')
          .select('current_term, current_session')
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle()

        if (error || !data) return

        const info = {
          term: data.current_term || '',
          session: data.current_session || '',
        }
        if (isMountedRef.current) {
          setTermInfo(info)
          sessionStorage.setItem('admin_term_info', JSON.stringify(info))
        }
      } catch (err) {
        console.error(err)
      }
    }

    fetchCurrentTerm()

    const channel = supabase
      .channel('school-settings-changes')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'school_settings' },
        (payload) => {
          if (payload.new && isMountedRef.current) {
            const updated = {
              term: (payload.new as any).current_term || '',
              session: (payload.new as any).current_session || '',
            }
            setTermInfo(updated)
            sessionStorage.setItem('admin_term_info', JSON.stringify(updated))
          }
        }
      )
      .subscribe()

    return () => {
      channel.unsubscribe()
    }
  }, [])

  const fetchPendingPromotions = useCallback(async () => {
    try {
      const { count, error } = await supabase
        .from('pending_promotions')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'pending')

      if (error) throw error
      if (isMountedRef.current) {
        setPendingPromotions(count || 0)
      }
    } catch (err) {
      console.error('Error fetching pending promotions:', err)
    }
  }, [])

  const loadAllData = useCallback(async (forceRefresh = false) => {
    const now = Date.now()
    if (!forceRefresh && lastLoadTimeRef.current && (now - lastLoadTimeRef.current) < CACHE_DURATION) {
      const cached = cacheRef.current.get('dashboardData')
      if (cached) {
        setStudents(cached.data.students || [])
        setStaff(cached.data.staff || [])
        setPendingExams(cached.data.pendingExams || [])
        setPublishedExams(cached.data.publishedExams || [])
        setInquiries(cached.data.inquiries || [])
        setPendingExamsCount(cached.data.pendingExamsCount || 0)
        setPendingReports(cached.data.pendingReports || 0)
        setPendingInquiries(cached.data.pendingInquiries || 0)
        setPendingPromotions(cached.data.pendingPromotions || 0)
        setStats(cached.data.stats || { totalStudents: 0, totalStaff: 0, activeExams: 0, pendingSubmissions: 0 })
        setDataLoaded(true)
        setLoading(false)
        setRefreshing(false)
        return
      }
    }

    try {
      // 🚀 EXAMS: Removed questions/theory_questions blobs from select! Saved megabytes of JSON
      const [profilesRes, examsRes, inquiriesRes, reportsRes] = await Promise.allSettled([
        supabase.from('profiles').select('id, role, full_name, email, photo_url, vin_id, class, department, is_active, phone, address, password_changed, created_at').limit(1000),
        supabase.from('exams').select('id, title, subject, class, duration, total_questions, total_marks, has_theory, instructions, passing_percentage, pass_mark, teacher_name, department, status, created_at, created_by').order('created_at', { ascending: false }).limit(200),
        supabase.from('inquiries').select('id, status, created_at').order('created_at', { ascending: false }).limit(100),
        supabase.from('report_cards').select('id, status').eq('status', 'pending').limit(200),
      ])

      if (!isMountedRef.current) return

      let newStudents: Student[] = []
      let newStaff: Staff[] = []
      let newPendingExams: PendingExam[] = []
      let newPublishedExams: Exam[] = []
      let newInquiries: Inquiry[] = []

      if (profilesRes.status === 'fulfilled' && !profilesRes.value.error && profilesRes.value.data) {
        const profiles = profilesRes.value.data as Record<string, unknown>[]
        newStudents = profiles.filter(p => p.role === 'student').map(mapToStudent)
        newStaff = profiles.filter(p => p.role === 'staff').map(mapToStaff)
        setStudents(newStudents)
        setStaff(newStaff)
        
        const activeStudentsCount = newStudents.filter(s => s.is_active !== false).length
        setStats(prev => ({ ...prev, totalStudents: activeStudentsCount, totalStaff: newStaff.length }))
      }

      if (examsRes.status === 'fulfilled' && !examsRes.value.error && examsRes.value.data) {
        const examsData = examsRes.value.data as Exam[]
        newPendingExams = examsData.filter(e => e.status === 'pending').map(e => ({
          id: e.id, title: e.title, subject: e.subject, class: e.class,
          duration: e.duration ?? 60, total_questions: e.total_questions ?? 0,
          total_marks: e.total_marks ?? 0, has_theory: e.has_theory ?? false,
          instructions: e.instructions ?? '', passing_percentage: e.passing_percentage ?? e.pass_mark ?? 50,
          teacher_name: e.teacher_name ?? 'Unknown', department: e.department ?? 'General',
          created_at: e.created_at, created_by: e.created_by,
        }))
        newPublishedExams = examsData.filter(e => e.status === 'published')
        setPendingExams(newPendingExams)
        setPublishedExams(newPublishedExams)
        setPendingExamsCount(newPendingExams.length)
        setStats(prev => ({ ...prev, activeExams: newPublishedExams.length }))
      }

      if (inquiriesRes.status === 'fulfilled' && !inquiriesRes.value.error && inquiriesRes.value.data) {
        newInquiries = inquiriesRes.value.data as Inquiry[]
        setInquiries(newInquiries)
        setPendingInquiries(newInquiries.filter(i => i.status === 'pending').length)
      }

      let newPendingReports = 0
      if (reportsRes.status === 'fulfilled' && !reportsRes.value.error && reportsRes.value.data) {
        newPendingReports = reportsRes.value.data.length
        setPendingReports(newPendingReports)
      }

      await fetchPendingPromotions()

      const activeStudentsCountForCache = newStudents.filter(s => s.is_active !== false).length

      cacheRef.current.set('dashboardData', {
        data: {
          students: newStudents, staff: newStaff,
          pendingExams: newPendingExams, publishedExams: newPublishedExams,
          inquiries: newInquiries, pendingExamsCount: newPendingExams.length,
          pendingReports: newPendingReports, pendingInquiries: newInquiries.filter(i => i.status === 'pending').length,
          pendingPromotions: pendingPromotions,
          stats: { totalStudents: activeStudentsCountForCache, totalStaff: newStaff.length, activeExams: newPublishedExams.length, pendingSubmissions: 0 },
        },
        timestamp: now,
      })
      lastLoadTimeRef.current = now
      setDataLoaded(true)
      setError(null)
    } catch (err) {
      console.error('Error loading data:', err)
      if (isMountedRef.current) setError(err instanceof Error ? err : new Error('Failed to load data'))
    } finally {
      if (isMountedRef.current) { setLoading(false); setRefreshing(false) }
    }
  }, [fetchPendingPromotions, pendingPromotions])

  useEffect(() => {
    if (contextUser?.id && !initialLoadDoneRef.current && !dataLoaded) {
      initialLoadDoneRef.current = true
      loadAllData()
    }
  }, [contextUser?.id, dataLoaded, loadAllData])

  const handleRefresh = useCallback(async () => {
    setRefreshing(true)
    await loadAllData(true)
    toast.success('Dashboard refreshed')
  }, [loadAllData])

  const handleToggleStatus = useCallback(async (studentId: string, currentStatus: boolean) => {
    const nextStatus = !currentStatus
    try {
      const { data, error } = await supabase
        .from('profiles')
        .update({ is_active: nextStatus })
        .eq('id', studentId)
        .select('id, is_active')

      if (error) throw error

      if (!data || data.length === 0) {
        throw new Error('Database denied update. Verify Row-Level Security policies.')
      }

      setStudents(prev => {
        const updated = prev.map(s => (s.id === studentId ? { ...s, is_active: nextStatus } : s))
        const activeCount = updated.filter(s => s.is_active !== false).length
        setStats(prevStats => ({ ...prevStats, totalStudents: activeCount }))
        return updated
      })

      toast.success(
        nextStatus 
          ? 'Student reactivated! They now appear in class rosters.' 
          : 'Student marked inactive. Hidden from rosters across the system.'
      )
    } catch (err: any) {
      console.error('Error toggling status:', err)
      toast.error(err.message || 'Failed to update student status')
    }
  }, [])

  const handleTabChange = useCallback((tab: string) => {
    setActiveTab(tab)
    const targetRoute = tabToRouteMap[tab]
    if (targetRoute && pathname !== targetRoute) router.replace(targetRoute, { scroll: false })
  }, [pathname, router])

  const handleApproveExam = useCallback(async (exam: PendingExam) => {
    if (!confirm(`Approve "${exam.title}"? This will publish it to ${exam.class} students.`)) return
    setApprovingId(exam.id)
    try {
      const { error } = await supabase
        .from('exams')
        .update({ status: 'published', published_at: new Date().toISOString() })
        .eq('id', exam.id)
      if (error) throw error
      toast.success('Exam approved and published!')
      await loadAllData(true)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to approve exam')
    } finally {
      setApprovingId(null)
    }
  }, [loadAllData])

  const handleRejectExam = useCallback(async (exam: PendingExam) => {
    const reason = prompt('Please enter reason for rejection:')
    if (!reason) return
    try {
      const { error } = await supabase
        .from('exams')
        .update({ status: 'rejected', review_notes: reason, rejected_at: new Date().toISOString() })
        .eq('id', exam.id)
      if (error) throw error
      toast.success('Exam rejected')
      await loadAllData(true)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to reject exam')
    }
  }, [loadAllData])

  const handleRetry = useCallback(() => {
    setError(null)
    setLoading(true)
    initialLoadDoneRef.current = false
    loadAllData(true)
  }, [loadAllData])

  const tabContent = useMemo(() => {
    if (error) {
      return (
        <div className="flex items-center justify-center min-h-[50vh] px-4">
          <div className="text-center max-w-sm">
            <div className="w-16 h-16 rounded-2xl bg-red-50 dark:bg-red-950/50 flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="h-8 w-8 text-red-400 dark:text-red-500" />
            </div>
            <h3 className="text-lg font-semibold text-slate-800 dark:text-white mb-1">Failed to load dashboard</h3>
            <p className="text-sm text-slate-400 dark:text-slate-500 mb-6">{error.message}</p>
            <Button onClick={handleRetry} className="bg-slate-900 hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white">
              <RefreshCw className="mr-2 h-4 w-4" /> Try Again
            </Button>
          </div>
        </div>
      )
    }

    switch (activeTab) {
      case 'overview':
        return (
          <motion.div
            key="overview"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
            className="space-y-3 sm:space-y-5"
          >
            <WelcomeBanner
              adminProfile={profile}
              activeTab={activeTab}
              termInfo={termInfo}
            />

            <AnimatePresence>
              {pendingExamsCount > 0 && !dismissedBanner && (
                <motion.div
                  initial={{ opacity: 0, height: 0, marginBottom: 0 }}
                  animate={{ opacity: 1, height: 'auto', marginBottom: 0 }}
                  exit={{ opacity: 0, height: 0, marginBottom: 0 }}
                  transition={{ duration: 0.2 }}
                >
                  <div
                    style={cardIsolationStyle}
                    className="relative p-3 sm:p-4 rounded-2xl bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-950/30 dark:to-orange-950/30 border border-amber-200 dark:border-amber-900/50 shadow-sm"
                  >
                    <button
                      onClick={() => setDismissedBanner(true)}
                      className="absolute top-2 right-2 sm:top-3 sm:right-3 p-1 rounded-lg hover:bg-amber-100 dark:hover:bg-amber-900/50 transition-colors z-10"
                      aria-label="Dismiss"
                    >
                      <X className="h-3.5 w-3.5 text-amber-500 dark:text-amber-400" />
                    </button>

                    <div className="flex flex-col sm:flex-row sm:items-center gap-3 pr-6 sm:pr-8">
                      <div className="flex items-start sm:items-center gap-2.5 sm:gap-3 flex-1 min-w-0">
                        <div className="h-9 w-9 sm:h-10 sm:w-10 rounded-xl bg-amber-100 dark:bg-amber-950/50 flex items-center justify-center shrink-0">
                          <Bell className="h-4 w-4 sm:h-5 sm:w-5 text-amber-600 dark:text-amber-400" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-amber-800 dark:text-amber-300 text-xs sm:text-sm leading-tight break-words">
                            {pendingExamsCount} Exam{pendingExamsCount !== 1 ? 's' : ''} Awaiting Approval
                          </p>
                          <p className="text-[11px] sm:text-xs text-amber-600 dark:text-amber-400/80 mt-0.5 break-words">
                            Review and publish teacher-submitted exams
                          </p>
                        </div>
                      </div>

                      <Button
                        onClick={() => handleTabChange('exams')}
                        size="sm"
                        className="bg-amber-600 hover:bg-amber-700 dark:bg-amber-600 dark:hover:bg-amber-500 text-white shadow-sm h-8 text-xs w-full sm:w-auto shrink-0"
                      >
                        Review Now
                        <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <StatsCards
              stats={{ ...stats, pendingReports }}
              onStudentClick={() => handleTabChange('students')}
              onStaffClick={() => handleTabChange('staff')}
              onExamsClick={() => handleTabChange('exams')}
              onSubmissionsClick={() => {}}
              onBroadSheetClick={() => handleTabChange('broad-sheet')}
              onReportCardsClick={() => handleTabChange('report-cards')}
            />

            <div>
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">Quick Actions</h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-2.5 sm:gap-3">
                <QuickActionCard
                  icon={BookOpen} label="Broad Sheet" desc="View all results"
                  color="blue"
                  onClick={() => handleTabChange('broad-sheet')}
                />
                <QuickActionCard
                  icon={MonitorPlay}
                  label="Exam Approvals"
                  desc={pendingExamsCount > 0 ? `${pendingExamsCount} pending review` : 'All reviewed'}
                  color="violet"
                  onClick={() => handleTabChange('exams')}
                  alert={pendingExamsCount > 0}
                />
                <QuickActionCard
                  icon={MessageSquare}
                  label="Inquiries"
                  desc={pendingInquiries > 0 ? `${pendingInquiries} unanswered` : 'All answered'}
                  color="rose"
                  onClick={() => handleTabChange('inquiries')}
                  alert={pendingInquiries > 0}
                />
                <QuickActionCard
                  icon={Megaphone} label="Announcements" desc="Send updates"
                  color="amber"
                  onClick={() => handleTabChange('announcements')}
                />
                <QuickActionCard
                  icon={GraduationCap}
                  label="Promotions"
                  desc={pendingPromotions > 0 ? `${pendingPromotions} pending` : 'All promoted'}
                  color="purple"
                  onClick={() => handleTabChange('promotions')}
                  alert={pendingPromotions > 0}
                />
              </div>
            </div>
          </motion.div>
        )

      case 'announcements':
        return (
          <Suspense fallback={<TabFallback />}>
            <AnnouncementsManager profile={profile} />
          </Suspense>
        )

      case 'broad-sheet':
        return (
          <Suspense fallback={<TabFallback />}>
            <BroadSheetPage />
          </Suspense>
        )

      case 'students':
        return (
          <Suspense fallback={<TabFallback />}>
            <StudentManagement 
              students={students} 
              onRefresh={handleRefresh} 
              onToggleStatus={handleToggleStatus} 
              loading={refreshing} 
            />
          </Suspense>
        )

      case 'staff':
        return (
          <Suspense fallback={<TabFallback />}>
            <StaffManagement
              staff={staff}
              onRefresh={handleRefresh}
            />
          </Suspense>
        )

      case 'exams':
        return (
          <motion.div
            key="exams"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
            className="space-y-3 sm:space-y-5"
          >
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 sm:gap-4">
              <div className="min-w-0 flex-1">
                <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white break-words">Exam Approvals</h1>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5 break-words">
                  {pendingExamsCount > 0
                    ? `${pendingExamsCount} exam${pendingExamsCount !== 1 ? 's' : ''} awaiting review`
                    : 'All exams reviewed'} · {publishedExams.length} published
                </p>
              </div>
              <Button
                onClick={handleRefresh}
                variant="outline"
                size="sm"
                disabled={refreshing}
                className="border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 h-8 text-xs w-full sm:w-auto text-slate-700 dark:text-slate-300"
              >
                <RefreshCw className={cn('h-3.5 w-3.5 mr-1.5', refreshing && 'animate-spin')} />
                Refresh
              </Button>
            </div>

            <Card style={cardIsolationStyle} className="border border-slate-200/80 dark:border-slate-800 shadow-sm bg-white dark:bg-slate-900">
              <CardHeader className="pb-3 sm:pb-4 border-b border-slate-100 dark:border-slate-800 p-4 sm:p-6">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="flex items-center gap-2 text-sm sm:text-base font-semibold text-slate-800 dark:text-white min-w-0">
                    <div className="h-7 w-7 sm:h-8 sm:w-8 rounded-lg bg-amber-100 dark:bg-amber-950/50 flex items-center justify-center shrink-0">
                      <Clock className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-amber-600 dark:text-amber-400" />
                    </div>
                    <span className="truncate">Pending Approval</span>
                  </CardTitle>
                  {pendingExamsCount > 0 && (
                    <span className="px-2 sm:px-2.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-400 text-xs font-semibold border border-amber-200 dark:border-amber-900/50 shrink-0">
                      {pendingExamsCount}
                    </span>
                  )}
                </div>
              </CardHeader>
              <CardContent className="p-4 sm:p-5">
                {pendingExams.length === 0 ? (
                  <div className="text-center py-10 sm:py-12">
                    <div className="w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 flex items-center justify-center mx-auto mb-4">
                      <CheckCircle2 className="h-7 w-7 text-emerald-500 dark:text-emerald-400" />
                    </div>
                    <p className="font-medium text-slate-700 dark:text-slate-200 text-sm">All caught up!</p>
                    <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">No exams pending review</p>
                  </div>
                ) : (
                  <div className="space-y-2.5 sm:space-y-3">
                    {pendingExams.map(exam => (
                      <PendingExamCard
                        key={exam.id}
                        exam={exam}
                        onApprove={handleApproveExam}
                        onReject={handleRejectExam}
                        approving={approvingId === exam.id}
                      />
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {publishedExams.length > 0 && (
              <Card style={cardIsolationStyle} className="border border-slate-200/80 dark:border-slate-800 shadow-sm bg-white dark:bg-slate-900">
                <CardHeader className="pb-3 sm:pb-4 border-b border-slate-100 dark:border-slate-800 p-4 sm:p-6">
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle className="flex items-center gap-2 text-sm sm:text-base font-semibold text-slate-800 dark:text-white min-w-0">
                      <div className="h-7 w-7 sm:h-8 sm:w-8 rounded-lg bg-emerald-100 dark:bg-emerald-950/50 flex items-center justify-center shrink-0">
                        <CheckCircle2 className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-emerald-600 dark:text-emerald-400" />
                      </div>
                      <span className="truncate">Published Exams</span>
                    </CardTitle>
                    <span className="px-2 sm:px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 text-xs font-semibold border border-emerald-200 dark:border-emerald-900/50 shrink-0">
                      {publishedExams.length}
                    </span>
                  </div>
                </CardHeader>
                <CardContent className="p-4 sm:p-5">
                  <div className="space-y-2">
                    {publishedExams.slice(0, 10).map(exam => (
                      <div
                        key={exam.id}
                        style={cardIsolationStyle}
                        className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 p-3 sm:p-3.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                      >
                        <div className="min-w-0 w-full sm:w-auto sm:flex-1">
                          <p className="font-semibold text-xs sm:text-sm text-slate-800 dark:text-white truncate">{exam.title}</p>
                          <p className="text-[11px] sm:text-xs text-slate-400 dark:text-slate-500 mt-0.5 truncate">
                            {exam.subject} · {exam.class} · {exam.teacher_name}
                          </p>
                        </div>
                        <span className="shrink-0 inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 text-[10px] sm:text-[11px] font-medium border border-emerald-200 dark:border-emerald-900/50 whitespace-nowrap">
                          <CheckCircle2 className="h-3 w-3" /> Published
                        </span>
                      </div>
                    ))}
                    {publishedExams.length > 10 && (
                      <p className="text-center text-xs text-slate-400 dark:text-slate-500 pt-2">
                        + {publishedExams.length - 10} more published exams
                      </p>
                    )}
                  </div>
                </CardContent>
              </Card>
            )}
          </motion.div>
        )

      case 'report-cards':
        return (
          <Suspense fallback={<TabFallback />}>
            <ReportCardApproval onRefresh={handleRefresh} />
          </Suspense>
        )

      case 'inquiries':
        return (
          <Suspense fallback={<TabFallback />}>
            <AdminInquiriesTab inquiries={inquiries} onNavigate={handleTabChange} />
          </Suspense>
        )

      case 'promotions':
        return (
          <Suspense fallback={<TabFallback />}>
            <AdminPromotionsPage />
          </Suspense>
        )

      default:
        return (
          <div className="flex flex-col items-center justify-center py-16 sm:py-20 px-4">
            <div className="w-16 h-16 rounded-2xl bg-violet-50 dark:bg-violet-950/50 flex items-center justify-center mx-auto mb-4">
              <School className="h-8 w-8 text-violet-400 dark:text-violet-500" />
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-800 dark:text-white capitalize text-center">
              {activeTab.replace('-', ' ')}
            </h2>
            <p className="text-sm text-slate-400 dark:text-slate-500 mt-1">Coming soon</p>
          </div>
        )
    }
  }, [
    activeTab, error, profile,
    termInfo,
    pendingExamsCount, pendingReports, pendingInquiries, pendingPromotions,
    stats, students, staff, pendingExams, publishedExams, inquiries,
    refreshing, approvingId, dismissedBanner,
    handleTabChange, handleRefresh, handleApproveExam, handleRejectExam, handleRetry, handleToggleStatus,
  ])

  if (authLoading || (loading && !dataLoaded && !error)) {
    return <AdminLoading profile={profile} onLogout={() => {}} />
  }

  return (
    <div className="w-full overflow-x-hidden min-h-screen bg-slate-50 dark:bg-slate-950 transition-colors duration-300">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-2 sm:pt-4 pb-4 sm:pb-6">
        {tabContent}
      </div>
    </div>
  )
}

export default function AdminDashboard() {
  return (
    <AuthGuard allowedRoles={['admin']}>
      <Suspense fallback={
        <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-slate-50 dark:bg-slate-950 transition-colors duration-300">
          <div className="w-12 h-12 rounded-2xl bg-white dark:bg-slate-900 shadow-md flex items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-violet-600 dark:text-violet-400" />
          </div>
          <p className="text-sm text-slate-400 dark:text-slate-500 font-medium">Loading admin dashboard…</p>
        </div>
      }>
        <AdminDashboardContent />
      </Suspense>
    </AuthGuard>
  )
}