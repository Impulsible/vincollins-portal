'use client'

import React, { useState, useEffect, useCallback, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import { Header } from '@/components/layout/header'
import { StudentSidebar } from '@/components/student/StudentSidebar'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { TooltipProvider } from '@/components/ui/tooltip'
import { toast } from 'sonner'
import { motion, AnimatePresence } from 'framer-motion'
import { cn } from '@/lib/utils'
import { getFirstName, getDisplayName } from '@/lib/get-display-name'
import { isAssignmentForStudent } from '@/lib/assignment-matching'
import {
  Loader2,
  FileText,
  Search,
  Calendar,
  Clock,
  Download,
  Eye,
  ChevronRight,
  BookOpen,
  User,
  Home,
  CheckCircle2,
  AlertCircle,
  Upload,
  Paperclip,
  X,
  Award,
  Inbox,
  Image as ImageIcon,
  Video,
  Volume2,
  RefreshCw,
  Sparkles,
  FileCheck2,
  FileSpreadsheet,
  FileCode,
  FilterX,
} from 'lucide-react'
import { format, isPast, differenceInDays } from 'date-fns'

// ============================================================================
// Types
// ============================================================================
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

interface AssignmentSubmission {
  id: string
  file_url: string
  file_name: string
  submitted_at: string
  score?: number
  feedback?: string
  status: string
}

interface Assignment {
  id: string
  title: string
  subject: string
  class?: string
  classes?: string[]
  description: string
  instructions?: string
  due_date: string
  total_marks: number
  attachment_urls?: string[]
  attachment_names?: string[]
  file_count?: number
  teacher_name?: string
  created_by?: string
  status: string
  created_at: string
  submission?: AssignmentSubmission
}

interface ParsedAttachment {
  url: string
  name: string
  extension: string
}

// ============================================================================
// File Helpers
// ============================================================================
function parseStringArray(input: unknown): string[] {
  if (!input) return []
  if (Array.isArray(input)) return input.map((u) => String(u || '').trim()).filter(Boolean)
  if (typeof input === 'string') {
    const trimmed = input.trim()
    if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
      try {
        const parsed = JSON.parse(trimmed)
        if (Array.isArray(parsed)) return parsed.map((u) => String(u || '').trim()).filter(Boolean)
      } catch {}
    }
    if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
      return trimmed
        .slice(1, -1)
        .split(',')
        .map((s) => s.trim().replace(/^"|"$/g, ''))
        .filter(Boolean)
    }
    return [trimmed]
  }
  return []
}

function parseAttachments(assignment: Assignment): ParsedAttachment[] {
  if (!assignment) return []
  const urls = parseStringArray(assignment.attachment_urls)
  const names = parseStringArray(assignment.attachment_names)
  return urls.map((url, index) => {
    let name = names[index]
    if (!name) {
      try {
        const decoded = decodeURIComponent(url)
        const parts = decoded.split('/')
        name = parts[parts.length - 1]?.replace(/^\d+_/, '') || `Attachment ${index + 1}`
      } catch {
        name = `Attachment ${index + 1}`
      }
    }
    const extension = name.split('.').pop()?.toLowerCase() || ''
    return { url, name, extension }
  })
}

function getFileIcon(extension: string) {
  switch (extension) {
    case 'pdf':
      return <FileText className="h-4 w-4 text-rose-500 shrink-0" />
    case 'doc':
    case 'docx':
    case 'txt':
      return <FileText className="h-4 w-4 text-blue-500 shrink-0" />
    case 'xls':
    case 'xlsx':
    case 'csv':
      return <FileSpreadsheet className="h-4 w-4 text-emerald-500 shrink-0" />
    case 'jpg':
    case 'jpeg':
    case 'png':
    case 'webp':
      return <ImageIcon className="h-4 w-4 text-amber-500 shrink-0" />
    default:
      return <Paperclip className="h-4 w-4 text-slate-400 shrink-0" />
  }
}

