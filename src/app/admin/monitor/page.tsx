'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { supabase } from '@/lib/supabase'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { toast } from 'sonner'
import { motion } from 'framer-motion'
import { cn } from '@/lib/utils'
import {
  Loader2, AlertTriangle, MonitorPlay, Activity, Shield, XCircle, CheckCircle2,
  RefreshCw, Search, Zap, ZapOff, MousePointer, Minimize2, StopCircle, Eye,
  Archive, Trash2, FileDown, Timer, RotateCcw, Wifi, WifiOff, Clock
} from 'lucide-react'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'

// ─── Literal column strings. NEVER build these from variables. ───
const MONITOR_COLUMNS =
  'id, student_id, student_name, student_email, student_class, student_vin, vin_id, ' +
  'exam_id, status, tab_switches, fullscreen_exits, warnings, unload_count, ' +
  'current_question, total_questions, objective_score, percentage, time_spent, ' +
  'started_at, last_activity, submitted_at, is_auto_submitted, auto_submit_reason, ' +
  'ip_address, device_info, browser_info, created_at'

const MINIMAL_COLUMNS =
  'id, student_id, student_name, student_email, student_class, exam_id, status, ' +
  'current_question, total_questions, objective_score, percentage, time_spent, ' +
  'started_at, last_activity, submitted_at, is_auto_submitted, auto_submit_reason, created_at'

interface LiveStudent {
  id: string
  student_id: string
  student_name: string
  student_email: string
  student_class: string
  vin_id: string
  exam_id: string
  exam_title: string
  exam_subject: string
  exam_duration: number
  status: string
  tab_switches: number
  fullscreen_exits: number
  warnings: number
  unload_count: number
  current_question: number
  total_questions: number
  objective_score: number
  percentage: number
  time_spent: number
  time_remaining: number
  started_at: string
  last_activity: string
  submitted_at: string | null
  is_auto_submitted: boolean
  auto_submit_reason: string | null
  ip_address: string | null
  device_info: string | null
  browser_info: string | null
}

interface ExamSession {
  exam_id: string
  exam_title: string
  exam_subject: string
  student_count: number
  active_count: number
  completed_count: number
  auto_submitted_count: number
  avg_score: number
}

interface ViolationEvent {
  id: string
  attempt_id: string
  student_name: string
  exam_title: string
  violation_type: string
  details: string
  created_at: string
}

const getCurrentSession = (): string => {
  const now = new Date()
  const year = now.getFullYear()
  const month = now.getMonth() + 1
  return month >= 9 ? `${year}/${year + 1}` : `${year - 1}/${year}`
}
const terms = ['First Term', 'Second Term', 'Third Term']

const formatTime = (seconds: number) => {
  if (!seconds || seconds <= 0) return '0s'
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  if (h > 0) return `${h}h ${m}m`
  if (m > 0) return `${m}m ${s}s`
  return `${s}s`
}

const formatClock = (d: string) => {
  if (!d) return '—'
  try {
    return new Date(d).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  } catch { return '—' }
}

const isIdle = (lastActivity: string, status: string) => {
  if (status !== 'in_progress' || !lastActivity) return false
  return Date.now() - new Date(lastActivity).getTime() > 120000
}

const getStatusBadge = (status: string) => {
  switch (status) {
    case 'in_progress':
      return <Badge className="bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border-0 text-[10px]"><Activity className="h-3 w-3 mr-1" />Active</Badge>
    case 'completed':
    case 'submitted':
      return <Badge className="bg-blue-100 dark:bg-blue-950/40 text-blue-700 dark:text-blue-400 border-0 text-[10px]"><CheckCircle2 className="h-3 w-3 mr-1" />Completed</Badge>
    case 'graded':
      return <Badge className="bg-purple-100 dark:bg-purple-950/40 text-purple-700 dark:text-purple-400 border-0 text-[10px]"><CheckCircle2 className="h-3 w-3 mr-1" />Graded</Badge>
    case 'pending_theory':
      return <Badge className="bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border-0 text-[10px]"><Clock className="h-3 w-3 mr-1" />Pending Theory</Badge>
    case 'auto_submitted':
      return <Badge className="bg-red-100 dark:bg-red-950/40 text-red-700 dark:text-red-400 border-0 text-[10px]"><XCircle className="h-3 w-3 mr-1" />Auto-Sub</Badge>
    default:
      return <Badge variant="outline" className="dark:border-slate-700 dark:text-slate-300 text-[10px]">{status || 'Unknown'}</Badge>
  }
}

const getViolationLevel = (s: LiveStudent) => {
  if (s.is_auto_submitted || s.status === 'auto_submitted') return { color: 'bg-red-500', text: 'Critical' }
  if (s.tab_switches > 3 || s.fullscreen_exits > 2) return { color: 'bg-orange-500', text: 'High' }
  if (s.tab_switches > 1 || s.fullscreen_exits > 0 || s.warnings > 2 || s.unload_count > 1) return { color: 'bg-amber-500', text: 'Medium' }
  if (s.tab_switches > 0 || s.fullscreen_exits > 0 || s.warnings > 0) return { color: 'bg-yellow-500', text: 'Low' }
  return { color: 'bg-emerald-500', text: 'Clean' }
}

const isViolationRow = (a: any) =>
  Number(a?.tab_switches) > 0 ||
  Number(a?.fullscreen_exits) > 0 ||
  Number(a?.warnings) > 0 ||
  Number(a?.unload_count) > 0 ||
  a?.is_auto_submitted === true ||
  a?.status === 'auto_submitted'

