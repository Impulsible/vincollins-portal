'use client'

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import { Header } from '@/components/layout/header'
import { StudentSidebar } from '@/components/student/StudentSidebar'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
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
import { toast } from 'sonner'
import { motion, AnimatePresence } from 'framer-motion'
import { cn } from '@/lib/utils'
import { getFirstName, getDisplayName } from '@/lib/get-display-name'
import { isAssignmentForStudent } from '@/lib/assignment-matching'
import {
  Loader2,
  FileText,
  Search,
  Clock,
  Download,
  Eye,
  ChevronRight,
  BookOpen,
  Home,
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
  SlidersHorizontal,
  CheckCircle2,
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

type TabKey = 'all' | 'pending' | 'submitted' | 'graded' | 'overdue'

// ============================================================================
// Helpers
// ============================================================================

function parseStringArray(input: unknown): string[] {
  if (!input) return []
  if (Array.isArray(input)) return input.map((u) => String(u || '').trim()).filter(Boolean)

  if (typeof input === 'string') {
    const trimmed = input.trim()
    if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
      try {
        const parsed = JSON.parse(trimmed)
        if (Array.isArray(parsed)) {
          return parsed.map((u) => String(u || '').trim()).filter(Boolean)
        }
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
        const raw = parts[parts.length - 1] || ''
        name = raw.replace(/^\d+_/, '')
      } catch {
        name = `Attachment ${index + 1}`
      }
    }
    if (!name || name.trim() === '') name = `Attachment ${index + 1}`
    const extension = name.split('.').pop()?.toLowerCase() || ''
    return { url, name, extension }
  })
}

function getFileIcon(extension: string, cls = 'h-3.5 w-3.5') {
  switch (extension) {
    case 'pdf':
      return <FileText className={cn(cls, 'text-rose-500 shrink-0')} />
    case 'doc':
    case 'docx':
    case 'txt':
      return <FileText className={cn(cls, 'text-blue-500 shrink-0')} />
    case 'xls':
    case 'xlsx':
    case 'csv':
      return <FileSpreadsheet className={cn(cls, 'text-emerald-500 shrink-0')} />
    case 'jpg':
    case 'jpeg':
    case 'png':
    case 'webp':
    case 'gif':
      return <ImageIcon className={cn(cls, 'text-amber-500 shrink-0')} />
    case 'zip':
    case 'rar':
    case 'json':
    case 'ts':
    case 'js':
    case 'py':
      return <FileCode className={cn(cls, 'text-purple-500 shrink-0')} />
    default:
      return <Paperclip className={cn(cls, 'text-slate-400 shrink-0')} />
  }
}

