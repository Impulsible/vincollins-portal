'use client'

import React, { useState, useEffect, useCallback, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import { Header } from '@/components/layout/header'
import { StudentSidebar } from '@/components/student/StudentSidebar'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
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
  DialogFooter,
} from '@/components/ui/dialog'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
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
  CheckCircle,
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
  SlidersHorizontal,
  ArrowUpDown,
  ExternalLink,
  Layers,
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

// ============================================================================
// File Type Helpers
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
    if (!name || name.trim() === '') {
      name = `Attachment ${index + 1}`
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
    case 'gif':
      return <ImageIcon className="h-4 w-4 text-amber-500 shrink-0" />
    case 'zip':
    case 'rar':
    case 'json':
    case 'ts':
    case 'js':
    case 'py':
      return <FileCode className="h-4 w-4 text-purple-500 shrink-0" />
    default:
      return <Paperclip className="h-4 w-4 text-slate-400 dark:text-slate-500 shrink-0" />
  }
}

// ============================================================================
// In-App Universal File Preview Modal (No Horizontal Overflow)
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
      <DialogContent className="w-[95vw] sm:max-w-2xl md:max-w-4xl max-h-[92vh] overflow-hidden rounded-2xl sm:rounded-3xl p-0 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xl flex flex-col">
        {/* Modal Header */}
        <DialogHeader className="p-3.5 sm:p-4.5 border-b border-slate-200/90 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/90 flex flex-row items-center justify-between space-y-0 shrink-0">
          <div className="flex items-center gap-2 min-w-0 pr-2 flex-1">
            {isImage ? (
              <ImageIcon className="h-4.5 w-4.5 text-emerald-500 shrink-0" />
            ) : isPdf ? (
              <FileText className="h-4.5 w-4.5 text-rose-500 shrink-0" />
            ) : isVideo ? (
              <Video className="h-4.5 w-4.5 text-blue-500 shrink-0" />
            ) : isAudio ? (
              <Volume2 className="h-4.5 w-4.5 text-purple-500 shrink-0" />
            ) : (
              <FileText className="h-4.5 w-4.5 text-slate-500 shrink-0" />
            )}
            <DialogTitle className="text-xs sm:text-sm font-semibold truncate text-slate-900 dark:text-white min-w-0 flex-1">
              {fileName}
            </DialogTitle>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <Button
              variant="outline"
              size="sm"
              onClick={() => window.open(fileUrl, '_blank')}
              className="h-8 text-xs border-slate-200 dark:border-slate-700 px-2.5 sm:px-3 gap-1.5 cursor-pointer rounded-xl"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden xs:inline">Download</span>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={onClose}
              className="h-8 w-8 p-0 text-slate-500 hover:text-slate-800 dark:hover:text-white rounded-xl cursor-pointer"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </DialogHeader>

        {/* Modal Body Container with Strict Mobile Width Fitting */}
        <div className="p-2 sm:p-4 overflow-y-auto overflow-x-hidden flex-1 bg-slate-50/60 dark:bg-slate-950 flex items-center justify-center min-h-[260px] sm:min-h-[420px] max-h-[calc(92vh-75px)] w-full">
          {isImage && (
            <img
              src={fileUrl}
              alt={fileName}
              className="max-w-full max-h-[68vh] object-contain rounded-xl shadow-xs"
            />
          )}

          {isPdf && (
            <iframe
              src={`${fileUrl}#toolbar=0`}
              className="w-full h-[65vh] sm:h-[72vh] rounded-xl border border-slate-200 dark:border-slate-800 bg-white"
              title={fileName}
            />
          )}

          {isVideo && (
            <video controls className="w-full max-h-[68vh] rounded-xl shadow-xs bg-black">
              <source src={fileUrl} />
              Your browser does not support video playback.
            </video>
          )}

          {isAudio && (
            <div className="p-6 text-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 w-full max-w-sm shadow-xs">
              <Volume2 className="h-10 w-10 text-purple-500 mx-auto mb-2" />
              <p className="text-xs sm:text-sm font-semibold mb-4 truncate">{fileName}</p>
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
                  <span className="text-xs text-slate-400">Loading document...</span>
                </div>
              ) : textError ? (
                <div className="text-center py-12 text-rose-500 text-xs">{textError}</div>
              ) : (
                <pre className="p-3 sm:p-4 text-xs font-mono bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 rounded-xl border border-slate-200 dark:border-slate-800 overflow-x-auto max-h-[58vh] whitespace-pre-wrap break-all">
                  {textContent}
                </pre>
              )}
            </div>
          )}

          {isOffice && (
            <iframe
              src={`https://docs.google.com/viewer?url=${encodeURIComponent(fileUrl)}&embedded=true`}
              className="w-full h-[65vh] sm:h-[72vh] rounded-xl border border-slate-200 dark:border-slate-800 bg-white"
              title={fileName}
            />
          )}

          {!isImage && !isPdf && !isVideo && !isAudio && !isCodeOrText && !isOffice && (
            <div className="text-center py-10 px-4">
              <FileText className="h-10 w-10 text-slate-400 mx-auto mb-2" />
              <p className="text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-300">
                Direct in-browser preview not supported
              </p>
              <p className="text-[11px] text-slate-500 mt-1 mb-4">
                Please download the file to inspect it on your device.
              </p>
              <Button
                onClick={() => window.open(fileUrl, '_blank')}
                className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs h-9 cursor-pointer rounded-xl"
              >
                <Download className="h-3.5 w-3.5 mr-1.5" />
                Download Attachment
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

  // Filters and Sorting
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
        const { data: subData, error: sErr } = await supabase
          .from('assignment_submissions')
          .select('*')
          .eq('student_id', sProfile.id)
          .in('assignment_id', assignmentIds)

        if (sErr) console.warn('Could not load submissions:', sErr)
        subData?.forEach((s: any) => submissionsMap.set(s.assignment_id, s))
      }

      // 4. Resolve Teacher Display Names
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

      // 5. Structure Processed Assignments
      const processed: Assignment[] = targetedAssignments.map((a: any) => {
        let attachmentUrls = parseStringArray(a.attachment_urls)
        if (attachmentUrls.length === 0 && a.file_url) {
          attachmentUrls = [a.file_url]
        }
        let attachmentNames = parseStringArray(a.attachment_names)
        if (attachmentNames.length === 0 && a.file_name) {
          attachmentNames = [a.file_name]
        }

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
          const matchesTitle = a.title.toLowerCase().includes(q)
          const matchesSubj = a.subject.toLowerCase().includes(q)
          const matchesDesc = a.description.toLowerCase().includes(q)
          const matchesTeacher = (a.teacher_name || '').toLowerCase().includes(q)
          if (!matchesTitle && !matchesSubj && !matchesDesc && !matchesTeacher) return false
        }
        return true
      })
      .sort((a, b) => {
        if (sortBy === 'due-asc') {
          return new Date(a.due_date).getTime() - new Date(b.due_date).getTime()
        }
        if (sortBy === 'due-desc') {
          return new Date(b.due_date).getTime() - new Date(a.due_date).getTime()
        }
        if (sortBy === 'points-desc') {
          return Number(b.total_marks || 0) - Number(a.total_marks || 0)
        }
        if (sortBy === 'created-desc') {
          return new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        }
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
            title: `📥 New Homework Submitted`,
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
        <Badge className="bg-emerald-500/10 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 text-[10px] sm:text-xs font-semibold border border-emerald-300 dark:border-emerald-800 flex items-center gap-1 shadow-2xs py-0.5 px-2.5 rounded-full">
          <CheckCircle className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
          <span>Graded</span>
        </Badge>
      )
    }
    if (a.submission) {
      return (
        <Badge className="bg-blue-500/10 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 text-[10px] sm:text-xs font-semibold border border-blue-300 dark:border-blue-800 flex items-center gap-1 shadow-2xs py-0.5 px-2.5 rounded-full">
          <FileCheck2 className="h-3 w-3 text-blue-600 dark:text-blue-400" />
          <span>Turned In</span>
        </Badge>
      )
    }
    if (isPast(new Date(a.due_date))) {
      return (
        <Badge className="bg-rose-500/10 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 text-[10px] sm:text-xs font-semibold border border-rose-300 dark:border-rose-800 flex items-center gap-1 shadow-2xs py-0.5 px-2.5 rounded-full">
          <AlertCircle className="h-3 w-3 text-rose-600 dark:text-rose-400" />
          <span>Overdue</span>
        </Badge>
      )
    }
    return (
      <Badge className="bg-amber-500/10 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300 text-[10px] sm:text-xs font-semibold border border-amber-300 dark:border-amber-800 flex items-center gap-1 shadow-2xs py-0.5 px-2.5 rounded-full">
        <Clock className="h-3 w-3 text-amber-600 dark:text-amber-400" />
        <span>Due Soon</span>
      </Badge>
    )
  }

  const getDueLabel = (dueDateStr: string) => {
    const days = differenceInDays(new Date(dueDateStr), new Date())
    if (days < 0) return { label: 'Overdue', color: 'text-rose-600 dark:text-rose-400 font-bold' }
    if (days === 0) return { label: 'Due today', color: 'text-amber-600 dark:text-amber-400 font-bold' }
    if (days === 1) return { label: 'Due tomorrow', color: 'text-amber-600 dark:text-amber-400 font-semibold' }
    return { label: `${days} days left`, color: 'text-slate-600 dark:text-slate-400 font-medium' }
  }

  const isFiltering =
    searchQuery.trim() !== '' || subjectFilter !== 'all' || activeTab !== 'all'

  const handleResetFilters = () => {
    setSearchQuery('')
    setSubjectFilter('all')
    setActiveTab('all')
    setSortBy('due-asc')
  }

  if (loading && !refreshing) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col">
        <Header onLogout={handleLogout} />
        <div className="flex-1 flex items-center justify-center p-4">
          <div className="text-center">
            <Loader2 className="h-8 w-8 sm:h-10 sm:w-10 animate-spin text-emerald-600 mx-auto" />
            <p className="mt-3 text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400">
              Loading coursework...
            </p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <TooltipProvider delayDuration={150}>
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col transition-colors duration-300 overflow-x-hidden min-w-0">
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
              'flex-1 transition-all duration-300 overflow-x-hidden min-w-0',
              sidebarCollapsed ? 'lg:ml-20' : 'lg:ml-72'
            )}
          >
            {/* Main Content Area with Generous Header Breathing Space */}
            <main className="min-h-[calc(100vh-64px)] pt-20 sm:pt-24 lg:pt-28 pb-32 sm:pb-20 px-3.5 sm:px-6 lg:px-8 max-w-6xl mx-auto space-y-4 sm:space-y-6">
              
              {/* Breadcrumb Navigation */}
              <div className="flex items-center gap-1.5 text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
                <Link
                  href="/student"
                  className="hover:text-emerald-600 dark:hover:text-emerald-400 flex items-center gap-1 transition-colors"
                >
                  <Home className="h-3.5 w-3.5" />
                  <span>Dashboard</span>
                </Link>
                <ChevronRight className="h-3 w-3" />
                <span className="text-slate-900 dark:text-slate-200 font-semibold truncate">
                  Assignments &amp; Coursework
                </span>
              </div>

              {/* Page Header Banner */}
              <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h1 className="text-lg sm:text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white flex items-center gap-2 truncate">
                      <span>📚</span>
                      <span>Assignments</span>
                    </h1>
                    <Badge
                      variant="secondary"
                      className="bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-bold px-2 py-0.5 text-[11px] border-none"
                    >
                      {stats.total} Total
                    </Badge>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 truncate">
                    Assigned to <strong className="text-emerald-600 dark:text-emerald-400 font-semibold">{profile?.class}</strong> • Upload work &amp; track grades
                  </p>
                </div>
                <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleRefresh}
                    disabled={refreshing}
                    className="h-8.5 sm:h-9 text-xs px-3 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 gap-1.5 shadow-2xs cursor-pointer rounded-xl"
                  >
                    <RefreshCw className={cn('h-3.5 w-3.5', refreshing && 'animate-spin')} />
                    <span>Refresh</span>
                  </Button>
                </div>
              </div>

              {/* Mobile-Optimized Metric KPI Grid */}
              <div className="grid grid-cols-2 xs:grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5 sm:gap-3">
                <Card
                  onClick={() => setActiveTab('all')}
                  className={cn(
                    'cursor-pointer border rounded-2xl shadow-2xs transition-all active:scale-[0.98]',
                    activeTab === 'all'
                      ? 'border-blue-500 bg-blue-50/50 dark:bg-blue-950/40 ring-1 ring-blue-500/30'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
                  )}
                >
                  <CardContent className="p-3 sm:p-4 flex items-center justify-between">
                    <div>
                      <p className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 font-semibold uppercase tracking-wider">
                        Assigned
                      </p>
                      <p className="text-lg sm:text-2xl font-black text-slate-900 dark:text-white mt-0.5">
                        {stats.total}
                      </p>
                    </div>
                    <FileText className="h-5 w-5 sm:h-6 sm:w-6 text-blue-500/80 shrink-0" />
                  </CardContent>
                </Card>

                <Card
                  onClick={() => setActiveTab('pending')}
                  className={cn(
                    'cursor-pointer border rounded-2xl shadow-2xs transition-all active:scale-[0.98]',
                    activeTab === 'pending'
                      ? 'border-amber-500 bg-amber-50/60 dark:bg-amber-950/50 ring-1 ring-amber-500/30'
                      : 'border-amber-200/70 dark:border-amber-900/40 bg-amber-50/20 dark:bg-amber-950/10 hover:border-amber-300'
                  )}
                >
                  <CardContent className="p-3 sm:p-4 flex items-center justify-between">
                    <div>
                      <p className="text-[10px] sm:text-[11px] text-amber-700 dark:text-amber-400 font-semibold uppercase tracking-wider">
                        To Do
                      </p>
                      <p className="text-lg sm:text-2xl font-black text-amber-800 dark:text-amber-300 mt-0.5">
                        {stats.pending}
                      </p>
                    </div>
                    <Clock className="h-5 w-5 sm:h-6 sm:w-6 text-amber-500/80 shrink-0" />
                  </CardContent>
                </Card>

                <Card
                  onClick={() => setActiveTab('submitted')}
                  className={cn(
                    'cursor-pointer border rounded-2xl shadow-2xs transition-all active:scale-[0.98]',
                    activeTab === 'submitted'
                      ? 'border-blue-500 bg-blue-50/60 dark:bg-blue-950/50 ring-1 ring-blue-500/30'
                      : 'border-blue-200/70 dark:border-blue-900/40 bg-blue-50/20 dark:bg-blue-950/10 hover:border-blue-300'
                  )}
                >
                  <CardContent className="p-3 sm:p-4 flex items-center justify-between">
                    <div>
                      <p className="text-[10px] sm:text-[11px] text-blue-700 dark:text-blue-400 font-semibold uppercase tracking-wider">
                        Turned In
                      </p>
                      <p className="text-lg sm:text-2xl font-black text-blue-800 dark:text-blue-300 mt-0.5">
                        {stats.submitted}
                      </p>
                    </div>
                    <CheckCircle className="h-5 w-5 sm:h-6 sm:w-6 text-blue-500/80 shrink-0" />
                  </CardContent>
                </Card>

                <Card
                  onClick={() => setActiveTab('graded')}
                  className={cn(
                    'cursor-pointer border rounded-2xl shadow-2xs transition-all active:scale-[0.98]',
                    activeTab === 'graded'
                      ? 'border-emerald-500 bg-emerald-50/60 dark:bg-emerald-950/50 ring-1 ring-emerald-500/30'
                      : 'border-emerald-200/70 dark:border-emerald-900/40 bg-emerald-50/20 dark:bg-emerald-950/10 hover:border-emerald-300'
                  )}
                >
                  <CardContent className="p-3 sm:p-4 flex items-center justify-between">
                    <div>
                      <p className="text-[10px] sm:text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold uppercase tracking-wider">
                        Graded
                      </p>
                      <p className="text-lg sm:text-2xl font-black text-emerald-800 dark:text-emerald-300 mt-0.5">
                        {stats.graded}
                      </p>
                    </div>
                    <Award className="h-5 w-5 sm:h-6 sm:w-6 text-emerald-500/80 shrink-0" />
                  </CardContent>
                </Card>

                <Card
                  onClick={() => setActiveTab('overdue')}
                  className={cn(
                    'cursor-pointer border rounded-2xl shadow-2xs transition-all active:scale-[0.98] col-span-2 xs:col-span-2 sm:col-span-1',
                    activeTab === 'overdue'
                      ? 'border-rose-500 bg-rose-50/60 dark:bg-rose-950/50 ring-1 ring-rose-500/30'
                      : 'border-rose-200/70 dark:border-rose-900/40 bg-rose-50/20 dark:bg-rose-950/10 hover:border-rose-300'
                  )}
                >
                  <CardContent className="p-3 sm:p-4 flex items-center justify-between">
                    <div>
                      <p className="text-[10px] sm:text-[11px] text-rose-700 dark:text-rose-400 font-semibold uppercase tracking-wider">
                        Overdue
                      </p>
                      <p className="text-lg sm:text-2xl font-black text-rose-800 dark:text-rose-300 mt-0.5">
                        {stats.overdue}
                      </p>
                    </div>
                    <AlertCircle className="h-5 w-5 sm:h-6 sm:w-6 text-rose-500/80 shrink-0" />
                  </CardContent>
                </Card>
              </div>

              {/* Filter & Control Bar */}
              <div className="bg-white dark:bg-slate-900 p-3 sm:p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs space-y-3">
                {/* Status Tabs */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none -mx-1 px-1">
                  <button
                    onClick={() => setActiveTab('all')}
                    className={cn(
                      'px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all cursor-pointer shrink-0',
                      activeTab === 'all'
                        ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xs'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                    )}
                  >
                    All ({stats.total})
                  </button>
                  <button
                    onClick={() => setActiveTab('pending')}
                    className={cn(
                      'px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all cursor-pointer shrink-0',
                      activeTab === 'pending'
                        ? 'bg-amber-600 text-white shadow-xs'
                        : 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 hover:bg-amber-100'
                    )}
                  >
                    To Do ({stats.pending})
                  </button>
                  <button
                    onClick={() => setActiveTab('submitted')}
                    className={cn(
                      'px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all cursor-pointer shrink-0',
                      activeTab === 'submitted'
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-400 hover:bg-blue-100'
                    )}
                  >
                    Turned In ({stats.submitted})
                  </button>
                  <button
                    onClick={() => setActiveTab('graded')}
                    className={cn(
                      'px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all cursor-pointer shrink-0',
                      activeTab === 'graded'
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100'
                    )}
                  >
                    Graded ({stats.graded})
                  </button>
                  <button
                    onClick={() => setActiveTab('overdue')}
                    className={cn(
                      'px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all cursor-pointer shrink-0',
                      activeTab === 'overdue'
                        ? 'bg-rose-600 text-white shadow-xs'
                        : 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 hover:bg-rose-100'
                    )}
                  >
                    Overdue ({stats.overdue})
                  </button>
                </div>

                {/* Search Bar + Subject Filter & Sort Toolbar */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 pt-1 border-t border-slate-100 dark:border-slate-800">
                  <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                    <Input
                      placeholder="Search assignment title, topic or teacher..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-8.5 pr-8 h-9 text-xs bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 w-full rounded-xl"
                    />
                    {searchQuery && (
                      <button
                        onClick={() => setSearchQuery('')}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5"
                        aria-label="Clear search"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <Select value={subjectFilter} onValueChange={setSubjectFilter}>
                      <SelectTrigger className="flex-1 sm:w-[140px] h-9 text-xs bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 rounded-xl">
                        <SelectValue placeholder="All Subjects" />
                      </SelectTrigger>
                      <SelectContent className="bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800">
                        <SelectItem value="all" className="text-xs">All Subjects</SelectItem>
                        {availableSubjects.map((s) => (
                          <SelectItem key={s} value={s} className="text-xs">
                            {s}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>

                    <Select value={sortBy} onValueChange={(v: any) => setSortBy(v)}>
                      <SelectTrigger className="w-[130px] sm:w-[140px] h-9 text-xs bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 rounded-xl">
                        <SelectValue placeholder="Sort" />
                      </SelectTrigger>
                      <SelectContent className="bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800">
                        <SelectItem value="due-asc" className="text-xs">Due: Soonest</SelectItem>
                        <SelectItem value="due-desc" className="text-xs">Due: Latest</SelectItem>
                        <SelectItem value="points-desc" className="text-xs">Highest Marks</SelectItem>
                        <SelectItem value="created-desc" className="text-xs">Newest Added</SelectItem>
                      </SelectContent>
                    </Select>

                    {isFiltering && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={handleResetFilters}
                        className="h-9 px-2 text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer shrink-0 rounded-xl"
                      >
                        <FilterX className="h-3.5 w-3.5 mr-1" />
                        <span className="hidden xs:inline">Reset</span>
                      </Button>
                    )}
                  </div>
                </div>
              </div>

              {/* Assignments List / Empty State */}
              {filteredAssignments.length === 0 ? (
                <Card className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-2xl shadow-xs">
                  <CardContent className="text-center py-12 sm:py-16 px-4">
                    <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center mx-auto mb-3 text-slate-400">
                      <Inbox className="h-7 w-7" />
                    </div>
                    <h3 className="text-base font-bold text-slate-800 dark:text-slate-200">
                      No assignments found
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto leading-relaxed">
                      {activeTab === 'all'
                        ? `No coursework is currently published for ${profile?.class || 'your class'}.`
                        : `No ${activeTab} assignments matched your filters.`}
                    </p>
                    {isFiltering && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={handleResetFilters}
                        className="mt-4 text-xs h-8.5 rounded-xl cursor-pointer"
                      >
                        Reset all filters
                      </Button>
                    )}
                  </CardContent>
                </Card>
              ) : (
                <div className="space-y-3.5">
                  <AnimatePresence>
                    {filteredAssignments.map((assignment, idx) => {
                      const dueInfo = getDueLabel(assignment.due_date)
                      const isGraded = assignment.submission?.status === 'graded'
                      const isOverdue = !assignment.submission && isPast(new Date(assignment.due_date))
                      const files = parseAttachments(assignment)
                      const leftAccentClass = isGraded
                        ? 'border-l-emerald-500'
                        : assignment.submission
                        ? 'border-l-blue-500'
                        : isOverdue
                        ? 'border-l-rose-500'
                        : 'border-l-amber-500'

                      return (
                        <motion.div
                          key={assignment.id}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.98 }}
                          transition={{ delay: idx * 0.02 }}
                        >
                          {/* ========================================================= */}
                          {/* Restructured, Clean, Mobile-First Assignment Card        */}
                          {/* ========================================================= */}
                          <Card
                            className={cn(
                              'group border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-2xl shadow-2xs hover:shadow-md transition-all duration-200 overflow-hidden border-l-4',
                              leftAccentClass
                            )}
                          >
                            <CardContent className="p-4 sm:p-5 flex flex-col justify-between gap-3.5">
                              
                              {/* 1. Top Bar: Subject Badge + Status Badge */}
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  <div className="h-7 w-7 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                                    <BookOpen className="h-3.5 w-3.5" />
                                  </div>
                                  <Badge
                                    variant="outline"
                                    className="text-[11px] font-semibold border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 px-2 py-0.5 truncate"
                                  >
                                    {assignment.subject}
                                  </Badge>
                                </div>
                                <div className="shrink-0">
                                  {getStatusBadge(assignment)}
                                </div>
                              </div>

                              {/* 2. Title & Description */}
                              <div className="space-y-1">
                                <h3 className="font-bold text-base sm:text-lg text-slate-900 dark:text-white leading-snug group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                                  {assignment.title}
                                </h3>
                                {assignment.description && (
                                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                                    {assignment.description}
                                  </p>
                                )}
                              </div>

                              {/* 3. Metadata Bar (Instructor & Total Marks) */}
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-slate-500 dark:text-slate-400 pt-0.5">
                                {assignment.teacher_name && (
                                  <span className="flex items-center gap-1.5">
                                    <User className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                                    <span className="truncate max-w-[150px] sm:max-w-none">{assignment.teacher_name}</span>
                                  </span>
                                )}
                                <span className="text-slate-300 dark:text-slate-700">•</span>
                                <span className="flex items-center gap-1.5 font-semibold text-amber-600 dark:text-amber-400">
                                  <Award className="h-3.5 w-3.5 shrink-0" />
                                  <span>{assignment.total_marks} Marks</span>
                                </span>
                                {files.length > 0 && (
                                  <>
                                    <span className="text-slate-300 dark:text-slate-700">•</span>
                                    <span className="flex items-center gap-1.5 font-medium text-blue-600 dark:text-blue-400">
                                      <Paperclip className="h-3.5 w-3.5 shrink-0" />
                                      <span>{files.length} material{files.length > 1 ? 's' : ''}</span>
                                    </span>
                                  </>
                                )}
                              </div>

                              {/* 4. Non-Overflowing Attached Materials Preview Chips */}
                              {files.length > 0 && (
                                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                                  {files.slice(0, 2).map((file, fIdx) => (
                                    <button
                                      key={fIdx}
                                      type="button"
                                      onClick={() => setPreviewFile({ url: file.url, name: file.name })}
                                      className="flex items-center gap-1.5 bg-slate-100/90 hover:bg-blue-50 dark:bg-slate-800/80 dark:hover:bg-slate-800 border border-slate-200/80 dark:border-slate-700 rounded-lg px-2.5 py-1 text-xs text-slate-700 dark:text-slate-300 transition-colors max-w-[180px] truncate cursor-pointer active:scale-95"
                                    >
                                      {getFileIcon(file.extension)}
                                      <span className="truncate">{file.name}</span>
                                    </button>
                                  ))}
                                  {files.length > 2 && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setSelectedAssignment(assignment)
                                        setShowDetailsDialog(true)
                                      }}
                                      className="text-[11px] font-medium text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 rounded-lg px-2 py-1 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                                    >
                                      +{files.length - 2} more
                                    </button>
                                  )}
                                </div>
                              )}

                              {/* 5. Graded Score / Feedback Highlight (if graded) */}
                              {isGraded && assignment.submission?.score !== undefined && (
                                <div className="p-3 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800/60 flex items-center justify-between gap-2 text-xs">
                                  <div className="min-w-0">
                                    <p className="font-bold text-emerald-900 dark:text-emerald-200 flex items-center gap-1.5 text-xs sm:text-sm">
                                      <Sparkles className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                      <span>Score: {assignment.submission.score} / {assignment.total_marks} marks</span>
                                    </p>
                                    {assignment.submission.feedback && (
                                      <p className="text-slate-600 dark:text-slate-300 mt-1 italic text-xs line-clamp-1">
                                        &quot;{assignment.submission.feedback}&quot;
                                      </p>
                                    )}
                                  </div>
                                  <span className="text-xs font-black text-emerald-700 dark:text-emerald-300 bg-white dark:bg-slate-900 px-2.5 py-1 rounded-lg border border-emerald-200 dark:border-emerald-800 shrink-0">
                                    {Math.round((assignment.submission.score / assignment.total_marks) * 100)}%
                                  </span>
                                </div>
                              )}

                              {/* 6. Card Bottom Row: Clean Due Date + Action Buttons */}
                              <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex flex-col xs:flex-row items-stretch xs:items-center justify-between gap-2.5">
                                <div className="flex items-center gap-2 text-xs">
                                  <Calendar className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                                  <span className="text-slate-500 dark:text-slate-400">
                                    Due <strong className="text-slate-700 dark:text-slate-200 font-medium">{format(new Date(assignment.due_date), 'MMM dd, yyyy')}</strong>
                                  </span>
                                  <span className={cn('text-[11px] px-1.5 py-0.2 rounded font-semibold', dueInfo.color)}>
                                    ({dueInfo.label})
                                  </span>
                                </div>

                                <div className="flex items-center gap-2 shrink-0 self-end xs:self-auto w-full xs:w-auto">
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => {
                                      setSelectedAssignment(assignment)
                                      setShowDetailsDialog(true)
                                    }}
                                    className="flex-1 xs:flex-none h-8.5 text-xs px-3 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-xl gap-1.5 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800"
                                  >
                                    <Eye className="h-3.5 w-3.5" />
                                    <span>Details</span>
                                  </Button>
                                  {!assignment.submission && (
                                    <Button
                                      size="sm"
                                      onClick={() => {
                                        setSelectedAssignment(assignment)
                                        setShowSubmitDialog(true)
                                      }}
                                      className="flex-1 xs:flex-none h-8.5 text-xs px-3.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl gap-1.5 shadow-2xs cursor-pointer active:scale-98"
                                    >
                                      <Upload className="h-3.5 w-3.5" />
                                      <span>Turn In</span>
                                    </Button>
                                  )}
                                </div>
                              </div>

                            </CardContent>
                          </Card>
                        </motion.div>
                      )
                    })}
                  </AnimatePresence>
                </div>
              )}
            </main>
          </div>
        </div>

        {/* ==================================================================== */}
        {/* Assignment Details Dialog                                            */}
        {/* ==================================================================== */}
        <Dialog open={showDetailsDialog} onOpenChange={setShowDetailsDialog}>
          <DialogContent className="max-w-2xl w-[94vw] max-h-[88vh] overflow-hidden flex flex-col rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-0 shadow-2xl">
            {selectedAssignment && (
              <>
                {/* Header */}
                <div className="p-4 sm:p-6 pb-3 sm:pb-4 border-b border-slate-100 dark:border-slate-800 shrink-0 bg-slate-50/80 dark:bg-slate-900/90 backdrop-blur-xs">
                  <div className="flex items-start gap-2.5 sm:gap-3 pr-6">
                    <div className="h-10 w-10 rounded-2xl bg-blue-50 dark:bg-blue-950/60 flex items-center justify-center shrink-0 text-blue-600 dark:text-blue-400 mt-0.5">
                      <BookOpen className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <DialogTitle className="text-base sm:text-lg font-bold text-slate-900 dark:text-white uppercase tracking-tight leading-snug break-words">
                        {selectedAssignment.title}
                      </DialogTitle>
                      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                        <Badge
                          variant="secondary"
                          className="bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-semibold text-[11px] border-none px-2 py-0.5"
                        >
                          {selectedAssignment.subject}
                        </Badge>
                        <span>•</span>
                        <span className="font-semibold text-amber-600 dark:text-amber-400 flex items-center gap-1">
                          <Award className="h-3 w-3" />
                          {selectedAssignment.total_marks} Marks
                        </span>
                        {selectedAssignment.teacher_name && (
                          <>
                            <span>•</span>
                            <span className="truncate max-w-[150px] sm:max-w-none">
                              Instructor: {selectedAssignment.teacher_name}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Body Content - Zero Horizontal Overflow with Truncate Handling */}
                <div className="p-4 sm:p-6 overflow-y-auto overflow-x-hidden space-y-4 flex-1 text-xs sm:text-sm">
                  
                  {/* Due Date Indicator */}
                  <div className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 text-xs">
                    <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                      <Calendar className="h-4 w-4 text-blue-500 shrink-0" />
                      <span>Due: <strong className="text-slate-900 dark:text-white">{format(new Date(selectedAssignment.due_date), 'MMM dd, yyyy')}</strong></span>
                    </div>
                    {getStatusBadge(selectedAssignment)}
                  </div>

                  {/* Overview Section */}
                  {selectedAssignment.description && (
                    <div className="space-y-1.5">
                      <h4 className="font-bold text-slate-800 dark:text-slate-200 text-xs uppercase tracking-wider flex items-center gap-1.5 px-0.5">
                        Overview
                      </h4>
                      <div className="text-slate-700 dark:text-slate-300 bg-slate-50/80 dark:bg-slate-800/50 p-3.5 sm:p-4 rounded-2xl border border-slate-100 dark:border-slate-800 whitespace-pre-wrap break-words leading-relaxed text-xs sm:text-sm">
                        {selectedAssignment.description}
                      </div>
                    </div>
                  )}

                  {/* Instructions Section */}
                  {selectedAssignment.instructions && (
                    <div className="space-y-1.5">
                      <h4 className="font-bold text-slate-800 dark:text-slate-200 text-xs uppercase tracking-wider flex items-center gap-1.5 px-0.5">
                        Instructions
                      </h4>
                      <div className="text-slate-700 dark:text-slate-300 bg-slate-50/80 dark:bg-slate-800/50 p-3.5 sm:p-4 rounded-2xl border border-slate-100 dark:border-slate-800 whitespace-pre-wrap break-words leading-relaxed text-xs sm:text-sm">
                        {selectedAssignment.instructions}
                      </div>
                    </div>
                  )}

                  {/* Study Materials / Attachments */}
                  {selectedAssignment.attachment_urls && selectedAssignment.attachment_urls.length > 0 && (
                    <div className="space-y-2 pt-1">
                      <h4 className="font-bold text-slate-800 dark:text-slate-200 text-xs uppercase tracking-wider flex items-center gap-1.5 px-0.5">
                        <Paperclip className="h-3.5 w-3.5 text-blue-500" />
                        Study Materials ({selectedAssignment.attachment_urls.length})
                      </h4>
                      <div className="space-y-2">
                        {selectedAssignment.attachment_urls.map((url, i) => {
                          const name =
                            selectedAssignment.attachment_names?.[i] ||
                            url.split('/').pop()?.replace(/^\d+_/, '') ||
                            `Attachment ${i + 1}`
                          const extension = name.split('.').pop()?.toLowerCase() || ''
                          return (
                            <div
                              key={i}
                              className="flex items-center justify-between p-3 rounded-2xl bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 gap-2.5 min-w-0 w-full hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
                            >
                              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                <div className="p-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 shrink-0">
                                  {getFileIcon(extension)}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <p
                                    className="font-medium text-xs sm:text-sm text-slate-800 dark:text-slate-200 truncate min-w-0"
                                    title={name}
                                  >
                                    {name}
                                  </p>
                                  <p className="text-[10px] text-slate-400 dark:text-slate-500 uppercase font-mono mt-0.5">
                                    {extension || 'FILE'}
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => setPreviewFile({ url, name })}
                                  className="h-8 text-xs px-2.5 gap-1 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 rounded-xl cursor-pointer"
                                >
                                  <Eye className="h-3.5 w-3.5" />
                                  <span className="hidden xs:inline">Preview</span>
                                </Button>
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  onClick={() => window.open(url, '_blank')}
                                  className="h-8 text-xs px-2.5 gap-1 bg-slate-200/80 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl cursor-pointer"
                                >
                                  <Download className="h-3.5 w-3.5" />
                                  <span className="hidden xs:inline">Download</span>
                                </Button>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  )}

                  {/* Submission Status Indicator if Already Turned In */}
                  {selectedAssignment.submission && (
                    <div className="p-3.5 rounded-2xl bg-blue-50/80 dark:bg-blue-950/40 border border-blue-200/80 dark:border-blue-900/60 flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2 text-blue-900 dark:text-blue-300 min-w-0 flex-1 pr-2">
                        <FileCheck2 className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
                        <span className="truncate">
                          Turned in on {format(new Date(selectedAssignment.submission.submitted_at), 'MMM dd, yyyy')}
                        </span>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          setPreviewFile({
                            url: selectedAssignment.submission!.file_url,
                            name: selectedAssignment.submission!.file_name,
                          })
                        }
                        className="h-7 text-xs border-blue-300 dark:border-blue-800 text-blue-700 dark:text-blue-300 rounded-lg shrink-0 cursor-pointer"
                      >
                        View Work
                      </Button>
                    </div>
                  )}
                </div>

                {/* Dialog Footer */}
                <div className="p-3 sm:p-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2 bg-slate-50/80 dark:bg-slate-900/90 shrink-0">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setShowDetailsDialog(false)}
                    className="h-9 px-4 text-xs rounded-xl cursor-pointer"
                  >
                    Close
                  </Button>
                  {!selectedAssignment.submission && (
                    <Button
                      size="sm"
                      onClick={() => {
                        setShowDetailsDialog(false)
                        setShowSubmitDialog(true)
                      }}
                      className="h-9 px-4 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl gap-1.5 shadow-2xs cursor-pointer"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      <span>Turn In Work</span>
                    </Button>
                  )}
                </div>
              </>
            )}
          </DialogContent>
        </Dialog>

        {/* ==================================================================== */}
        {/* Turn In Homework Submission Dialog                                   */}
        {/* ==================================================================== */}
        <Dialog open={showSubmitDialog} onOpenChange={setShowSubmitDialog}>
          <DialogContent className="max-w-md w-[94vw] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-6 shadow-2xl">
            <DialogHeader>
              <DialogTitle className="text-base sm:text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Upload className="h-5 w-5 text-emerald-600 shrink-0" />
                <span>Turn In Assignment</span>
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500 dark:text-slate-400">
                {selectedAssignment?.title} ({selectedAssignment?.subject})
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3.5 py-2">
              <div className="border-2 border-dashed border-slate-200 dark:border-slate-700 rounded-xl p-5 text-center hover:border-emerald-500 transition-colors bg-slate-50/50 dark:bg-slate-800/30">
                <input
                  type="file"
                  id="turnin-file"
                  onChange={handleFileSelect}
                  className="hidden"
                  accept=".pdf,.doc,.docx,.txt,.jpg,.jpeg,.png,.ppt,.pptx,.xlsx,.xls,.zip"
                />
                <label htmlFor="turnin-file" className="cursor-pointer block">
                  <Upload className="h-8 w-8 text-slate-400 mx-auto mb-2" />
                  <p className="text-xs sm:text-sm font-semibold text-emerald-600 dark:text-emerald-400">
                    {selectedFile ? selectedFile.name : 'Tap to select your coursework file'}
                  </p>
                  <p className="text-[10px] text-slate-400 mt-1">
                    PDF, Word, Excel, PowerPoint, Text, Images (Max 20MB)
                  </p>
                </label>
              </div>
              {selectedFile && (
                <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs">
                  <span className="font-mono truncate max-w-[200px] xs:max-w-[240px]">
                    {selectedFile.name}
                  </span>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setSelectedFile(null)}
                    className="h-6 w-6 p-0 text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </Button>
                </div>
              )}
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowSubmitDialog(false)}
                disabled={submitting}
                className="h-9 text-xs cursor-pointer rounded-xl"
              >
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={handleSubmitAssignment}
                disabled={!selectedFile || submitting}
                className="h-9 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white gap-1 cursor-pointer rounded-xl"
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