export default function LiveCbtMonitorPage() {
  const [loading, setLoading] = useState(true)
  const [liveStudents, setLiveStudents] = useState<LiveStudent[]>([])
  const [examSessions, setExamSessions] = useState<ExamSession[]>([])
  const [violationEvents, setViolationEvents] = useState<ViolationEvent[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [classFilter, setClassFilter] = useState('all')
  const [examFilter, setExamFilter] = useState('all')
  const [showViolationsOnly, setShowViolationsOnly] = useState(false)
  const [selectedStudent, setSelectedStudent] = useState<LiveStudent | null>(null)
  const [showDetailDialog, setShowDetailDialog] = useState(false)
  const [autoRefresh, setAutoRefresh] = useState(true)
  const [realtimeStatus, setRealtimeStatus] = useState<'connecting' | 'live' | 'offline'>('connecting')
  const [isMounted, setIsMounted] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  // Concurrency + backoff
  const isFetchingRef = useRef(false)
  const backoffRef = useRef(0)
  const refreshRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const realtimeDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Clear Term dialog
  const [showClearDialog, setShowClearDialog] = useState(false)
  const [clearTerm, setClearTerm] = useState('First Term')
  const [clearSession, setClearSession] = useState(getCurrentSession())
  const [clearBeforeDate, setClearBeforeDate] = useState('')
  const [clearAction, setClearAction] = useState<'archive' | 'delete' | 'archive_and_delete'>('archive_and_delete')
  const [clearConfirmText, setClearConfirmText] = useState('')
  const [isClearing, setIsClearing] = useState(false)
  const [clearPreviewCount, setClearPreviewCount] = useState<number | null>(null)
  const [loadingPreview, setLoadingPreview] = useState(false)

  useEffect(() => { setIsMounted(true) }, [])

  // ─── Loader ───
  const loadLiveData = useCallback(async (silent = true) => {
    if (isFetchingRef.current) return
    if (backoffRef.current > 0) return
    isFetchingRef.current = true
    if (!silent) setLoading(true)

    try {
      const since = new Date(Date.now() - 180 * 24 * 60 * 60 * 1000).toISOString()

      const activeP = supabase
        .from('exam_attempts')
        .select(MONITOR_COLUMNS)
        .eq('status', 'in_progress')
        .limit(2000)

      const violationsP = supabase
        .from('exam_attempts')
        .select(MONITOR_COLUMNS)
        .gte('created_at', since)
        .limit(2000)

      const recentP = supabase
        .from('exam_attempts')
        .select(MONITOR_COLUMNS)
        .in('status', ['completed', 'submitted', 'graded', 'pending_theory'])
        .order('submitted_at', { ascending: false })
        .limit(500)

      const [activeRes, violRes, recentRes] = await Promise.all([activeP, violationsP, recentP])

      // ─── TYPED MERGE (fixes GenericStringError TS errors) ───
      let combinedRows: any[] = []
      const anyErr = activeRes.error || violRes.error || recentRes.error
      if (anyErr) {
        console.warn('[Monitor] primary query failed, retrying minimal columns:', anyErr.message || anyErr)
        const [fa, fv, fr] = await Promise.all([
          supabase.from('exam_attempts').select(MINIMAL_COLUMNS).eq('status', 'in_progress').limit(2000),
          supabase.from('exam_attempts').select(MINIMAL_COLUMNS).gte('created_at', since).limit(2000),
          supabase.from('exam_attempts').select(MINIMAL_COLUMNS).in('status', ['completed', 'submitted', 'graded', 'pending_theory']).limit(500),
        ])
        if (fa.error) throw fa.error
        const map = new Map<string, any>()
        ;((fa.data as any[]) || []).forEach((r: any) => { if (r?.id && !map.has(r.id)) map.set(r.id, r) })
        ;((fv.data as any[]) || []).forEach((r: any) => { if (r?.id && !map.has(r.id)) map.set(r.id, r) })
        ;((fr.data as any[]) || []).forEach((r: any) => { if (r?.id && !map.has(r.id)) map.set(r.id, r) })
        combinedRows = Array.from(map.values())
      } else {
        const map = new Map<string, any>()
        ;((activeRes.data as any[]) || []).forEach((r: any) => { if (r?.id && !map.has(r.id)) map.set(r.id, r) })
        ;((violRes.data as any[]) || []).forEach((r: any) => { if (r?.id && !map.has(r.id)) map.set(r.id, r) })
        ;((recentRes.data as any[]) || []).forEach((r: any) => { if (r?.id && !map.has(r.id)) map.set(r.id, r) })
        combinedRows = Array.from(map.values())
      }
      // ─── END TYPED MERGE ───

      setErrorMessage(null)
      backoffRef.current = 0

      if (combinedRows.length === 0) {
        setLiveStudents([])
        setExamSessions([])
        setViolationEvents([])
        return
      }

      const examIds = [...new Set(combinedRows.map((a: any) => a.exam_id).filter(Boolean))]
      const examMap: Record<string, any> = {}
      if (examIds.length > 0) {
        const { data: exams } = await supabase
          .from('exams')
          .select('id, title, subject, duration, total_questions')
          .in('id', examIds)
        ;((exams as any[]) || []).forEach((e: any) => { examMap[e.id] = e })
      }

      const nowMs = Date.now()
      const students: LiveStudent[] = combinedRows.map((a: any) => {
        const exam = examMap[a.exam_id] || {}
        const status = a.status || 'in_progress'
        const startedStr = a.started_at || a.created_at
        const startedMs = new Date(startedStr).getTime()
        const elapsed = Math.max(0, Math.floor((nowMs - startedMs) / 1000))
        const storedSpent = Number(a.time_spent) || 0
        const timeSpent = status === 'in_progress' ? Math.max(elapsed, storedSpent) : (storedSpent || elapsed)
        const durationMin = Number(exam.duration) || 60
        const timeRemaining = status === 'in_progress' ? Math.max(0, durationMin * 60 - timeSpent) : 0

        return {
          id: a.id,
          student_id: a.student_id,
          student_name: a.student_name || 'Unknown Student',
          student_email: a.student_email || '',
          student_class: a.student_class || '—',
          vin_id: a.student_vin || a.vin_id || '—',
          exam_id: a.exam_id,
          exam_title: exam.title || 'Exam',
          exam_subject: exam.subject || '—',
          exam_duration: durationMin,
          status,
          tab_switches: Number(a.tab_switches) || 0,
          fullscreen_exits: Number(a.fullscreen_exits) || 0,
          warnings: Number(a.warnings) || 0,
          unload_count: Number(a.unload_count) || 0,
          current_question: Number(a.current_question) || 0,
          total_questions: Number(a.total_questions) || Number(exam.total_questions) || 0,
          objective_score: Number(a.objective_score) || 0,
          percentage: Number(a.percentage) || 0,
          time_spent: timeSpent,
          time_remaining: timeRemaining,
          started_at: startedStr,
          last_activity: a.last_activity || a.created_at,
          submitted_at: a.submitted_at || null,
          is_auto_submitted: Boolean(a.is_auto_submitted || status === 'auto_submitted'),
          auto_submit_reason: a.auto_submit_reason || null,
          ip_address: a.ip_address || null,
          device_info: a.device_info || null,
          browser_info: a.browser_info || null
        }
      })

      students.sort((x, y) => {
        if (x.status === 'in_progress' && y.status !== 'in_progress') return -1
        if (y.status === 'in_progress' && x.status !== 'in_progress') return 1
        return new Date(y.last_activity).getTime() - new Date(x.last_activity).getTime()
      })

      setLiveStudents(students)

      const sessionMap: Record<string, ExamSession> = {}
      students.forEach(s => {
        if (!sessionMap[s.exam_id]) {
          sessionMap[s.exam_id] = {
            exam_id: s.exam_id, exam_title: s.exam_title, exam_subject: s.exam_subject,
            student_count: 0, active_count: 0, completed_count: 0, auto_submitted_count: 0, avg_score: 0
          }
        }
        const ses = sessionMap[s.exam_id]
        ses.student_count++
        if (s.status === 'in_progress') ses.active_count++
        if (['completed', 'submitted', 'graded'].includes(s.status)) ses.completed_count++
        if (s.is_auto_submitted) ses.auto_submitted_count++
      })
      Object.values(sessionMap).forEach(session => {
        const done = students.filter(s => s.exam_id === session.exam_id && ['completed', 'submitted', 'graded'].includes(s.status))
        if (done.length > 0) session.avg_score = Math.round(done.reduce((sum, s) => sum + s.percentage, 0) / done.length)
      })
      setExamSessions(Object.values(sessionMap).sort((a, b) => b.active_count - a.active_count))

      // Violations feed — built client-side
      const violations: ViolationEvent[] = []
      combinedRows.forEach((a: any) => {
        if (!isViolationRow(a)) return
        const student = students.find(s => s.id === a.id)
        if (!student) return
        if (student.tab_switches > 0)
          violations.push({ id: `${student.id}-tab`, attempt_id: student.id, student_name: student.student_name, exam_title: student.exam_title, violation_type: 'tab_switch', details: `${student.tab_switches} tab switch(es)`, created_at: student.last_activity })
        if (student.fullscreen_exits > 0)
          violations.push({ id: `${student.id}-fs`, attempt_id: student.id, student_name: student.student_name, exam_title: student.exam_title, violation_type: 'fullscreen_exit', details: `${student.fullscreen_exits} fullscreen exit(s)`, created_at: student.last_activity })
        if (student.warnings > 0)
          violations.push({ id: `${student.id}-warn`, attempt_id: student.id, student_name: student.student_name, exam_title: student.exam_title, violation_type: 'warning', details: `${student.warnings} warning(s)`, created_at: student.last_activity })
        if (student.unload_count > 0)
          violations.push({ id: `${student.id}-unload`, attempt_id: student.id, student_name: student.student_name, exam_title: student.exam_title, violation_type: 'unload', details: `${student.unload_count} page unload attempt(s)`, created_at: student.last_activity })
        if (student.is_auto_submitted)
          violations.push({ id: `${student.id}-auto`, attempt_id: student.id, student_name: student.student_name, exam_title: student.exam_title, violation_type: 'auto_submitted', details: student.auto_submit_reason || 'Auto-submitted due to violations', created_at: student.submitted_at || student.last_activity })
      })
      violations.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      setViolationEvents(violations.slice(0, 100))
    } catch (err: any) {
      console.error('[Monitor] load error:', err?.message || err)
      setErrorMessage(err?.message || 'Database connection error. Apply Step 1 SQL if columns are missing.')
      backoffRef.current = Math.min(30, Math.max(5, backoffRef.current ? backoffRef.current * 2 : 5))
      if (refreshRef.current) { clearInterval(refreshRef.current); refreshRef.current = null }
      setTimeout(() => {
        backoffRef.current = 0
        loadLiveData(true)
      }, backoffRef.current * 1000)
    } finally {
      setLoading(false)
      isFetchingRef.current = false
    }
  }, [])

  const debouncedLiveDataFetch = useCallback(() => {
    if (realtimeDebounceRef.current) clearTimeout(realtimeDebounceRef.current)
    realtimeDebounceRef.current = setTimeout(() => loadLiveData(true), 2000)
  }, [loadLiveData])

  useEffect(() => {
    if (!isMounted) return
    loadLiveData(false)
    if (autoRefresh && backoffRef.current === 0) {
      refreshRef.current = setInterval(() => {
        if (backoffRef.current === 0) loadLiveData(true)
      }, 12000)
    }
    return () => {
      if (refreshRef.current) clearInterval(refreshRef.current)
      if (realtimeDebounceRef.current) clearTimeout(realtimeDebounceRef.current)
    }
  }, [autoRefresh, isMounted, loadLiveData])

  useEffect(() => {
    if (!autoRefresh) return
    const t = setInterval(() => {
      const now = Date.now()
      setLiveStudents(prev => prev.map(s => {
        if (s.status !== 'in_progress') return s
        const elapsed = Math.max(0, Math.floor((now - new Date(s.started_at).getTime()) / 1000))
        return { ...s, time_spent: elapsed, time_remaining: Math.max(0, s.exam_duration * 60 - elapsed) }
      }))
    }, 1000)
    return () => clearInterval(t)
  }, [autoRefresh])

  useEffect(() => {
    setRealtimeStatus('connecting')
    const channel = supabase
      .channel('cbt-live-monitor')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'exam_attempts' }, () => debouncedLiveDataFetch())
      .subscribe(status => {
        if (status === 'SUBSCRIBED') setRealtimeStatus('live')
        else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') setRealtimeStatus('offline')
      })
    return () => { supabase.removeChannel(channel) }
  }, [debouncedLiveDataFetch])

  useEffect(() => {
    if (selectedStudent && showDetailDialog) {
      const updated = liveStudents.find(s => s.id === selectedStudent.id)
      if (updated) setSelectedStudent(updated)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liveStudents])

  const allClasses = [...new Set(liveStudents.map(s => s.student_class).filter(c => c && c !== '—'))].sort()
  const allExams = [...new Map(liveStudents.map(s => [s.exam_id, `${s.exam_subject} — ${s.exam_title}`])).entries()]

  const filteredStudents = liveStudents.filter(s => {
    const q = searchQuery.toLowerCase().trim()
    const matchesSearch = !q || s.student_name?.toLowerCase().includes(q) || s.student_email?.toLowerCase().includes(q) || s.vin_id?.toLowerCase().includes(q) || s.exam_subject?.toLowerCase().includes(q) || s.exam_title?.toLowerCase().includes(q)
    const matchesStatus = statusFilter === 'all' || s.status === statusFilter
    const matchesClass = classFilter === 'all' || s.student_class === classFilter
    const matchesExam = examFilter === 'all' || s.exam_id === examFilter
    const matchesViol = !showViolationsOnly || s.tab_switches > 0 || s.fullscreen_exits > 0 || s.warnings > 0 || s.is_auto_submitted
    return matchesSearch && matchesStatus && matchesClass && matchesExam && matchesViol
  })

  const doneList = liveStudents.filter(s => ['completed', 'submitted', 'graded'].includes(s.status))
  const stats = {
    total: liveStudents.length,
    active: liveStudents.filter(s => s.status === 'in_progress').length,
    completed: doneList.length,
    autoSubmitted: liveStudents.filter(s => s.is_auto_submitted).length,
    violations: liveStudents.filter(s => s.tab_switches > 0 || s.fullscreen_exits > 0 || s.warnings > 0 || s.is_auto_submitted).length,
    avgScore: doneList.length > 0 ? Math.round(doneList.reduce((sum, s) => sum + s.percentage, 0) / doneList.length) : 0
  }

  const handleEndExam = async (attemptId: string, studentName: string) => {
    if (!confirm(`Force end exam for ${studentName}? They will be auto-submitted.`)) return
    try {
      const { error } = await supabase.from('exam_attempts').update({
        status: 'auto_submitted', is_auto_submitted: true,
        auto_submit_reason: 'Admin terminated exam',
        submitted_at: new Date().toISOString(), last_activity: new Date().toISOString()
      }).eq('id', attemptId)
      if (error) throw error
      toast.success('Exam terminated')
      loadLiveData(true)
    } catch (e: any) { toast.error(e.message || 'Failed to end exam') }
  }

  const handleResetViolations = async (attemptId: string) => {
    try {
      const { error } = await supabase.from('exam_attempts').update({
        tab_switches: 0, fullscreen_exits: 0, warnings: 0, unload_count: 0, last_activity: new Date().toISOString()
      }).eq('id', attemptId)
      if (error) throw error
      toast.success('Violations cleared')
      loadLiveData(true)
    } catch (e: any) { toast.error(e.message || 'Failed to reset') }
  }

  const handleExtendTime = async (s: LiveStudent, minutes = 10) => {
    try {
      const newStart = new Date(new Date(s.started_at).getTime() + minutes * 60000).toISOString()
      const { error } = await supabase.from('exam_attempts').update({ started_at: newStart, last_activity: new Date().toISOString() }).eq('id', s.id)
      if (error) throw error
      toast.success(`+${minutes} min added for ${s.student_name}`)
      loadLiveData(true)
    } catch (e: any) { toast.error(e.message || 'Failed to extend time') }
  }

  const handleAllowRetake = async (attemptId: string, studentName: string) => {
    if (!confirm(`Delete this attempt for ${studentName}? They will be able to retake the exam.`)) return
    try {
      const { error } = await supabase.from('exam_attempts').delete().eq('id', attemptId)
      if (error) throw error
      toast.success('Attempt deleted — student can retake')
      setShowDetailDialog(false)
      loadLiveData(true)
    } catch (e: any) { toast.error(e.message || 'Failed to delete attempt') }
  }

  const handleExportCSV = () => {
    if (filteredStudents.length === 0) { toast.error('Nothing to export'); return }
    const headers = ['Student', 'Email', 'VIN', 'Class', 'Exam', 'Subject', 'Status', 'Progress', 'Score%', 'TimeSpent', 'TabSwitches', 'FSExits', 'Warnings', 'Started', 'Submitted']
    const rows = filteredStudents.map(s => [
      `"${s.student_name}"`, s.student_email, s.vin_id, `"${s.student_class}"`,
      `"${(s.exam_title || '').replace(/"/g, "'")}"`, `"${s.exam_subject}"`, s.status,
      `${s.current_question}/${s.total_questions}`, s.percentage, formatTime(s.time_spent),
      s.tab_switches, s.fullscreen_exits, s.warnings, s.started_at, s.submitted_at || ''
    ])
    const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url; a.download = `cbt-monitor-${new Date().toISOString().slice(0, 10)}.csv`; a.click()
    URL.revokeObjectURL(url)
    toast.success(`Exported ${filteredStudents.length} rows`)
  }

  const fetchClearPreview = useCallback(async () => {
    setLoadingPreview(true)
    try {
      let query = supabase.from('exam_attempts').select('id', { count: 'exact', head: true })
      if (clearBeforeDate) query = query.lt('created_at', new Date(clearBeforeDate).toISOString())
      const { count } = await query
      setClearPreviewCount(count ?? 0)
    } catch { setClearPreviewCount(null) }
    finally { setLoadingPreview(false) }
  }, [clearBeforeDate])

  useEffect(() => { if (showClearDialog) fetchClearPreview() }, [showClearDialog, fetchClearPreview])

  const handleClearDirectFallback = async () => {
    let query = supabase.from('exam_attempts').select('id').limit(1000)
    if (clearBeforeDate) query = query.lt('created_at', new Date(clearBeforeDate).toISOString())
    const { data: toClear, error } = await query
    if (error) throw error
    if (!toClear || toClear.length === 0) { toast.info('No matching records to clear'); return }
    const ids = ((toClear as any[]) || []).map((r: any) => r.id)
    let archived = 0, deleted = 0

    if (clearAction === 'archive' || clearAction === 'archive_and_delete') {
      const { data: full } = await supabase.from('exam_attempts').select('*').in('id', ids)
      if (full && (full as any[]).length > 0) {
        try {
          const clean = (full as any[]).map(({ id, ...rest }: any) => ({ ...rest, original_attempt_id: id, archived_at: new Date().toISOString(), archived_term: clearTerm, archived_session: clearSession }))
          const { error: archErr } = await supabase.from('exam_attempts_archive').insert(clean)
          if (archErr) throw archErr
          archived = clean.length
        } catch {
          if (clearAction === 'archive') throw new Error('Archive table missing. Run the Step 3 SQL to create exam_attempts_archive.')
          toast.warning('Archive skipped (table missing) — proceeding to delete')
        }
      }
    }
    if (clearAction === 'delete' || clearAction === 'archive_and_delete') {
      for (let i = 0; i < ids.length; i += 100) {
        const chunk = ids.slice(i, i + 100)
        const { error: delErr } = await supabase.from('exam_attempts').delete().in('id', chunk)
        if (delErr) throw delErr
        deleted += chunk.length
      }
    }
    toast.success(`Done • Archived: ${archived} • Deleted: ${deleted}`, { duration: 6000 })
    setShowClearDialog(false); setClearConfirmText(''); await loadLiveData(true)
  }

  const handleClearTermRecords = async () => {
    if (clearConfirmText !== 'CLEAR') { toast.error('Please type CLEAR to confirm'); return }
    setIsClearing(true)
    try {
      try {
        const response = await fetch('/api/admin/monitor/clear-term', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: clearAction, term: clearTerm, session: clearSession, before_date: clearBeforeDate || null, confirmation: 'CLEAR_TERM_RECORDS' })
        })
        if (response.ok) {
          const data = await response.json()
          toast.success(`✅ ${data.message} • Archived: ${data.archived} • Deleted: ${data.deleted}`, { duration: 6000 })
          setShowClearDialog(false); setClearConfirmText(''); setClearBeforeDate('')
          await loadLiveData(true); return
        }
        if (response.status !== 404) {
          const data = await response.json().catch(() => ({} as any))
          throw new Error(data.error || 'Clearance failed')
        }
      } catch (apiErr: any) {
        if (apiErr?.message && !apiErr.message.includes('Failed to fetch') && !apiErr.message.includes('404') && !apiErr.message.includes('Not Found')) throw apiErr
      }
      await handleClearDirectFallback()
    } catch (error: any) {
      console.error('Clear error:', error)
      toast.error(error.message || 'Failed to clear term records')
    } finally { setIsClearing(false) }
  }

  if (!isMounted || loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] gap-4 bg-slate-50 dark:bg-slate-950">
        <motion.div animate={{ rotate: 360 }} transition={{ duration: 2, repeat: Infinity, ease: 'linear' }}>
          <MonitorPlay className="h-12 w-12 text-red-500 dark:text-red-400" />
        </motion.div>
        <p className="text-slate-500 dark:text-slate-400 font-medium">Connecting to CBT live stream…</p>
      </div>
    )
  }

  return (
    <div className="space-y-3 sm:space-y-4 bg-slate-50 dark:bg-slate-950 min-h-screen p-4 sm:p-6">
      {errorMessage && (
        <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/50 rounded-xl flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="text-xs text-amber-800 dark:text-amber-300">
            <p className="font-semibold">Monitor could not fully load</p>
            <p className="mt-0.5">{errorMessage}</p>
            <p className="mt-1 opacity-70">Backing off to avoid retry storms. Retry when ready.</p>
          </div>
          <Button size="sm" variant="outline" onClick={() => { backoffRef.current = 0; loadLiveData(false) }} className="ml-auto text-xs h-7">
            Retry Now
          </Button>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-800 dark:text-white flex items-center gap-2">
            <MonitorPlay className="h-5 w-5 text-red-500 dark:text-red-400" />
            Live CBT Monitor
            {realtimeStatus === 'live' ? (
              <Badge className="bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border-0 text-[10px]"><Wifi className="h-3 w-3 mr-1" />Realtime</Badge>
            ) : realtimeStatus === 'connecting' ? (
              <Badge className="bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border-0 text-[10px]"><Loader2 className="h-3 w-3 mr-1 animate-spin" />Connecting</Badge>
            ) : (
              <Badge className="bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-0 text-[10px]"><WifiOff className="h-3 w-3 mr-1" />Polling only</Badge>
            )}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            <span className="font-semibold text-emerald-600 dark:text-emerald-400">{stats.active} writing now</span> • {stats.total} tracked • {stats.violations} flagged • {examSessions.length} sessions
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Button variant={autoRefresh ? 'default' : 'outline'} size="sm" onClick={() => setAutoRefresh(!autoRefresh)}
            className={cn('h-8 text-xs', autoRefresh ? 'bg-red-600 hover:bg-red-700' : 'dark:bg-slate-800 dark:border-slate-700 dark:text-slate-300')}>
            {autoRefresh ? <Zap className="h-3.5 w-3.5 mr-1 animate-pulse" /> : <ZapOff className="h-3.5 w-3.5 mr-1" />}
            Live {autoRefresh ? 'ON' : 'OFF'}
          </Button>
          <Button variant="outline" size="sm" onClick={() => loadLiveData(false)} className="h-8 text-xs dark:bg-slate-800 dark:border-slate-700 dark:text-slate-300">
            <RefreshCw className="h-3.5 w-3.5 mr-1" />Refresh
          </Button>
          <Button variant="outline" size="sm" onClick={handleExportCSV} className="h-8 text-xs dark:bg-slate-800 dark:border-slate-700 dark:text-slate-300">
            <FileDown className="h-3.5 w-3.5 mr-1" />Export
          </Button>
          <Button variant="outline" size="sm" onClick={() => setShowClearDialog(true)}
            className="h-8 text-xs border-red-300 dark:border-red-900/50 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30">
            <Archive className="h-3.5 w-3.5 mr-1" />Clear Term Records
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
        {[
          { label: 'Writing Now', value: stats.active, color: 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 border-emerald-100 dark:border-emerald-900/50' },
          { label: 'Tracked', value: stats.total, color: 'bg-slate-50 dark:bg-slate-800/50 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700' },
          { label: 'Completed', value: stats.completed, color: 'bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-400 border-blue-100 dark:border-blue-900/50' },
          { label: 'Auto-Sub', value: stats.autoSubmitted, color: 'bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-400 border-red-100 dark:border-red-900/50' },
          { label: 'Flagged', value: stats.violations, color: 'bg-orange-50 dark:bg-orange-950/30 text-orange-700 dark:text-orange-400 border-orange-100 dark:border-orange-900/50' },
          { label: 'Avg Score', value: `${stats.avgScore}%`, color: 'bg-purple-50 dark:bg-purple-950/30 text-purple-700 dark:text-purple-400 border-purple-100 dark:border-purple-900/50' },
        ].map((s, i) => (
          <div key={i} className={cn('rounded-lg p-2.5 text-center border', s.color)}>
            <p className="text-[9px] uppercase opacity-70">{s.label}</p>
            <p className="text-base font-bold">{s.value}</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 dark:text-slate-500" />
          <Input placeholder="Search student, VIN, subject, exam…" value={searchQuery} onChange={e => setSearchQuery(e.target.value)} className="pl-8 h-8 text-xs bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white" />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="h-8 text-xs w-full sm:w-[140px] bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"><SelectValue placeholder="Status" /></SelectTrigger>
          <SelectContent className="bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700">
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="in_progress">Active</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
            <SelectItem value="submitted">Submitted</SelectItem>
            <SelectItem value="graded">Graded</SelectItem>
            <SelectItem value="pending_theory">Pending Theory</SelectItem>
            <SelectItem value="auto_submitted">Auto-Submitted</SelectItem>
          </SelectContent>
        </Select>
        <Select value={classFilter} onValueChange={setClassFilter}>
          <SelectTrigger className="h-8 text-xs w-full sm:w-[120px] bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"><SelectValue placeholder="Class" /></SelectTrigger>
          <SelectContent className="bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700">
            <SelectItem value="all">All Classes</SelectItem>
            {allClasses.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={examFilter} onValueChange={setExamFilter}>
          <SelectTrigger className="h-8 text-xs w-full sm:w-[180px] bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"><SelectValue placeholder="Exam" /></SelectTrigger>
          <SelectContent className="bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700">
            <SelectItem value="all">All Exams</SelectItem>
            {allExams.map(([id, label]) => <SelectItem key={id} value={id}>{String(label).slice(0, 40)}</SelectItem>)}
          </SelectContent>
        </Select>
        <Button variant={showViolationsOnly ? 'default' : 'outline'} size="sm" onClick={() => setShowViolationsOnly(!showViolationsOnly)}
          className={cn('h-8 text-xs', showViolationsOnly ? 'bg-orange-600 hover:bg-orange-700' : 'dark:bg-slate-800 dark:border-slate-700 dark:text-slate-300')}>
          <AlertTriangle className="h-3.5 w-3.5 mr-1" />Flagged Only
        </Button>
      </div>

      {/* Table + Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        <Card className="lg:col-span-2 border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden bg-white dark:bg-slate-900">
          <CardContent className="p-0">
            {filteredStudents.length === 0 ? (
              <div className="text-center py-12">
                <Shield className="h-10 w-10 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
                <p className="text-slate-500 dark:text-slate-400 text-sm">No students found</p>
                <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">No one is currently writing, or filters are too strict</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800">
                      <th className="text-left p-2 font-semibold text-slate-600 dark:text-slate-400">Student</th>
                      <th className="text-left p-2 font-semibold text-slate-600 dark:text-slate-400">Exam</th>
                      <th className="text-center p-2 font-semibold text-slate-600 dark:text-slate-400">Progress</th>
                      <th className="text-center p-2 font-semibold text-slate-600 dark:text-slate-400">Time Left</th>
                      <th className="text-center p-2 font-semibold text-slate-600 dark:text-slate-400">Violations</th>
                      <th className="text-center p-2 font-semibold text-slate-600 dark:text-slate-400">Status</th>
                      <th className="text-center p-2 font-semibold text-slate-600 dark:text-slate-400">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredStudents.map(s => {
                      const violation = getViolationLevel(s)
                      const progressPct = s.total_questions > 0 ? Math.round((s.current_question / s.total_questions) * 100) : 0
                      const idle = isIdle(s.last_activity, s.status)
                      return (
                        <tr key={s.id} className={cn('border-b border-slate-100 dark:border-slate-800 hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors',
                          s.status === 'in_progress' && 'bg-emerald-50/20 dark:bg-emerald-950/10',
                          s.is_auto_submitted && 'bg-red-50/30 dark:bg-red-950/10')}>
                          <td className="p-2">
                            <div className="flex items-center gap-2">
                              <div className={cn('h-2 w-2 rounded-full shrink-0', violation.color)} title={violation.text} />
                              <div className="min-w-0">
                                <p className="font-medium text-slate-800 dark:text-slate-100 truncate max-w-[140px]">{s.student_name}</p>
                                <p className="text-[10px] text-slate-400 dark:text-slate-500">{s.student_class} • {s.vin_id}</p>
                                {idle && <p className="text-[9px] text-amber-600 dark:text-amber-400 font-medium">● idle &gt;2m</p>}
                              </div>
                            </div>
                          </td>
                          <td className="p-2">
                            <p className="font-medium text-slate-700 dark:text-slate-200">{s.exam_subject}</p>
                            <p className="text-[10px] text-slate-400 dark:text-slate-500 truncate max-w-[130px]">{s.exam_title}</p>
                          </td>
                          <td className="p-2 text-center">
                            <span className="font-mono text-xs text-slate-700 dark:text-slate-300">{s.current_question}/{s.total_questions}</span>
                            <div className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-1 mt-1 min-w-[60px]">
                              <div className="bg-blue-500 h-1 rounded-full transition-all" style={{ width: `${progressPct}%` }} />
                            </div>
                          </td>
                          <td className="p-2 text-center">
                            <span className={cn('font-mono font-bold', s.time_remaining < 300 && s.status === 'in_progress' ? 'text-red-600 dark:text-red-400 animate-pulse' : 'text-slate-600 dark:text-slate-300')}>
                              {s.status === 'in_progress' ? formatTime(s.time_remaining) : '—'}
                            </span>
                          </td>
                          <td className="p-2 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              {s.tab_switches > 0 && <span className="flex items-center gap-0.5 text-red-600 dark:text-red-400 font-bold" title="Tab switches"><MousePointer className="h-3 w-3" />{s.tab_switches}</span>}
                              {s.fullscreen_exits > 0 && <span className="flex items-center gap-0.5 text-orange-600 dark:text-orange-400 font-bold" title="Fullscreen exits"><Minimize2 className="h-3 w-3" />{s.fullscreen_exits}</span>}
                              {s.warnings > 0 && <span className="flex items-center gap-0.5 text-amber-600 dark:text-amber-400 font-bold" title="Warnings"><AlertTriangle className="h-3 w-3" />{s.warnings}</span>}
                              {s.tab_switches === 0 && s.fullscreen_exits === 0 && s.warnings === 0 && <Shield className="h-3 w-3 text-emerald-400 dark:text-emerald-500" />}
                            </div>
                          </td>
                          <td className="p-2 text-center">{getStatusBadge(s.status)}</td>
                          <td className="p-2 text-center">
                            <div className="flex items-center justify-center gap-0.5">
                              <Button variant="ghost" size="icon" className="h-7 w-7 text-slate-500 dark:text-slate-400" title="View details" onClick={() => { setSelectedStudent(s); setShowDetailDialog(true) }}>
                                <Eye className="h-3.5 w-3.5" />
                              </Button>
                              {(s.tab_switches > 0 || s.fullscreen_exits > 0 || s.warnings > 0) && (
                                <Button variant="ghost" size="icon" className="h-7 w-7 text-blue-600 dark:text-blue-400" title="Clear violations" onClick={() => handleResetViolations(s.id)}>
                                  <RotateCcw className="h-3.5 w-3.5" />
                                </Button>
                              )}
                              {s.status === 'in_progress' && (
                                <>
                                  <Button variant="ghost" size="icon" className="h-7 w-7 text-purple-600 dark:text-purple-400" title="+10 min" onClick={() => handleExtendTime(s, 10)}>
                                    <Timer className="h-3.5 w-3.5" />
                                  </Button>
                                  <Button variant="ghost" size="icon" className="h-7 w-7 text-red-600 dark:text-red-400" title="Force end" onClick={() => handleEndExam(s.id, s.student_name)}>
                                    <StopCircle className="h-3.5 w-3.5" />
                                  </Button>
                                </>
                              )}
                              {s.status !== 'in_progress' && (
                                <Button variant="ghost" size="icon" className="h-7 w-7 text-slate-400 hover:text-red-600" title="Delete (allow retake)" onClick={() => handleAllowRetake(s.id, s.student_name)}>
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              )}
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Violation Feed */}
        <Card className="border border-slate-200 dark:border-slate-800 shadow-sm bg-white dark:bg-slate-900">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2 text-slate-800 dark:text-white">
              <AlertTriangle className="h-4 w-4 text-red-500 dark:text-red-400" />
              Live Violation Feed
              <Badge className="ml-auto bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-0 text-[10px]">{violationEvents.length}</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0 max-h-[500px] overflow-y-auto">
            {violationEvents.length === 0 ? (
              <div className="text-center py-8">
                <Shield className="h-8 w-8 text-emerald-300 dark:text-emerald-500/50 mx-auto mb-2" />
                <p className="text-xs text-slate-400 dark:text-slate-500">No violations detected</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {violationEvents.map(v => (
                  <div key={v.id} className="p-3 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                    <div className="flex items-start gap-2">
                      {v.violation_type === 'auto_submitted' ? <XCircle className="h-4 w-4 text-red-500 mt-0.5 shrink-0" />
                        : v.violation_type === 'tab_switch' ? <MousePointer className="h-4 w-4 text-orange-500 mt-0.5 shrink-0" />
                        : <AlertTriangle className="h-4 w-4 text-amber-500 mt-0.5 shrink-0" />}
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-slate-700 dark:text-slate-200">{v.student_name}</p>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">{v.exam_title}</p>
                        <p className="text-[10px] text-slate-600 dark:text-slate-300 mt-0.5">{v.details}</p>
                        <p className="text-[9px] text-slate-400 dark:text-slate-500 mt-0.5">{formatClock(v.created_at)}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Sessions */}
      {examSessions.length > 0 && (
        <Card className="border border-slate-200 dark:border-slate-800 shadow-sm bg-white dark:bg-slate-900">
          <CardHeader className="pb-2"><CardTitle className="text-sm text-slate-800 dark:text-white">Active Exam Sessions</CardTitle></CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800">
                    <th className="text-left p-2 font-semibold text-slate-600 dark:text-slate-400">Exam</th>
                    <th className="text-center p-2 font-semibold text-slate-600 dark:text-slate-400">Tracked</th>
                    <th className="text-center p-2 font-semibold text-slate-600 dark:text-slate-400">Active</th>
                    <th className="text-center p-2 font-semibold text-slate-600 dark:text-slate-400">Completed</th>
                    <th className="text-center p-2 font-semibold text-slate-600 dark:text-slate-400">Auto-Sub</th>
                    <th className="text-center p-2 font-semibold text-slate-600 dark:text-slate-400">Avg Score</th>
                  </tr>
                </thead>
                <tbody>
                  {examSessions.map(session => (
                    <tr key={session.exam_id} className="border-b border-slate-100 dark:border-slate-800 hover:bg-slate-50/50 dark:hover:bg-slate-800/40 cursor-pointer" onClick={() => setExamFilter(session.exam_id)}>
                      <td className="p-2">
                        <p className="font-medium text-slate-700 dark:text-slate-200">{session.exam_subject}</p>
                        <p className="text-[10px] text-slate-400 dark:text-slate-500 truncate max-w-[200px]">{session.exam_title}</p>
                      </td>
                      <td className="p-2 text-center font-bold text-slate-700 dark:text-slate-300">{session.student_count}</td>
                      <td className="p-2 text-center"><Badge className="bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 text-[10px] border-0">{session.active_count} active</Badge></td>
                      <td className="p-2 text-center text-slate-700 dark:text-slate-300">{session.completed_count}</td>
                      <td className="p-2 text-center">{session.auto_submitted_count > 0 ? <Badge className="bg-red-100 dark:bg-red-950/40 text-red-700 dark:text-red-400 text-[10px] border-0">{session.auto_submitted_count}</Badge> : <span className="text-slate-300 dark:text-slate-600">0</span>}</td>
                      <td className="p-2 text-center font-bold text-slate-700 dark:text-slate-200">{session.avg_score}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Clear Term Dialog */}
      <Dialog open={showClearDialog} onOpenChange={open => { setShowClearDialog(open); if (!open) setClearConfirmText('') }}>
        <DialogContent className="sm:max-w-md max-h-[90vh] flex flex-col p-0 gap-0 overflow-hidden bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800">
          <div className="shrink-0 px-6 pt-6 pb-4 border-b border-slate-200 dark:border-slate-800">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-red-600 dark:text-red-400"><Archive className="h-5 w-5" />Clear Term Records</DialogTitle>
              <DialogDescription className="text-slate-500 dark:text-slate-400">Archive and/or delete previous term&apos;s exam records when a new term begins.</DialogDescription>
            </DialogHeader>
          </div>
          <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
            <div className="bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/50 rounded-lg p-3 text-xs text-blue-700 dark:text-blue-300 flex items-center justify-between">
              <span>Matching records:</span>
              <span className="font-bold text-sm">{loadingPreview ? '…' : clearPreviewCount ?? '—'}</span>
            </div>
            <div>
              <Label className="text-xs text-slate-600 dark:text-slate-400">Term Being Cleared</Label>
              <Select value={clearTerm} onValueChange={setClearTerm}>
                <SelectTrigger className="h-9 mt-1 bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"><SelectValue /></SelectTrigger>
                <SelectContent className="bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700">
                  {terms.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs text-slate-600 dark:text-slate-400">Academic Session</Label>
              <Input value={clearSession} onChange={e => setClearSession(e.target.value)} placeholder="e.g. 2024/2025" className="h-9 mt-1 bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white" />
            </div>
            <div>
              <Label className="text-xs text-slate-600 dark:text-slate-400">Clear Records Before (Optional)</Label>
              <Input type="date" value={clearBeforeDate} onChange={e => setClearBeforeDate(e.target.value)} className="h-9 mt-1 bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white" />
              <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-1">Leave empty to clear ALL exam attempt records</p>
            </div>
            <div>
              <Label className="text-xs text-slate-600 dark:text-slate-400">Action</Label>
              <Select value={clearAction} onValueChange={(v: any) => setClearAction(v)}>
                <SelectTrigger className="h-9 mt-1 bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"><SelectValue /></SelectTrigger>
                <SelectContent className="bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700">
                  <SelectItem value="archive">Archive Only (keep original)</SelectItem>
                  <SelectItem value="archive_and_delete">Archive &amp; Delete (recommended)</SelectItem>
                  <SelectItem value="delete">Delete Only (permanent!)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 rounded-lg p-3">
              <div className="flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                <div className="text-xs text-red-700 dark:text-red-300">
                  <p className="font-semibold">This action cannot be undone!</p>
                  <p className="mt-1">{loadingPreview ? 'Counting…' : `${clearPreviewCount ?? 0} record(s)`} {clearBeforeDate ? `before ${clearBeforeDate}` : '(ALL time)'} will be processed. {clearAction !== 'archive' && 'Deleted records cannot be recovered.'}</p>
                </div>
              </div>
            </div>
            <div>
              <Label className="text-xs text-slate-600 dark:text-slate-400">Type <span className="font-mono font-bold text-red-600 dark:text-red-400">CLEAR</span> to confirm</Label>
              <Input value={clearConfirmText} onChange={e => setClearConfirmText(e.target.value)} placeholder="CLEAR" className="h-9 mt-1 font-mono bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white" />
            </div>
          </div>
          <div className="shrink-0 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-6 py-4 flex justify-end gap-2">
            <Button variant="outline" onClick={() => { setShowClearDialog(false); setClearConfirmText('') }} className="h-9 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300" disabled={isClearing}>Cancel</Button>
            <Button variant="destructive" onClick={handleClearTermRecords} disabled={isClearing || clearConfirmText !== 'CLEAR'} className="h-9">
              {isClearing ? <><Loader2 className="h-4 w-4 animate-spin mr-2" />Processing…</> : <><Archive className="h-4 w-4 mr-2" />Clear Records</>}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Student Detail */}
      <Dialog open={showDetailDialog} onOpenChange={setShowDetailDialog}>
        <DialogContent className="max-w-lg bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-slate-900 dark:text-white">
              {selectedStudent?.status === 'in_progress' ? <Activity className="h-5 w-5 text-emerald-500" />
                : selectedStudent?.is_auto_submitted ? <XCircle className="h-5 w-5 text-red-500" />
                : <CheckCircle2 className="h-5 w-5 text-blue-500" />}
              Student Details
              {selectedStudent && isIdle(selectedStudent.last_activity, selectedStudent.status) && (
                <Badge className="bg-amber-100 text-amber-700 border-0 text-[10px] ml-2">Idle &gt;2m</Badge>
              )}
            </DialogTitle>
          </DialogHeader>
          {selectedStudent && (
            <div className="space-y-3 py-2">
              <div className="bg-slate-50 dark:bg-slate-800/50 rounded-lg p-3 space-y-1.5 text-sm">
                <div className="flex justify-between"><span className="text-slate-500 dark:text-slate-400">Name:</span><span className="font-medium text-slate-900 dark:text-white">{selectedStudent.student_name}</span></div>
                <div className="flex justify-between"><span className="text-slate-500 dark:text-slate-400">VIN:</span><span className="font-mono text-slate-700 dark:text-slate-300">{selectedStudent.vin_id}</span></div>
                <div className="flex justify-between"><span className="text-slate-500 dark:text-slate-400">Email:</span><span className="text-xs text-slate-700 dark:text-slate-300">{selectedStudent.student_email}</span></div>
                <div className="flex justify-between"><span className="text-slate-500 dark:text-slate-400">Class:</span><span className="text-slate-700 dark:text-slate-300">{selectedStudent.student_class}</span></div>
                <div className="flex justify-between"><span className="text-slate-500 dark:text-slate-400">Exam:</span><span className="text-slate-700 dark:text-slate-300 text-right max-w-[220px] truncate">{selectedStudent.exam_title}</span></div>
                <div className="flex justify-between"><span className="text-slate-500 dark:text-slate-400">Subject:</span><span className="text-slate-700 dark:text-slate-300">{selectedStudent.exam_subject}</span></div>
                <div className="flex justify-between items-center"><span className="text-slate-500 dark:text-slate-400">Status:</span>{getStatusBadge(selectedStudent.status)}</div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="bg-blue-50 dark:bg-blue-950/30 rounded-lg p-2 text-center">
                  <p className="text-[10px] text-blue-600 dark:text-blue-400">Progress</p>
                  <p className="font-bold text-blue-700 dark:text-blue-300">{selectedStudent.current_question}/{selectedStudent.total_questions}</p>
                </div>
                <div className="bg-purple-50 dark:bg-purple-950/30 rounded-lg p-2 text-center">
                  <p className="text-[10px] text-purple-600 dark:text-purple-400">Score</p>
                  <p className="font-bold text-purple-700 dark:text-purple-300">{selectedStudent.percentage}%</p>
                </div>
                <div className={cn('rounded-lg p-2 text-center', selectedStudent.time_remaining < 300 && selectedStudent.status === 'in_progress' ? 'bg-red-50 dark:bg-red-950/30' : 'bg-emerald-50 dark:bg-emerald-950/30')}>
                  <p className={cn('text-[10px]', selectedStudent.time_remaining < 300 && selectedStudent.status === 'in_progress' ? 'text-red-600 dark:text-red-400' : 'text-emerald-600 dark:text-emerald-400')}>Time Left</p>
                  <p className={cn('font-bold font-mono', selectedStudent.time_remaining < 300 && selectedStudent.status === 'in_progress' ? 'text-red-700 dark:text-red-300' : 'text-emerald-700 dark:text-emerald-300')}>
                    {selectedStudent.status === 'in_progress' ? formatTime(selectedStudent.time_remaining) : '—'}
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {[
                  { label: 'Tab Switches', value: selectedStudent.tab_switches, color: 'red' },
                  { label: 'FS Exits', value: selectedStudent.fullscreen_exits, color: 'orange' },
                  { label: 'Warnings', value: selectedStudent.warnings, color: 'amber' },
                  { label: 'Unloads', value: selectedStudent.unload_count, color: 'purple' },
                ].map((v, i) => (
                  <div key={i} className={cn('rounded-lg p-2 text-center',
                    v.color === 'red' ? 'bg-red-50 dark:bg-red-950/30' : v.color === 'orange' ? 'bg-orange-50 dark:bg-orange-950/30' : v.color === 'amber' ? 'bg-amber-50 dark:bg-amber-950/30' : 'bg-purple-50 dark:bg-purple-950/30')}>
                    <p className={cn('text-[9px]', v.color === 'red' ? 'text-red-600 dark:text-red-400' : v.color === 'orange' ? 'text-orange-600 dark:text-orange-400' : v.color === 'amber' ? 'text-amber-600 dark:text-amber-400' : 'text-purple-600 dark:text-purple-400')}>{v.label}</p>
                    <p className={cn('text-lg font-bold', v.color === 'red' ? 'text-red-700 dark:text-red-300' : v.color === 'orange' ? 'text-orange-700 dark:text-orange-300' : v.color === 'amber' ? 'text-amber-700 dark:text-amber-300' : 'text-purple-700 dark:text-purple-300')}>{v.value}</p>
                  </div>
                ))}
              </div>
              {selectedStudent.is_auto_submitted && (
                <div className="bg-red-100 dark:bg-red-950/40 rounded-lg p-2 text-xs text-red-700 dark:text-red-300">
                  <strong>Auto-Submitted:</strong> {selectedStudent.auto_submit_reason}
                </div>
              )}
              <div className="text-[10px] text-slate-400 dark:text-slate-500 space-y-0.5">
                <p>Started: {formatClock(selectedStudent.started_at)}</p>
                <p>Last Activity: {formatClock(selectedStudent.last_activity)}</p>
                <p>Time Spent: {formatTime(selectedStudent.time_spent)}</p>
                {selectedStudent.ip_address && <p>IP: {selectedStudent.ip_address}</p>}
                {selectedStudent.device_info && <p>Device: {selectedStudent.device_info}</p>}
                {selectedStudent.browser_info && <p>Browser: {selectedStudent.browser_info}</p>}
              </div>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <Button variant="outline" size="sm" onClick={() => handleResetViolations(selectedStudent.id)}>
                  <RotateCcw className="h-4 w-4 mr-2" />Clear Violations
                </Button>
                {selectedStudent.status === 'in_progress' ? (
                  <>
                    <Button variant="outline" size="sm" onClick={() => handleExtendTime(selectedStudent, 10)}>
                      <Timer className="h-4 w-4 mr-2" />+10 Min
                    </Button>
                    <Button variant="destructive" size="sm" className="col-span-2" onClick={() => { handleEndExam(selectedStudent.id, selectedStudent.student_name); setShowDetailDialog(false) }}>
                      <StopCircle className="h-4 w-4 mr-2" />Force End Exam
                    </Button>
                  </>
                ) : (
                  <Button variant="outline" size="sm" className="text-red-600 border-red-200" onClick={() => handleAllowRetake(selectedStudent.id, selectedStudent.student_name)}>
                    <Trash2 className="h-4 w-4 mr-2" />Delete (Allow Retake)
                  </Button>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}