// ============================================================================
// File Preview Modal — uses Dialog with mobile-safe layout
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
  const [textContent, setTextContent] = useState('')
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
          setTextContent(txt.length > 50000 ? txt.substring(0, 50000) + '\n\n... (truncated)' : txt)
        })
        .catch(() => setTextError('Could not load text content'))
        .finally(() => setLoadingText(false))
    }
  }, [fileUrl, isCodeOrText])

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent
        className="
          w-[96vw] max-w-[96vw] sm:max-w-2xl md:max-w-4xl
          max-h-[92vh] p-0 gap-0 overflow-hidden
          rounded-2xl border border-slate-200 dark:border-slate-800
          bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xl
        "
      >
        <DialogHeader className="p-3 sm:p-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/90 flex flex-row items-center justify-between space-y-0 pr-12">
          <div className="flex items-center gap-2 min-w-0">
            <DialogTitle className="text-xs sm:text-sm font-semibold truncate text-slate-900 dark:text-white">
              {fileName}
            </DialogTitle>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => window.open(fileUrl, '_blank')}
            className="h-9 text-xs border-slate-200 dark:border-slate-700 px-2.5 gap-1.5 shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Download</span>
          </Button>
        </DialogHeader>

        <div className="p-3 sm:p-4 overflow-auto max-h-[calc(92vh-64px)] bg-slate-50 dark:bg-slate-950 flex items-center justify-center min-h-[260px]">
          {isImage && (
            <img
              src={fileUrl}
              alt={fileName}
              className="max-w-full max-h-[68vh] object-contain rounded-lg"
            />
          )}
          {isPdf && (
            <iframe
              src={`${fileUrl}#toolbar=0`}
              className="w-full h-[68vh] rounded-lg border border-slate-200 dark:border-slate-800 bg-white"
              title={fileName}
            />
          )}
          {isVideo && (
            <video controls className="w-full max-h-[68vh] rounded-lg bg-black">
              <source src={fileUrl} />
            </video>
          )}
          {isAudio && (
            <div className="p-6 text-center bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 w-full max-w-sm">
              <Volume2 className="h-10 w-10 text-purple-500 mx-auto mb-2" />
              <p className="text-sm font-semibold mb-4 truncate">{fileName}</p>
              <audio controls className="w-full">
                <source src={fileUrl} />
              </audio>
            </div>
          )}
          {isCodeOrText && (
            <div className="w-full">
              {loadingText ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="h-6 w-6 animate-spin text-emerald-600 mr-2" />
                  <span className="text-xs text-slate-400">Loading…</span>
                </div>
              ) : textError ? (
                <div className="text-center py-12 text-rose-500 text-xs">{textError}</div>
              ) : (
                <pre className="p-3 sm:p-4 text-xs font-mono bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 rounded-lg border border-slate-200 dark:border-slate-800 overflow-auto max-h-[58vh] whitespace-pre-wrap">
                  {textContent}
                </pre>
              )}
            </div>
          )}
          {isOffice && (
            <iframe
              src={`https://docs.google.com/viewer?url=${encodeURIComponent(fileUrl)}&embedded=true`}
              className="w-full h-[68vh] rounded-lg border border-slate-200 dark:border-slate-800 bg-white"
              title={fileName}
            />
          )}
          {!isImage && !isPdf && !isVideo && !isAudio && !isCodeOrText && !isOffice && (
            <div className="text-center py-10 px-4">
              <FileText className="h-10 w-10 text-slate-400 mx-auto mb-2" />
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                Preview not supported
              </p>
              <p className="text-xs text-slate-500 mt-1 mb-4">
                Download the file to view it on your device.
              </p>
              <Button
                onClick={() => window.open(fileUrl, '_blank')}
                className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs h-10"
              >
                <Download className="h-3.5 w-3.5 mr-1.5" />
                Download
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

// ============================================================================
// Skeleton
// ============================================================================

function AssignmentsSkeleton() {
  return (
    <div className="space-y-3">
      {[0, 1, 2, 3].map((i) => (
        <div
          key={i}
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 animate-pulse"
        >
          <div className="flex items-start gap-3">
            <div className="h-10 w-10 rounded-xl bg-slate-200 dark:bg-slate-800 shrink-0" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-3/4 rounded bg-slate-200 dark:bg-slate-800" />
              <div className="h-3 w-1/2 rounded bg-slate-200 dark:bg-slate-800" />
              <div className="h-3 w-2/3 rounded bg-slate-200 dark:bg-slate-800" />
            </div>
          </div>
          <div className="flex gap-2 mt-4">
            <div className="h-11 flex-1 rounded-xl bg-slate-200 dark:bg-slate-800" />
            <div className="h-11 flex-1 rounded-xl bg-slate-200 dark:bg-slate-800" />
          </div>
        </div>
      ))}
    </div>
  )
}

// ============================================================================
// Main Page
// ============================================================================

export default function StudentAssignmentsPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [profile, setProfile] = useState<StudentProfile | null>(null)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)

  const [activeTab, setActiveTab] = useState<TabKey>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [subjectFilter, setSubjectFilter] = useState('all')
  const [sortBy, setSortBy] = useState<'due-asc' | 'due-desc' | 'points-desc' | 'created-desc'>(
    'due-asc'
  )
  const [showFilters, setShowFilters] = useState(false)

  const [assignments, setAssignments] = useState<Assignment[]>([])
  const [availableSubjects, setAvailableSubjects] = useState<string[]>([])

  const [previewFile, setPreviewFile] = useState<{ url: string; name: string } | null>(null)
  const [selectedAssignment, setSelectedAssignment] = useState<Assignment | null>(null)
  const [showDetails, setShowDetails] = useState(false)
  const [showSubmit, setShowSubmit] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)

  // Ref to reset file input so re-selecting the same file works
  const fileInputRef = useRef<HTMLInputElement | null>(null)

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

      const submissionsMap = new Map<string, AssignmentSubmission>()
      if (assignmentIds.length > 0) {
        const { data: subData, error: sErr } = await supabase
          .from('assignment_submissions')
          .select('*')
          .eq('student_id', sProfile.id)
          .in('assignment_id', assignmentIds)
        if (sErr) console.warn('Could not load submissions:', sErr)
        subData?.forEach((s: any) => submissionsMap.set(s.assignment_id, s))
      }

      const teacherIds = Array.from(
        new Set(targetedAssignments.map((a: any) => a.created_by).filter(Boolean))
      )
      const teacherMap = new Map<string, string>()
      if (teacherIds.length > 0) {
        const { data: teachers, error: tErr } = await supabase
          .from('profiles')
          .select('id, full_name, display_name')
          .in('id', teacherIds)
        if (tErr) console.warn('Could not load teacher names:', tErr)
        teachers?.forEach((t: any) => teacherMap.set(t.id, t.display_name || t.full_name))
      }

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
      console.error('Error loading student assignments:', err)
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
    const submitted = assignments.filter(
      (a) => a.submission && a.submission.status !== 'graded'
    ).length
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
        if (sortBy === 'due-asc')
          return new Date(a.due_date).getTime() - new Date(b.due_date).getTime()
        if (sortBy === 'due-desc')
          return new Date(b.due_date).getTime() - new Date(a.due_date).getTime()
        if (sortBy === 'points-desc') return Number(b.total_marks || 0) - Number(a.total_marks || 0)
        if (sortBy === 'created-desc')
          return new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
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
    if (!file) return
    if (file.size > 20 * 1024 * 1024) {
      toast.error('File exceeds 20MB limit')
      // Reset input so same file can be re-selected
      e.target.value = ''
      return
    }
    setSelectedFile(file)
  }

  const clearSelectedFile = () => {
    setSelectedFile(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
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

      const {
        data: { publicUrl },
      } = supabase.storage.from('assignment-files').getPublicUrl(filePath)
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

      if (selectedAssignment.created_by) {
        try {
          await supabase.from('notifications').insert({
            user_id: selectedAssignment.created_by,
            title: '📥 New Homework Submitted',
            message: `${profile.full_name} (${profile.class}) turned in "${selectedAssignment.title}".`,
            type: 'assignment_submission',
            link: '/staff/assignments/grade',
            created_at: nowIso,
            read: false,
          })
        } catch (notifErr) {
          console.warn('Teacher notification error:', notifErr)
        }
      }

      toast.success('Assignment submitted')
      setShowSubmit(false)
      clearSelectedFile()
      setSelectedAssignment(null)
      loadData()
    } catch (err: any) {
      console.error('Submission failed:', err)
      toast.error(err.message || 'Failed to submit')
    } finally {
      setSubmitting(false)
    }
  }

  const getStatusBadge = (a: Assignment) => {
    if (a.submission?.status === 'graded') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 text-[11px] font-semibold px-2 py-0.5 shrink-0">
          <CheckCircle2 className="h-3 w-3" />
          Graded
        </span>
      )
    }
    if (a.submission) {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 text-[11px] font-semibold px-2 py-0.5 shrink-0">
          <FileCheck2 className="h-3 w-3" />
          Turned in
        </span>
      )
    }
    if (isPast(new Date(a.due_date))) {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 text-[11px] font-semibold px-2 py-0.5 shrink-0">
          <AlertCircle className="h-3 w-3" />
          Overdue
        </span>
      )
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-[11px] font-semibold px-2 py-0.5 shrink-0">
        <Clock className="h-3 w-3" />
        To do
      </span>
    )
  }

  const getDueLabel = (dueDateStr: string) => {
    const days = differenceInDays(new Date(dueDateStr), new Date())
    if (days < 0) return { label: 'Overdue', color: 'text-rose-600 dark:text-rose-400 font-semibold' }
    if (days === 0)
      return { label: 'Due today', color: 'text-amber-600 dark:text-amber-400 font-semibold' }
    if (days === 1)
      return { label: 'Due tomorrow', color: 'text-amber-600 dark:text-amber-400 font-medium' }
    return { label: `${days}d left`, color: 'text-slate-500 dark:text-slate-400 font-medium' }
  }

  const isFiltering =
    searchQuery.trim() !== '' || subjectFilter !== 'all' || activeTab !== 'all'
  const activeFilterCount =
    (subjectFilter !== 'all' ? 1 : 0) + (searchQuery.trim() ? 1 : 0)

  const handleResetFilters = () => {
    setSearchQuery('')
    setSubjectFilter('all')
    setActiveTab('all')
    setSortBy('due-asc')
  }

  const openDetails = (a: Assignment) => {
    setSelectedAssignment(a)
    setShowDetails(true)
  }

  const openSubmit = (a: Assignment) => {
    setSelectedAssignment(a)
    setSelectedFile(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
    setShowSubmit(true)
  }

  // =========================================================================
  // Loading
  // =========================================================================
  if (loading && !refreshing) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col">
        <Header onLogout={handleLogout} />
        <div className="flex-1 pt-20 px-4">
          <div className="max-w-3xl mx-auto space-y-4">
            <div className="h-6 w-40 rounded bg-slate-200 dark:bg-slate-800 animate-pulse" />
            <AssignmentsSkeleton />
          </div>
        </div>
      </div>
    )
  }

  // =========================================================================
  // Render
  // =========================================================================
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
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

        <div
          className={cn(
            'flex-1 min-w-0 transition-all duration-300',
            sidebarCollapsed ? 'lg:ml-20' : 'lg:ml-72'
          )}
        >
          {/*
            NOTE: sticky is placed on the wrapper BELOW the flex container.
            We removed overflow-x-hidden from ancestors of the sticky element
            because overflow on an ancestor breaks position: sticky.
            The root div no longer has overflow-x-hidden; individual
            scrollable rows (tabs) handle their own horizontal scroll.
          */}

          {/* ============ Sticky header ============ */}
          <div className="sticky top-16 z-30 bg-slate-50/95 dark:bg-slate-950/95 backdrop-blur border-b border-slate-200/70 dark:border-slate-800/70">
            <div className="max-w-3xl mx-auto px-4 pt-3 pb-2 space-y-2.5">
              {/* Breadcrumb */}
              <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <Link
                  href="/student"
                  className="hover:text-emerald-600 dark:hover:text-emerald-400 flex items-center gap-1"
                >
                  <Home className="h-3.5 w-3.5" />
                  Dashboard
                </Link>
                <ChevronRight className="h-3 w-3" />
                <span className="text-slate-900 dark:text-slate-200 font-semibold">
                  Assignments
                </span>
              </div>

              {/* Title row */}
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <h1 className="text-xl sm:text-2xl font-bold tracking-tight truncate">
                    Assignments
                  </h1>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {profile?.class} · {stats.total} total
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={handleRefresh}
                  disabled={refreshing}
                  aria-label="Refresh assignments"
                  className="h-10 w-10 shrink-0"
                >
                  <RefreshCw className={cn('h-4 w-4', refreshing && 'animate-spin')} />
                </Button>
              </div>

              {/* Search + filter button */}
              <div className="flex items-center gap-2">
                <div className="relative flex-1 min-w-0">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <Input
                    placeholder="Search assignments…"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-9 pr-9 h-10 text-sm rounded-xl bg-white dark:bg-slate-900"
                  />
                  {searchQuery && (
                    <button
                      onClick={() => setSearchQuery('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-600"
                      aria-label="Clear search"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>

                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => setShowFilters((v) => !v)}
                  aria-label="Filters and sort"
                  className={cn(
                    'h-10 w-10 shrink-0 relative rounded-xl',
                    (showFilters || activeFilterCount > 0) &&
                      'border-emerald-500 text-emerald-600 dark:text-emerald-400'
                  )}
                >
                  <SlidersHorizontal className="h-4 w-4" />
                  {activeFilterCount > 0 && (
                    <span className="absolute -top-1 -right-1 h-4 min-w-4 px-1 rounded-full bg-emerald-600 text-white text-[10px] font-bold flex items-center justify-center">
                      {activeFilterCount}
                    </span>
                  )}
                </Button>
              </div>

              {/* Collapsible filter panel */}
              <AnimatePresence>
                {showFilters && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="grid grid-cols-2 gap-2 pb-1">
                      <Select value={subjectFilter} onValueChange={setSubjectFilter}>
                        <SelectTrigger className="h-10 text-sm rounded-xl bg-white dark:bg-slate-900">
                          <SelectValue placeholder="Subject" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all" className="text-sm">
                            All subjects
                          </SelectItem>
                          {availableSubjects.map((s) => (
                            <SelectItem key={s} value={s} className="text-sm">
                              {s}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>

                      <Select value={sortBy} onValueChange={(v: any) => setSortBy(v)}>
                        <SelectTrigger className="h-10 text-sm rounded-xl bg-white dark:bg-slate-900">
                          <SelectValue placeholder="Sort" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="due-asc" className="text-sm">
                            Due soonest
                          </SelectItem>
                          <SelectItem value="due-desc" className="text-sm">
                            Due latest
                          </SelectItem>
                          <SelectItem value="points-desc" className="text-sm">
                            Highest marks
                          </SelectItem>
                          <SelectItem value="created-desc" className="text-sm">
                            Newest
                          </SelectItem>
                        </SelectContent>
                      </Select>

                      {isFiltering && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={handleResetFilters}
                          className="col-span-2 h-9 text-xs text-rose-600 dark:text-rose-400"
                        >
                          Reset filters
                        </Button>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Tabs — horizontally scrollable, no visible scrollbar */}
              <div
                className="flex items-center gap-1.5 overflow-x-auto pb-1 -mx-4 px-4"
                style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
              >
                {(
                  [
                    {
                      key: 'all',
                      label: 'All',
                      count: stats.total,
                      activeCls: 'bg-slate-900 text-white dark:bg-white dark:text-slate-900',
                    },
                    {
                      key: 'pending',
                      label: 'To do',
                      count: stats.pending,
                      activeCls: 'bg-amber-600 text-white',
                    },
                    {
                      key: 'submitted',
                      label: 'Turned in',
                      count: stats.submitted,
                      activeCls: 'bg-blue-600 text-white',
                    },
                    {
                      key: 'graded',
                      label: 'Graded',
                      count: stats.graded,
                      activeCls: 'bg-emerald-600 text-white',
                    },
                    {
                      key: 'overdue',
                      label: 'Overdue',
                      count: stats.overdue,
                      activeCls: 'bg-rose-600 text-white',
                    },
                  ] as { key: TabKey; label: string; count: number; activeCls: string }[]
                ).map((t) => (
                  <button
                    key={t.key}
                    onClick={() => setActiveTab(t.key)}
                    aria-pressed={activeTab === t.key}
                    className={cn(
                      'px-3 h-8 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition-colors',
                      activeTab === t.key
                        ? t.activeCls
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                    )}
                  >
                    {t.label} · {t.count}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* ============ Content ============ */}
          <main className="max-w-3xl mx-auto px-4 py-4 pb-24">
            {filteredAssignments.length === 0 ? (
              <div className="text-center py-16 px-4">
                <div className="w-16 h-16 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center mx-auto mb-4 text-slate-400">
                  <Inbox className="h-8 w-8" />
                </div>
                <h3 className="text-base font-bold text-slate-800 dark:text-slate-200">
                  No assignments
                </h3>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-xs mx-auto">
                  {activeTab === 'all'
                    ? `Nothing published for ${profile?.class || 'your class'} yet.`
                    : `No ${activeTab} assignments match your filters.`}
                </p>
                {isFiltering && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleResetFilters}
                    className="mt-4 h-9 text-xs"
                  >
                    Clear filters
                  </Button>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {filteredAssignments.map((assignment) => {
                  const dueInfo = getDueLabel(assignment.due_date)
                  const isGraded = assignment.submission?.status === 'graded'
                  const isOverdue = !assignment.submission && isPast(new Date(assignment.due_date))
                  const files = parseAttachments(assignment)

                  const accent = isGraded
                    ? 'border-l-emerald-500'
                    : assignment.submission
                    ? 'border-l-blue-500'
                    : isOverdue
                    ? 'border-l-rose-500'
                    : 'border-l-amber-500'

                  return (
                    <Card
                      key={assignment.id}
                      className={cn(
                        'border border-slate-200 dark:border-slate-800 border-l-4 rounded-2xl bg-white dark:bg-slate-900 shadow-sm overflow-hidden',
                        accent
                      )}
                    >
                      <CardContent className="p-4">
                        {/* Header */}
                        <div className="flex items-start gap-3">
                          <div className="h-10 w-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 flex items-center justify-center shrink-0 text-blue-700 dark:text-blue-300">
                            <BookOpen className="h-5 w-5" />
                          </div>

                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-2">
                              <h3 className="font-bold text-sm sm:text-base leading-snug line-clamp-2 min-w-0">
                                {assignment.title}
                              </h3>
                              {getStatusBadge(assignment)}
                            </div>

                            {/* Metadata line */}
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                              <span className="font-medium text-slate-700 dark:text-slate-300">
                                {assignment.subject}
                              </span>
                              <span aria-hidden>·</span>
                              <span className="flex items-center gap-1 shrink-0">
                                <Award className="h-3 w-3 text-amber-500" />
                                {assignment.total_marks}
                              </span>
                              <span aria-hidden>·</span>
                              <span className={cn('shrink-0', dueInfo.color)}>{dueInfo.label}</span>
                            </div>

                            {/* Teacher + attachments */}
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1 text-xs text-slate-500 dark:text-slate-400">
                              <span className="truncate max-w-[160px]">
                                {assignment.teacher_name}
                              </span>
                              {files.length > 0 && (
                                <>
                                  <span aria-hidden>·</span>
                                  <button
                                    onClick={() =>
                                      setPreviewFile({ url: files[0].url, name: files[0].name })
                                    }
                                    className="inline-flex items-center gap-1 hover:text-emerald-600 dark:hover:text-emerald-400 max-w-[180px]"
                                  >
                                    <Paperclip className="h-3 w-3 shrink-0" />
                                    <span className="truncate">
                                      {files.length === 1
                                        ? files[0].name
                                        : `${files.length} attachments`}
                                    </span>
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Graded feedback */}
                        {isGraded && assignment.submission?.score !== undefined && (
                          <div className="mt-3 p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-900/40">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <Sparkles className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                <span className="font-bold text-emerald-900 dark:text-emerald-200 text-sm truncate">
                                  {assignment.submission.score} / {assignment.total_marks}
                                </span>
                              </div>
                              <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300 bg-white dark:bg-slate-900 px-2 py-0.5 rounded-md border border-emerald-200 dark:border-emerald-800 shrink-0">
                                {Math.round(
                                  (assignment.submission.score / assignment.total_marks) * 100
                                )}
                                %
                              </span>
                            </div>
                            {assignment.submission.feedback && (
                              <p className="text-xs text-slate-600 dark:text-slate-300 mt-1.5 italic line-clamp-2">
                                &quot;{assignment.submission.feedback}&quot;
                              </p>
                            )}
                          </div>
                        )}

                        {/* Actions */}
                        <div className="flex items-center gap-2 mt-3.5">
                          <Button
                            variant="outline"
                            onClick={() => openDetails(assignment)}
                            className="flex-1 h-11 text-sm font-medium rounded-xl"
                          >
                            <Eye className="h-4 w-4 mr-1.5" />
                            Details
                          </Button>

                          {!assignment.submission ? (
                            <Button
                              onClick={() => openSubmit(assignment)}
                              className="flex-1 h-11 text-sm font-semibold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white"
                            >
                              <Upload className="h-4 w-4 mr-1.5" />
                              Turn in
                            </Button>
                          ) : (
                            <Button
                              variant="outline"
                              onClick={() => {
                                if (assignment.submission?.file_url) {
                                  setPreviewFile({
                                    url: assignment.submission.file_url,
                                    name: assignment.submission.file_name,
                                  })
                                }
                              }}
                              className="flex-1 h-11 text-sm font-medium rounded-xl"
                            >
                              <FileCheck2 className="h-4 w-4 mr-1.5" />
                              My file
                            </Button>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  )
                })}
              </div>
            )}
          </main>
        </div>
      </div>

      {/* ====================================================================
          Details Dialog — bottom-sheet style on mobile, centered on desktop.
          Uses Dialog (already imported) — no Sheet dependency.
          ==================================================================== */}
      <Dialog open={showDetails} onOpenChange={setShowDetails}>
        <DialogContent
          className="
            fixed left-0 right-0 bottom-0 top-auto translate-x-0 translate-y-0
            w-full max-w-full rounded-t-2xl rounded-b-none
            max-h-[88vh] overflow-y-auto p-0 gap-0
            border border-slate-200 dark:border-slate-800
            bg-white dark:bg-slate-900
            sm:left-1/2 sm:top-1/2 sm:bottom-auto sm:right-auto
            sm:-translate-x-1/2 sm:-translate-y-1/2
            sm:w-[92vw] sm:max-w-lg sm:rounded-2xl sm:max-h-[80vh]
          "
        >
          {selectedAssignment && (
            <>
              {/* Drag handle (mobile only) */}
              <div className="sm:hidden flex justify-center pt-2 pb-1">
                <div className="h-1 w-10 rounded-full bg-slate-300 dark:bg-slate-700" />
              </div>

              <DialogHeader className="p-4 pb-3 border-b border-slate-200 dark:border-slate-800 text-left pr-12">
                <DialogTitle className="text-base font-bold leading-snug text-slate-900 dark:text-white">
                  {selectedAssignment.title}
                </DialogTitle>
                <DialogDescription className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {selectedAssignment.subject} · {selectedAssignment.total_marks} marks ·{' '}
                  {selectedAssignment.teacher_name}
                </DialogDescription>
              </DialogHeader>

              <div className="p-4 space-y-4">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-500 dark:text-slate-400">Due</span>
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {format(new Date(selectedAssignment.due_date), 'EEE, MMM dd · h:mm a')}
                  </span>
                </div>

                {selectedAssignment.description && (
                  <div>
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                      Overview
                    </h4>
                    <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                      {selectedAssignment.description}
                    </p>
                  </div>
                )}

                {selectedAssignment.instructions && (
                  <div>
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                      Instructions
                    </h4>
                    <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                      {selectedAssignment.instructions}
                    </p>
                  </div>
                )}

                {selectedAssignment.attachment_urls &&
                  selectedAssignment.attachment_urls.length > 0 && (
                    <div>
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5 flex items-center gap-1.5">
                        <Paperclip className="h-3.5 w-3.5" />
                        Materials ({selectedAssignment.attachment_urls.length})
                      </h4>
                      <div className="space-y-1.5">
                        {selectedAssignment.attachment_urls.map((url, i) => {
                          const name =
                            selectedAssignment.attachment_names?.[i] ||
                            url.split('/').pop()?.replace(/^\d+_/, '') ||
                            `Attachment ${i + 1}`
                          const ext = name.split('.').pop()?.toLowerCase() || ''
                          return (
                            <div
                              key={i}
                              className="flex items-center gap-2 p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700"
                            >
                              <button
                                onClick={() => setPreviewFile({ url, name })}
                                className="flex items-center gap-2 flex-1 min-w-0 text-left hover:text-emerald-600 dark:hover:text-emerald-400"
                              >
                                {getFileIcon(ext, 'h-4 w-4')}
                                <span className="text-sm font-medium truncate">{name}</span>
                              </button>
                              <button
                                onClick={() => window.open(url, '_blank')}
                                aria-label={`Download ${name}`}
                                className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 shrink-0"
                              >
                                <Download className="h-4 w-4" />
                              </button>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  )}

                {/* Submitted file */}
                {selectedAssignment.submission && (
                  <div>
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5 flex items-center gap-1.5">
                      <FileCheck2 className="h-3.5 w-3.5" />
                      Your submission
                    </h4>
                    <div className="flex items-center gap-2 p-2 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/50">
                      <button
                        onClick={() =>
                          setPreviewFile({
                            url: selectedAssignment.submission!.file_url,
                            name: selectedAssignment.submission!.file_name,
                          })
                        }
                        className="flex items-center gap-2 flex-1 min-w-0 text-left hover:text-blue-700 dark:hover:text-blue-300"
                      >
                        <FileCheck2 className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0" />
                        <span className="text-sm font-medium truncate">
                          {selectedAssignment.submission.file_name}
                        </span>
                      </button>
                      <button
                        onClick={() =>
                          window.open(selectedAssignment.submission!.file_url, '_blank')
                        }
                        aria-label="Download your submission"
                        className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 shrink-0"
                      >
                        <Download className="h-4 w-4" />
                      </button>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                      Submitted{' '}
                      {format(new Date(selectedAssignment.submission.submitted_at), 'MMM dd · h:mm a')}
                    </p>
                  </div>
                )}
              </div>

              {/* Footer action */}
              <div className="p-4 pt-0 sticky bottom-0 bg-white dark:bg-slate-900">
                {!selectedAssignment.submission ? (
                  <Button
                    onClick={() => {
                      setShowDetails(false)
                      openSubmit(selectedAssignment)
                    }}
                    className="w-full h-12 text-sm font-semibold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white"
                  >
                    <Upload className="h-4 w-4 mr-2" />
                    Turn in assignment
                  </Button>
                ) : (
                  <Button
                    variant="outline"
                    onClick={() => setShowDetails(false)}
                    className="w-full h-12 text-sm font-medium rounded-xl"
                  >
                    Close
                  </Button>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* ====================================================================
          Submit Dialog — bottom-sheet on mobile
          ==================================================================== */}
      <Dialog open={showSubmit} onOpenChange={setShowSubmit}>
        <DialogContent
          className="
            fixed left-0 right-0 bottom-0 top-auto translate-x-0 translate-y-0
            w-full max-w-full rounded-t-2xl rounded-b-none
            max-h-[88vh] overflow-y-auto p-0 gap-0
            border border-slate-200 dark:border-slate-800
            bg-white dark:bg-slate-900
            sm:left-1/2 sm:top-1/2 sm:bottom-auto sm:right-auto
            sm:-translate-x-1/2 sm:-translate-y-1/2
            sm:w-[92vw] sm:max-w-md sm:rounded-2xl
          "
        >
          <div className="sm:hidden flex justify-center pt-2 pb-1">
            <div className="h-1 w-10 rounded-full bg-slate-300 dark:bg-slate-700" />
          </div>

          <DialogHeader className="p-4 pb-3 border-b border-slate-200 dark:border-slate-800 text-left pr-12">
            <DialogTitle className="text-base font-bold text-slate-900 dark:text-white">
              Turn in assignment
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
              {selectedAssignment?.title}
            </DialogDescription>
          </DialogHeader>

          <div className="p-4 space-y-4">
            <div className="border-2 border-dashed border-slate-200 dark:border-slate-700 rounded-2xl p-6 text-center hover:border-emerald-500 transition-colors">
              <input
                ref={fileInputRef}
                type="file"
                id="turnin-file"
                onChange={handleFileSelect}
                className="hidden"
                accept=".pdf,.doc,.docx,.txt,.jpg,.jpeg,.png,.ppt,.pptx,.xlsx,.xls,.zip"
              />
              <label htmlFor="turnin-file" className="cursor-pointer block">
                <Upload className="h-10 w-10 text-slate-400 mx-auto mb-2" />
                <p className="text-sm font-semibold text-emerald-600 dark:text-emerald-400 break-all">
                  {selectedFile ? selectedFile.name : 'Tap to select a file'}
                </p>
                <p className="text-xs text-slate-400 mt-1">Max 20MB</p>
              </label>
            </div>

            {selectedFile && (
              <div className="flex items-center justify-between p-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm gap-2">
                <span className="font-mono truncate min-w-0">{selectedFile.name}</span>
                <button
                  onClick={clearSelectedFile}
                  className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 shrink-0"
                  aria-label="Remove file"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            <div className="flex gap-2 pt-1">
              <Button
                variant="outline"
                onClick={() => setShowSubmit(false)}
                disabled={submitting}
                className="flex-1 h-12 text-sm rounded-xl"
              >
                Cancel
              </Button>
              <Button
                onClick={handleSubmitAssignment}
                disabled={!selectedFile || submitting}
                className="flex-1 h-12 text-sm font-semibold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin mr-1.5" />
                    Uploading…
                  </>
                ) : (
                  'Submit'
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* File Preview */}
      {previewFile && (
        <FilePreviewModal
          fileUrl={previewFile.url}
          fileName={previewFile.name}
          onClose={() => setPreviewFile(null)}
        />
      )}
    </div>
  )
}