// ============================================================================
// File Preview Modal
// ============================================================================
function FilePreviewModal({
  fileUrl,
  fileName,
  onClose,
}: {
  fileUrl: string
  fileName: string
  onClose: () => void
}) {
  const [textContent, setTextContent] = useState<string>('')
  const [loadingText, setLoadingText] = useState(false)
  const [textError, setTextError] = useState<string | null>(null)
  const ext = fileName.split('.').pop()?.toLowerCase() || ''
  const isImage = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'svg'].includes(ext)
  const isPdf = ext === 'pdf'
  const isVideo = ['mp4', 'webm', 'mov'].includes(ext)
  const isAudio = ['mp3', 'wav', 'ogg', 'm4a'].includes(ext)
  const isOffice = ['doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx'].includes(ext)
  const isCodeOrText = ['txt', 'md', 'json', 'csv', 'html', 'css', 'js', 'ts'].includes(ext)

  useEffect(() => {
    if (isCodeOrText) {
      setLoadingText(true)
      setTextError(null)
      fetch(fileUrl)
        .then((res) => {
          if (!res.ok) throw new Error('Failed to load text')
          return res.text()
        })
        .then((txt) => {
          setTextContent(txt.length > 50000 ? txt.substring(0, 50000) + '\n\n... (file truncated)' : txt)
        })
        .catch(() => setTextError('Could not load text content'))
        .finally(() => setLoadingText(false))
    }
  }, [fileUrl, isCodeOrText])

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="max-w-[95vw] sm:max-w-2xl md:max-w-4xl max-h-[90vh] overflow-hidden rounded-3xl p-0 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl">
        <DialogHeader className="p-4 pr-12 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/90 flex flex-row items-center justify-between space-y-0">
          <div className="flex items-center gap-2 min-w-0 pr-2">
            <DialogTitle className="text-sm font-bold truncate text-slate-900 dark:text-white">
              {fileName}
            </DialogTitle>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => window.open(fileUrl, '_blank')}
            className="h-8 text-xs border-slate-200 dark:border-slate-700 px-3 gap-1.5 rounded-xl cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden xs:inline">Download</span>
          </Button>
        </DialogHeader>

        <div className="p-3 sm:p-4 overflow-auto max-h-[calc(90vh-70px)] bg-slate-100 dark:bg-slate-950 flex items-center justify-center min-h-[260px] sm:min-h-[420px]">
          {isImage && (
            <img src={fileUrl} alt={fileName} className="max-w-full max-h-[68vh] object-contain rounded-xl shadow-sm" />
          )}
          {isPdf && (
            <iframe src={`${fileUrl}#toolbar=0`} className="w-full h-[68vh] rounded-xl border border-slate-200 dark:border-slate-800 bg-white" title={fileName} />
          )}
          {isVideo && (
            <video controls className="w-full max-h-[68vh] rounded-xl bg-black">
              <source src={fileUrl} />
            </video>
          )}
          {isAudio && (
            <div className="p-6 text-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 w-full max-w-sm">
              <Volume2 className="h-10 w-10 text-purple-500 mx-auto mb-2" />
              <p className="text-xs font-semibold mb-4 truncate">{fileName}</p>
              <audio controls className="w-full"><source src={fileUrl} /></audio>
            </div>
          )}
          {isCodeOrText && (
            <div className="w-full">
              {loadingText ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="h-6 w-6 animate-spin text-emerald-600 mr-2" />
                  <span className="text-xs text-slate-400">Loading...</span>
                </div>
              ) : textError ? (
                <div className="text-center py-12 text-rose-500 text-xs">{textError}</div>
              ) : (
                <pre className="p-4 text-xs font-mono bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 rounded-xl border border-slate-200 dark:border-slate-800 overflow-auto max-h-[58vh] whitespace-pre-wrap">
                  {textContent}
                </pre>
              )}
            </div>
          )}
          {isOffice && (
            <iframe src={`https://docs.google.com/viewer?url=${encodeURIComponent(fileUrl)}&embedded=true`} className="w-full h-[68vh] rounded-xl border border-slate-200 dark:border-slate-800 bg-white" title={fileName} />
          )}
          {!isImage && !isPdf && !isVideo && !isAudio && !isCodeOrText && !isOffice && (
            <div className="text-center py-10 px-4">
              <FileText className="h-10 w-10 text-slate-400 mx-auto mb-2" />
              <p className="text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-300">
                Preview not supported for this file type
              </p>
              <Button onClick={() => window.open(fileUrl, '_blank')} className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs h-9 rounded-xl mt-3 cursor-pointer">
                <Download className="h-3.5 w-3.5 mr-1.5" />
                Download to View
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

// ============================================================================
// Main Page Component
// ============================================================================
export default function StudentAssignmentsPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [profile, setProfile] = useState<StudentProfile | null>(null)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)

  // Filters & State
  const [activeTab, setActiveTab] = useState<'all' | 'pending' | 'submitted' | 'graded' | 'overdue'>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [subjectFilter, setSubjectFilter] = useState<string>('all')
  const [sortBy, setSortBy] = useState<'due-asc' | 'due-desc' | 'points-desc' | 'created-desc'>('due-asc')
  const [assignments, setAssignments] = useState<Assignment[]>([])
  const [availableSubjects, setAvailableSubjects] = useState<string[]>([])

  // Modal Dialogs
  const [previewFile, setPreviewFile] = useState<{ url: string; name: string } | null>(null)
  const [selectedAssignment, setSelectedAssignment] = useState<Assignment | null>(null)
  const [showDetailsDialog, setShowDetailsDialog] = useState(false)
  const [showSubmitDialog, setShowSubmitDialog] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)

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

  const loadData = useCallback(async () => {
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession()
      if (!session) {
        router.push('/portal')
        return
      }

      // 1. Fetch Student Profile
      const { data: profileData, error: pErr } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', session.user.id)
        .maybeSingle()
      if (pErr) throw pErr
      if (!profileData || profileData.role !== 'student') {
        toast.error('Access restricted to student accounts')
        router.push('/portal')
        return
      }

      const { data: userData } = await supabase
        .from('users')
        .select('vin_id')
        .eq('id', profileData.id)
        .maybeSingle()

      const studentClass = profileData.class || ''
      const sProfile: StudentProfile = {
        id: profileData.id,
        full_name: profileData.full_name || 'Student',
        first_name: profileData.first_name || null,
        last_name: profileData.last_name || null,
        display_name: profileData.display_name || null,
        email: profileData.email,
        class: studentClass || 'Unassigned',
        department: profileData.department || 'General',
        vin_id: userData?.vin_id,
        photo_url: profileData.photo_url,
      }
      setProfile(sProfile)

      // 2. Fetch Assignments
      const { data: rawAssignments, error: aError } = await supabase
        .from('assignments')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100)
      if (aError) throw aError

      const targetedAssignments = (rawAssignments || []).filter((a: any) =>
        isAssignmentForStudent(a, studentClass)
      )
      const assignmentIds = targetedAssignments.map((a: any) => a.id)

      // 3. Fetch Submissions
      const submissionsMap = new Map<string, AssignmentSubmission>()
      if (assignmentIds.length > 0) {
        const { data: subData } = await supabase
          .from('assignment_submissions')
          .select('*')
          .eq('student_id', sProfile.id)
          .in('assignment_id', assignmentIds)
        subData?.forEach((s: any) => submissionsMap.set(s.assignment_id, s))
      }

      // 4. Resolve Teachers
      const teacherIds = Array.from(
        new Set(targetedAssignments.map((a: any) => a.created_by).filter(Boolean))
      )
      const teacherMap = new Map<string, string>()
      if (teacherIds.length > 0) {
        const { data: teachers } = await supabase
          .from('profiles')
          .select('id, full_name, display_name')
          .in('id', teacherIds)
        teachers?.forEach((t: any) => teacherMap.set(t.id, t.display_name || t.full_name))
      }

      // 5. Structure Processed Assignments
      const processed: Assignment[] = targetedAssignments.map((a: any) => {
        let attachmentUrls = parseStringArray(a.attachment_urls)
        if (attachmentUrls.length === 0 && a.file_url) attachmentUrls = [a.file_url]
        let attachmentNames = parseStringArray(a.attachment_names)
        if (attachmentNames.length === 0 && a.file_name) attachmentNames = [a.file_name]

        return {
          id: String(a.id),
          title: a.title,
          subject: a.subject || 'General',
          class: a.class,
          classes: Array.isArray(a.classes) ? a.classes : [],
          description: a.description || '',
          instructions: a.instructions || '',
          due_date: a.due_date,
          total_marks: a.total_points || a.total_marks || 100,
          attachment_urls: attachmentUrls,
          attachment_names: attachmentNames,
          file_count: a.file_count || attachmentUrls.length,
          teacher_name: a.created_by_name || teacherMap.get(a.created_by) || 'Instructor',
          created_by: a.created_by,
          status: a.status,
          created_at: a.created_at,
          submission: submissionsMap.get(String(a.id)),
        }
      })
      setAssignments(processed)
      const subjects = Array.from(new Set(processed.map((a) => a.subject).filter(Boolean)))
      setAvailableSubjects(subjects.sort())
    } catch (err: any) {
      console.error('Error loading assignments:', err)
      toast.error(err.message || 'Failed to load assignments')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [router])

  useEffect(() => {
    loadData()
  }, [loadData])

  const handleRefresh = async () => {
    setRefreshing(true)
    await loadData()
  }

  const stats = useMemo(() => {
    const total = assignments.length
    const pending = assignments.filter((a) => !a.submission && !isPast(new Date(a.due_date))).length
    const submitted = assignments.filter((a) => a.submission && a.submission.status !== 'graded').length
    const graded = assignments.filter((a) => a.submission?.status === 'graded').length
    const overdue = assignments.filter((a) => !a.submission && isPast(new Date(a.due_date))).length
    return { total, pending, submitted, graded, overdue }
  }, [assignments])

  const filteredAssignments = useMemo(() => {
    return assignments
      .filter((a) => {
        const isOverdue = !a.submission && isPast(new Date(a.due_date))
        const isGraded = a.submission?.status === 'graded'
        const isSubmitted = !!a.submission && !isGraded
        const isPending = !a.submission && !isOverdue

        if (activeTab === 'pending' && !isPending) return false
        if (activeTab === 'submitted' && !isSubmitted) return false
        if (activeTab === 'graded' && !isGraded) return false
        if (activeTab === 'overdue' && !isOverdue) return false

        if (subjectFilter !== 'all' && a.subject !== subjectFilter) return false
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase()
          return (
            a.title.toLowerCase().includes(q) ||
            a.subject.toLowerCase().includes(q) ||
            a.description.toLowerCase().includes(q) ||
            (a.teacher_name || '').toLowerCase().includes(q)
          )
        }
        return true
      })
      .sort((a, b) => {
        if (sortBy === 'due-asc') return new Date(a.due_date).getTime() - new Date(b.due_date).getTime()
        if (sortBy === 'due-desc') return new Date(b.due_date).getTime() - new Date(a.due_date).getTime()
        if (sortBy === 'points-desc') return Number(b.total_marks || 0) - Number(a.total_marks || 0)
        if (sortBy === 'created-desc') return new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        return 0
      })
  }, [assignments, activeTab, subjectFilter, searchQuery, sortBy])

  const handleLogout = async () => {
    await supabase.auth.signOut({ scope: 'local' })
    toast.success('Signed out')
    router.push('/portal')
  }

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      if (file.size > 20 * 1024 * 1024) {
        toast.error('File size exceeds the 20MB limit')
        return
      }
      setSelectedFile(file)
    }
  }

  const handleSubmitAssignment = async () => {
    if (!selectedAssignment || !selectedFile || !profile) return
    setSubmitting(true)
    try {
      const cleanFileName = selectedFile.name.replace(/[^a-zA-Z0-9.-]/g, '_')
      const filePath = `submissions/${selectedAssignment.id}/${profile.id}_${Date.now()}_${cleanFileName}`
      const { error: uploadError } = await supabase.storage
        .from('assignment-files')
        .upload(filePath, selectedFile, { upsert: true })
      if (uploadError) throw uploadError

      const { data: { publicUrl } } = supabase.storage.from('assignment-files').getPublicUrl(filePath)
      const nowIso = new Date().toISOString()
      const { error: dbError } = await supabase.from('assignment_submissions').insert({
        assignment_id: selectedAssignment.id,
        student_id: profile.id,
        student_name: profile.full_name,
        student_class: profile.class,
        file_url: publicUrl,
        file_name: selectedFile.name,
        submitted_at: nowIso,
        status: 'submitted',
      })
      if (dbError) throw dbError

      toast.success('Assignment submitted successfully!')
      setShowSubmitDialog(false)
      setSelectedFile(null)
      setSelectedAssignment(null)
      loadData()
    } catch (err: any) {
      console.error('Submission failed:', err)
      toast.error(err.message || 'Failed to submit assignment')
    } finally {
      setSubmitting(false)
    }
  }

  const getStatusBadge = (a: Assignment) => {
    if (a.submission?.status === 'graded') {
      return (
        <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
          <CheckCircle2 className="h-3 w-3" />
          <span>Graded</span>
        </span>
      )
    }
    if (a.submission) {
      return (
        <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
          <FileCheck2 className="h-3 w-3" />
          <span>Turned In</span>
        </span>
      )
    }
    if (isPast(new Date(a.due_date))) {
      return (
        <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
          <AlertCircle className="h-3 w-3" />
          <span>Overdue</span>
        </span>
      )
    }
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
        <Clock className="h-3 w-3" />
        <span>To Do</span>
      </span>
    )
  }

  const getDueLabel = (dueDateStr: string) => {
    const days = differenceInDays(new Date(dueDateStr), new Date())
    if (days < 0) return { label: 'Overdue', color: 'text-rose-500 dark:text-rose-400 font-bold' }
    if (days === 0) return { label: 'Due today', color: 'text-amber-500 dark:text-amber-400 font-bold' }
    if (days === 1) return { label: 'Due tomorrow', color: 'text-amber-500 dark:text-amber-400 font-semibold' }
    return { label: `${days}d left`, color: 'text-slate-500 dark:text-slate-400 font-medium' }
  }

  const isFiltering = searchQuery.trim() !== '' || subjectFilter !== 'all' || activeTab !== 'all'

  const handleResetFilters = () => {
    setSearchQuery('')
    setSubjectFilter('all')
    setActiveTab('all')
    setSortBy('due-asc')
  }

  if (loading && !refreshing) {
    return (
      <div className="min-h-screen bg-slate-900 flex flex-col">
        <Header onLogout={handleLogout} />
        <div className="flex-1 flex items-center justify-center p-4">
          <Loader2 className="h-8 w-8 animate-spin text-emerald-500 mx-auto" />
        </div>
      </div>
    )
  }

  return (
    <TooltipProvider delayDuration={150}>
      <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col transition-colors duration-300 overflow-x-hidden min-w-0 font-sans">
        <Header user={formatProfileForHeader(profile)} onLogout={handleLogout} />

        <div className="flex flex-1">
          <StudentSidebar
            profile={profile}
            onLogout={handleLogout}
            collapsed={sidebarCollapsed}
            onToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
            activeTab="assignments"
            setActiveTab={() => {}}
          />

          <div className={cn('flex-1 transition-all duration-300 min-w-0', sidebarCollapsed ? 'lg:ml-20' : 'lg:ml-72')}>
            <main className="min-h-[calc(100vh-64px)] pt-18 sm:pt-20 lg:pt-24 pb-28 sm:pb-20 px-3.5 sm:px-6 lg:px-8 max-w-5xl mx-auto space-y-4 sm:space-y-6">

              {/* Breadcrumb Navigation */}
              <div className="flex items-center gap-1.5 text-xs text-slate-400">
                <Link href="/student" className="hover:text-emerald-400 flex items-center gap-1 transition-colors">
                  <Home className="h-3.5 w-3.5" />
                  <span>Dashboard</span>
                </Link>
                <ChevronRight className="h-3 w-3 text-slate-600" />
                <span className="text-slate-200 font-semibold truncate">Assignments</span>
              </div>

              {/* ── KPI Scroll Tabs ── */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none -mx-1 px-1">
                {[
                  { id: 'all', label: 'All', count: stats.total },
                  { id: 'pending', label: 'To Do', count: stats.pending },
                  { id: 'submitted', label: 'Turned In', count: stats.submitted },
                  { id: 'graded', label: 'Graded', count: stats.graded },
                  { id: 'overdue', label: 'Overdue', count: stats.overdue },
                ].map((pill) => {
                  const isSelected = activeTab === pill.id
                  return (
                    <button
                      key={pill.id}
                      onClick={() => setActiveTab(pill.id as any)}
                      className={cn(
                        'flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-all border whitespace-nowrap shrink-0 active:scale-95 cursor-pointer',
                        isSelected
                          ? 'bg-white text-slate-900 border-white shadow-sm'
                          : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                      )}
                    >
                      <span>{pill.label}</span>
                      <span className={cn('px-1.5 py-0.2 rounded-full text-[10px] font-bold', isSelected ? 'bg-slate-200 text-slate-900' : 'bg-slate-800 text-slate-400')}>
                        {pill.count}
                      </span>
                    </button>
                  )
                })}
              </div>

              {/* ── Search & Filter Controls ── */}
              <div className="bg-slate-900/80 p-2.5 rounded-2xl border border-slate-800/80 shadow-xs flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                  <Input
                    placeholder="Search assignments..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-8.5 pr-8 h-9 text-xs bg-slate-950 border-slate-800 text-slate-200 placeholder:text-slate-500 w-full rounded-xl focus-visible:ring-1 focus-visible:ring-emerald-500"
                  />
                  {searchQuery && (
                    <button onClick={() => setSearchQuery('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 p-0.5">
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <Select value={subjectFilter} onValueChange={setSubjectFilter}>
                    <SelectTrigger className="flex-1 sm:w-[140px] h-9 text-xs bg-slate-950 border-slate-800 text-slate-200 rounded-xl">
                      <SelectValue placeholder="All Subjects" />
                    </SelectTrigger>
                    <SelectContent className="bg-slate-900 border-slate-800 text-slate-200">
                      <SelectItem value="all" className="text-xs">All Subjects</SelectItem>
                      {availableSubjects.map((s) => (
                        <SelectItem key={s} value={s} className="text-xs">{s}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <Select value={sortBy} onValueChange={(v: any) => setSortBy(v)}>
                    <SelectTrigger className="flex-1 sm:w-[130px] h-9 text-xs bg-slate-950 border-slate-800 text-slate-200 rounded-xl">
                      <SelectValue placeholder="Sort" />
                    </SelectTrigger>
                    <SelectContent className="bg-slate-900 border-slate-800 text-slate-200">
                      <SelectItem value="due-asc" className="text-xs">Due: Soonest</SelectItem>
                      <SelectItem value="due-desc" className="text-xs">Due: Latest</SelectItem>
                      <SelectItem value="points-desc" className="text-xs">Highest Marks</SelectItem>
                      <SelectItem value="created-desc" className="text-xs">Newest</SelectItem>
                    </SelectContent>
                  </Select>

                  {isFiltering && (
                    <Button variant="ghost" size="sm" onClick={handleResetFilters} className="h-9 px-2 text-xs text-rose-400 hover:bg-rose-950/40 rounded-xl shrink-0">
                      <FilterX className="h-3.5 w-3.5 mr-1" />
                      <span>Reset</span>
                    </Button>
                  )}
                </div>
              </div>

              {/* ── Assignment Cards (Clean Visual Hierarchy) ── */}
              {filteredAssignments.length === 0 ? (
                <Card className="border border-slate-800 bg-slate-900/60 rounded-2xl shadow-xs">
                  <CardContent className="text-center py-14 px-4">
                    <div className="w-12 h-12 rounded-full bg-slate-800 flex items-center justify-center mx-auto mb-3 text-slate-400">
                      <Inbox className="h-6 w-6" />
                    </div>
                    <h3 className="text-sm font-bold text-slate-200">No assignments found</h3>
                    <p className="text-xs text-slate-400 mt-1 max-w-xs mx-auto">
                      {activeTab === 'all'
                        ? `No coursework currently published for ${profile?.class || 'your class'}.`
                        : `No ${activeTab} assignments matched your filters.`}
                    </p>
                  </CardContent>
                </Card>
              ) : (
                <div className="space-y-3">
                  <AnimatePresence>
                    {filteredAssignments.map((assignment, idx) => {
                      const dueInfo = getDueLabel(assignment.due_date)
                      const isGraded = assignment.submission?.status === 'graded'
                      const files = parseAttachments(assignment)

                      return (
                        <motion.div
                          key={assignment.id}
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.98 }}
                          transition={{ delay: idx * 0.02 }}
                        >
                          <div className="bg-slate-900/90 rounded-2xl border border-slate-800 p-4 shadow-sm space-y-3">

                            {/* Top Line: Subject Badge + Status Pill */}
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-bold tracking-wide uppercase text-emerald-400 bg-emerald-950/60 border border-emerald-800/60 px-2 py-0.5 rounded-md">
                                {assignment.subject}
                              </span>
                              {getStatusBadge(assignment)}
                            </div>

                            {/* Middle Line: Clean Title & Meta Details */}
                            <div className="space-y-1">
                              <h3 className="text-base font-bold text-slate-100 tracking-tight leading-snug">
                                {assignment.title}
                              </h3>
                              <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5 text-xs text-slate-400">
                                <span className="flex items-center gap-1">
                                  <User className="h-3 w-3 text-slate-500" />
                                  <span>{assignment.teacher_name}</span>
                                </span>
                                <span>•</span>
                                <span className="flex items-center gap-1 font-medium text-amber-400">
                                  <Award className="h-3 w-3" />
                                  {assignment.total_marks} Marks
                                </span>
                                {files.length > 0 && (
                                  <>
                                    <span>•</span>
                                    <span className="flex items-center gap-1 text-slate-400">
                                      <Paperclip className="h-3 w-3" />
                                      {files.length} attachment{files.length > 1 ? 's' : ''}
                                    </span>
                                  </>
                                )}
                              </div>
                            </div>

                            {/* Graded Performance Feedback Pill */}
                            {isGraded && assignment.submission?.score !== undefined && (
                              <div className="p-2.5 rounded-xl bg-emerald-950/40 border border-emerald-900/60 flex items-center justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1 text-xs font-bold text-emerald-300">
                                    <Sparkles className="h-3.5 w-3.5 shrink-0" />
                                    <span>Score: {assignment.submission.score} / {assignment.total_marks}</span>
                                  </div>
                                  {assignment.submission.feedback && (
                                    <p className="text-[11px] text-slate-300 italic mt-0.5 truncate">
                                      &quot;{assignment.submission.feedback}&quot;
                                    </p>
                                  )}
                                </div>
                                <span className="text-xs font-black text-emerald-300 bg-slate-900 px-2 py-0.5 rounded-lg border border-emerald-800 shrink-0">
                                  {Math.round((assignment.submission.score / assignment.total_marks) * 100)}%
                                </span>
                              </div>
                            )}

                            {/* Card Footer: Due Date on Left, Action Buttons on Right */}
                            <div className="pt-2.5 border-t border-slate-800/80 flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5 text-xs">
                                <Clock className="h-3.5 w-3.5 text-slate-500" />
                                <span className={cn('font-semibold', dueInfo.color)}>{dueInfo.label}</span>
                                <span className="text-slate-500 text-[11px]">
                                  ({format(new Date(assignment.due_date), 'MMM dd')})
                                </span>
                              </div>

                              <div className="flex items-center gap-2">
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => {
                                    setSelectedAssignment(assignment)
                                    setShowDetailsDialog(true)
                                  }}
                                  className="h-8 text-xs px-3 border-slate-700 bg-slate-800/50 text-slate-200 hover:bg-slate-700 rounded-xl cursor-pointer"
                                >
                                  Details
                                </Button>
                                {!assignment.submission && (
                                  <Button
                                    size="sm"
                                    onClick={() => {
                                      setSelectedAssignment(assignment)
                                      setShowSubmitDialog(true)
                                    }}
                                    className="h-8 text-xs px-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-sm gap-1 cursor-pointer"
                                  >
                                    <Upload className="h-3.5 w-3.5" />
                                    <span>Turn In</span>
                                  </Button>
                                )}
                              </div>
                            </div>

                          </div>
                        </motion.div>
                      )
                    })}
                  </AnimatePresence>
                </div>
              )}
            </main>
          </div>
        </div>

        {/* ── Assignment Details Dialog (Fixed Header Padding & Title Overflow) ── */}
        <Dialog open={showDetailsDialog} onOpenChange={setShowDetailsDialog}>
          <DialogContent className="max-w-md sm:max-w-lg w-[92vw] max-h-[85vh] overflow-y-auto rounded-3xl bg-slate-900 border border-slate-800 p-5 shadow-2xl text-slate-100">
            {selectedAssignment && (
              <>
                {/* pr-8 guarantees the title never hits the Radix 'X' button */}
                <DialogHeader className="pb-3 border-b border-slate-800 pr-8 text-left space-y-1">
                  <DialogTitle className="text-base font-bold text-slate-100 leading-snug">
                    {selectedAssignment.title}
                  </DialogTitle>
                  <DialogDescription className="text-xs text-slate-400">
                    {selectedAssignment.subject} • {selectedAssignment.total_marks} Marks • Instructor: {selectedAssignment.teacher_name}
                  </DialogDescription>
                </DialogHeader>

                <div className="space-y-4 py-2 text-xs">
                  {selectedAssignment.description && (
                    <div>
                      <h4 className="font-bold text-slate-300 mb-1">Overview</h4>
                      <p className="text-slate-300 bg-slate-950/70 p-3 rounded-2xl border border-slate-800/80 whitespace-pre-wrap leading-relaxed">
                        {selectedAssignment.description}
                      </p>
                    </div>
                  )}

                  {selectedAssignment.instructions && (
                    <div>
                      <h4 className="font-bold text-slate-300 mb-1">Instructions</h4>
                      <p className="text-slate-300 bg-slate-950/70 p-3 rounded-2xl border border-slate-800/80 whitespace-pre-wrap leading-relaxed">
                        {selectedAssignment.instructions}
                      </p>
                    </div>
                  )}

                  {selectedAssignment.attachment_urls && selectedAssignment.attachment_urls.length > 0 && (
                    <div>
                      <h4 className="font-bold text-slate-300 mb-1.5 flex items-center gap-1.5">
                        <Paperclip className="h-3.5 w-3.5 text-slate-400" />
                        Study Materials ({selectedAssignment.attachment_urls.length})
                      </h4>
                      <div className="space-y-1.5">
                        {selectedAssignment.attachment_urls.map((url, i) => {
                          const name =
                            selectedAssignment.attachment_names?.[i] ||
                            url.split('/').pop()?.replace(/^\d+_/, '') ||
                            `Attachment ${i + 1}`
                          return (
                            <div
                              key={i}
                              className="flex items-center justify-between p-2.5 rounded-xl bg-slate-950/80 border border-slate-800 gap-2"
                            >
                              <span className="text-xs text-slate-200 truncate flex-1 font-medium">
                                {name}
                              </span>
                              <div className="flex items-center gap-1 shrink-0">
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => setPreviewFile({ url, name })}
                                  className="h-7 text-xs px-2 gap-1 text-slate-300 hover:text-white hover:bg-slate-800 rounded-lg cursor-pointer"
                                >
                                  <Eye className="h-3.5 w-3.5" />
                                  <span>Preview</span>
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => window.open(url, '_blank')}
                                  className="h-7 text-xs px-2 gap-1 text-slate-300 hover:text-white hover:bg-slate-800 rounded-lg cursor-pointer"
                                >
                                  <Download className="h-3.5 w-3.5" />
                                  <span>Download</span>
                                </Button>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}
          </DialogContent>
        </Dialog>

        {/* ── Turn In Homework Submission Dialog ── */}
        <Dialog open={showSubmitDialog} onOpenChange={setShowSubmitDialog}>
          <DialogContent className="max-w-md w-[92vw] rounded-3xl bg-slate-900 border border-slate-800 p-5 shadow-2xl text-slate-100">
            <DialogHeader className="pr-8 text-left space-y-1">
              <DialogTitle className="text-base font-bold text-slate-100 flex items-center gap-2">
                <Upload className="h-4.5 w-4.5 text-emerald-400 shrink-0" />
                <span>Turn In Assignment</span>
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-400">
                {selectedAssignment?.title} ({selectedAssignment?.subject})
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3 py-2">
              <div className="border-2 border-dashed border-slate-700 rounded-2xl p-5 text-center hover:border-emerald-500 transition-colors bg-slate-950/50">
                <input
                  type="file"
                  id="turnin-file"
                  onChange={handleFileSelect}
                  className="hidden"
                  accept=".pdf,.doc,.docx,.txt,.jpg,.jpeg,.png,.ppt,.pptx,.xlsx,.xls,.zip"
                />
                <label htmlFor="turnin-file" className="cursor-pointer block">
                  <Upload className="h-7 w-7 text-slate-400 mx-auto mb-1.5" />
                  <p className="text-xs font-semibold text-emerald-400">
                    {selectedFile ? selectedFile.name : 'Tap to select your file'}
                  </p>
                  <p className="text-[10px] text-slate-400 mt-1">
                    PDF, Word, Excel, Images (Max 20MB)
                  </p>
                </label>
              </div>

              {selectedFile && (
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-800 text-xs">
                  <span className="font-mono truncate max-w-[200px] text-slate-200">
                    {selectedFile.name}
                  </span>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setSelectedFile(null)}
                    className="h-6 w-6 p-0 text-slate-400 hover:text-white rounded-lg cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </Button>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowSubmitDialog(false)}
                disabled={submitting}
                className="h-9 text-xs border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700 rounded-xl cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={handleSubmitAssignment}
                disabled={!selectedFile || submitting}
                className="h-9 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl gap-1 cursor-pointer"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />
                    <span>Uploading...</span>
                  </>
                ) : (
                  'Submit Homework'
                )}
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* Universal Preview Modal */}
        {previewFile && (
          <FilePreviewModal
            fileUrl={previewFile.url}
            fileName={previewFile.name}
            onClose={() => setPreviewFile(null)}
          />
        )}
      </div>
    </TooltipProvider>
  )
}