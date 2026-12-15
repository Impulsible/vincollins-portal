// app/student/assignments/page.tsx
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
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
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
  AlertTriangle,
} from 'lucide-react'
import { format, isPast, differenceInDays } from 'date-fns'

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

// ── Universal In-App File Preview Modal ──────────────────────────────────────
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
      <DialogContent className="max-w-[95vw] sm:max-w-2xl md:max-w-4xl max-h-[90vh] overflow-hidden rounded-2xl p-0 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xl">
        <DialogHeader className="p-3.5 sm:p-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/90 flex flex-row items-center justify-between space-y-0">
          <div className="flex items-center gap-2 min-w-0 pr-2">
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
            <DialogTitle className="text-xs sm:text-sm font-semibold truncate text-slate-900 dark:text-white">
              {fileName}
            </DialogTitle>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <Button
              variant="outline"
              size="sm"
              onClick={() => window.open(fileUrl, '_blank')}
              className="h-7 sm:h-8 text-xs border-slate-200 dark:border-slate-700 px-2 sm:px-3 gap-1"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden xs:inline">Download</span>
            </Button>
          </div>
        </DialogHeader>

        <div className="p-3 sm:p-4 overflow-auto max-h-[calc(90vh-70px)] bg-slate-50 dark:bg-slate-950 flex items-center justify-center min-h-[300px] sm:min-h-[420px]">
          {isImage && (
            <img
              src={fileUrl}
              alt={fileName}
              className="max-w-full max-h-[65vh] object-contain rounded-lg shadow-sm"
            />
          )}

          {isPdf && (
            <iframe
              src={`${fileUrl}#toolbar=0`}
              className="w-full h-[65vh] rounded-lg border border-slate-200 dark:border-slate-800 bg-white"
              title={fileName}
            />
          )}

          {isVideo && (
            <video controls className="w-full max-h-[65vh] rounded-lg shadow-sm bg-black">
              <source src={fileUrl} />
              Your browser does not support video playback.
            </video>
          )}

          {isAudio && (
            <div className="p-6 sm:p-8 text-center bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 w-full max-w-sm">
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
                <pre className="p-3 sm:p-4 text-xs font-mono bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 rounded-lg border border-slate-200 dark:border-slate-800 overflow-auto max-h-[55vh] whitespace-pre-wrap">
                  {textContent}
                </pre>
              )}
            </div>
          )}

          {isOffice && (
            <iframe
              src={`https://docs.google.com/viewer?url=${encodeURIComponent(fileUrl)}&embedded=true`}
              className="w-full h-[65vh] rounded-lg border border-slate-200 dark:border-slate-800 bg-white"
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
                Please download the file to view it on your device.
              </p>
              <Button
                onClick={() => window.open(fileUrl, '_blank')}
                className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs h-8 sm:h-9"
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

export default function StudentAssignmentsPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [profile, setProfile] = useState<StudentProfile | null>(null)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)

  const [activeTab, setActiveTab] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [subjectFilter, setSubjectFilter] = useState<string>('all')

  const [assignments, setAssignments] = useState<Assignment[]>([])
  const [availableSubjects, setAvailableSubjects] = useState<string[]>([])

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
      const { data: { session } } = await supabase.auth.getSession()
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
        let attachmentUrls: string[] = []
        if (Array.isArray(a.attachment_urls)) {
          attachmentUrls = a.attachment_urls
        } else if (typeof a.attachment_urls === 'string') {
          try {
            const parsed = JSON.parse(a.attachment_urls)
            if (Array.isArray(parsed)) attachmentUrls = parsed
          } catch {
            if (a.attachment_urls.startsWith('{') && a.attachment_urls.endsWith('}')) {
              attachmentUrls = a.attachment_urls.slice(1, -1).split(',').map((s: string) => s.replace(/^["']|["']$/g, '').trim())
            } else {
              attachmentUrls = [a.attachment_urls]
            }
          }
        }
        if (attachmentUrls.length === 0 && a.file_url) {
          attachmentUrls = [a.file_url]
        }

        let attachmentNames: string[] = []
        if (Array.isArray(a.attachment_names)) {
          attachmentNames = a.attachment_names
        } else if (typeof a.attachment_names === 'string') {
          try {
            const parsed = JSON.parse(a.attachment_names)
            if (Array.isArray(parsed)) attachmentNames = parsed
          } catch {
            if (a.attachment_names.startsWith('{') && a.attachment_names.endsWith('}')) {
              attachmentNames = a.attachment_names.slice(1, -1).split(',').map((s: string) => s.replace(/^["']|["']$/g, '').trim())
            } else {
              attachmentNames = [a.attachment_names]
            }
          }
        }

        return {
          id: a.id,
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
          submission: submissionsMap.get(a.id),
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
    return assignments.filter((a) => {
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
        if (!matchesTitle && !matchesSubj && !matchesDesc) return false
      }
      return true
    })
  }, [assignments, activeTab, subjectFilter, searchQuery])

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

      const { data: { publicUrl } } = supabase.storage
        .from('assignment-files')
        .getPublicUrl(filePath)

      const nowIso = new Date().toISOString()

      const { error: dbError } = await supabase
        .from('assignment_submissions')
        .insert({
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
        <Badge className="bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 text-[10px] sm:text-xs font-semibold border border-emerald-200 dark:border-emerald-800 flex items-center gap-1 shadow-2xs">
          <CheckCircle className="h-3 w-3" />
          <span>Graded</span>
        </Badge>
      )
    }
    if (a.submission) {
      return (
        <Badge className="bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 text-[10px] sm:text-xs font-semibold border border-blue-200 dark:border-blue-800 flex items-center gap-1 shadow-2xs">
          <FileCheck2 className="h-3 w-3" />
          <span>Turned In</span>
        </Badge>
      )
    }
    if (isPast(new Date(a.due_date))) {
      return (
        <Badge className="bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 text-[10px] sm:text-xs font-semibold border border-rose-200 dark:border-rose-800 flex items-center gap-1 shadow-2xs">
          <AlertCircle className="h-3 w-3" />
          <span>Overdue</span>
        </Badge>
      )
    }
    return (
      <Badge className="bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-[10px] sm:text-xs font-semibold border border-amber-200 dark:border-amber-800 flex items-center gap-1 shadow-2xs">
        <Clock className="h-3 w-3" />
        <span>Due Soon</span>
      </Badge>
    )
  }

  const getDueLabel = (dueDateStr: string) => {
    const days = differenceInDays(new Date(dueDateStr), new Date())
    if (days < 0) return { label: 'Overdue', color: 'text-rose-600 dark:text-rose-400 font-bold' }
    if (days === 0) return { label: 'Due today', color: 'text-amber-600 dark:text-amber-400 font-bold' }
    if (days === 1) return { label: 'Due tomorrow', color: 'text-amber-600 dark:text-amber-400 font-semibold' }
    return { label: `${days} days left`, color: 'text-slate-500 dark:text-slate-400 font-medium' }
  }

  if (loading && !refreshing) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col">
        <Header onLogout={handleLogout} />
        <div className="flex-1 flex items-center justify-center p-4">
          <div className="text-center">
            <Loader2 className="h-8 w-8 sm:h-10 sm:w-10 animate-spin text-emerald-600 mx-auto" />
            <p className="mt-3 text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400">
              Loading your coursework...
            </p>
          </div>
        </div>
      </div>
    )
  }

  return (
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
          <main className="min-h-[calc(100vh-64px)] pt-18 sm:pt-20 lg:pt-24 pb-32 sm:pb-20 px-3 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-4 sm:space-y-6">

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
                Coursework
              </span>
            </div>

            {/* Page Header Banner */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
              <div className="min-w-0">
                <h1 className="text-xl sm:text-2xl lg:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white flex items-center gap-2 truncate">
                  <span>📚</span>
                  <span>Coursework &amp; Homework</span>
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 truncate">
                  Assigned to <strong className="text-emerald-600 dark:text-emerald-400">{profile?.class}</strong> • Upload work &amp; track grades
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleRefresh}
                  disabled={refreshing}
                  className="h-8 sm:h-9 text-xs px-2.5 sm:px-3 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 gap-1.5 shadow-2xs"
                >
                  <RefreshCw className={cn('h-3.5 w-3.5', refreshing && 'animate-spin')} />
                  <span>Refresh</span>
                </Button>
              </div>
            </div>

            {/* Metric KPI Counter Cards (Clean 2-to-5 Column Grid) */}
            <div className="grid grid-cols-2 xs:grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2 sm:gap-3">
              <Card
                onClick={() => setActiveTab('all')}
                className={cn(
                  'cursor-pointer border rounded-xl shadow-2xs transition-all hover:border-blue-400',
                  activeTab === 'all'
                    ? 'border-blue-500 bg-blue-50/40 dark:bg-blue-950/30'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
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
                  <FileText className="h-6 w-6 text-blue-500/80 shrink-0" />
                </CardContent>
              </Card>

              <Card
                onClick={() => setActiveTab('pending')}
                className={cn(
                  'cursor-pointer border rounded-xl shadow-2xs transition-all hover:border-amber-400',
                  activeTab === 'pending'
                    ? 'border-amber-500 bg-amber-50/50 dark:bg-amber-950/40'
                    : 'border-amber-200/70 dark:border-amber-900/40 bg-amber-50/20 dark:bg-amber-950/10'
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
                  <Clock className="h-6 w-6 text-amber-500/80 shrink-0" />
                </CardContent>
              </Card>

              <Card
                onClick={() => setActiveTab('submitted')}
                className={cn(
                  'cursor-pointer border rounded-xl shadow-2xs transition-all hover:border-blue-400',
                  activeTab === 'submitted'
                    ? 'border-blue-500 bg-blue-50/50 dark:bg-blue-950/40'
                    : 'border-blue-200/70 dark:border-blue-900/40 bg-blue-50/20 dark:bg-blue-950/10'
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
                  <CheckCircle className="h-6 w-6 text-blue-500/80 shrink-0" />
                </CardContent>
              </Card>

              <Card
                onClick={() => setActiveTab('graded')}
                className={cn(
                  'cursor-pointer border rounded-xl shadow-2xs transition-all hover:border-emerald-400',
                  activeTab === 'graded'
                    ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/40'
                    : 'border-emerald-200/70 dark:border-emerald-900/40 bg-emerald-50/20 dark:bg-emerald-950/10'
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
                  <Award className="h-6 w-6 text-emerald-500/80 shrink-0" />
                </CardContent>
              </Card>

              <Card
                onClick={() => setActiveTab('overdue')}
                className={cn(
                  'cursor-pointer border rounded-xl shadow-2xs transition-all hover:border-rose-400 col-span-2 xs:col-span-2 sm:col-span-1',
                  activeTab === 'overdue'
                    ? 'border-rose-500 bg-rose-50/50 dark:bg-rose-950/40'
                    : 'border-rose-200/70 dark:border-rose-900/40 bg-rose-50/20 dark:bg-rose-950/10'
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
                  <AlertCircle className="h-6 w-6 text-rose-500/80 shrink-0" />
                </CardContent>
              </Card>
            </div>

            {/* Filter & Search Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-white dark:bg-slate-900 p-2.5 sm:p-3 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs">
              {/* Horizontal Scrollable Tabs on Mobile */}
              <div className="overflow-x-auto scrollbar-none -mx-1 px-1">
                <Tabs value={activeTab} onValueChange={setActiveTab} className="w-auto">
                  <TabsList className="bg-slate-100 dark:bg-slate-800 p-1 flex h-auto shrink-0 space-x-1">
                    <TabsTrigger value="all" className="text-xs px-2.5 py-1 whitespace-nowrap">
                      All ({stats.total})
                    </TabsTrigger>
                    <TabsTrigger value="pending" className="text-xs px-2.5 py-1 whitespace-nowrap">
                      To Do ({stats.pending})
                    </TabsTrigger>
                    <TabsTrigger value="submitted" className="text-xs px-2.5 py-1 whitespace-nowrap">
                      Submitted ({stats.submitted})
                    </TabsTrigger>
                    <TabsTrigger value="graded" className="text-xs px-2.5 py-1 whitespace-nowrap">
                      Graded ({stats.graded})
                    </TabsTrigger>
                    <TabsTrigger value="overdue" className="text-xs px-2.5 py-1 whitespace-nowrap">
                      Overdue ({stats.overdue})
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>

              {/* Search & Subject Selectors */}
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <div className="relative flex-1 sm:w-56">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                  <Input
                    placeholder="Search coursework..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-8 h-8 sm:h-9 text-xs bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 w-full"
                  />
                </div>

                <Select value={subjectFilter} onValueChange={setSubjectFilter}>
                  <SelectTrigger className="w-[125px] sm:w-[140px] h-8 sm:h-9 text-xs bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 shrink-0">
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
              </div>
            </div>

            {/* Assignments List / Empty State */}
            {filteredAssignments.length === 0 ? (
              <Card className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-2xl shadow-xs">
                <CardContent className="text-center py-14 sm:py-16 px-4">
                  <div className="w-14 h-14 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center mx-auto mb-3 text-slate-400">
                    <Inbox className="h-7 w-7" />
                  </div>
                  <h3 className="text-base font-bold text-slate-800 dark:text-slate-200">
                    No coursework found
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto leading-relaxed">
                    {activeTab === 'all'
                      ? `No homework is currently published for ${profile?.class || 'your class'}.`
                      : `No ${activeTab} assignments matched your search filters.`}
                  </p>
                  {(activeTab !== 'all' || subjectFilter !== 'all' || searchQuery) && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setActiveTab('all')
                        setSubjectFilter('all')
                        setSearchQuery('')
                      }}
                      className="mt-4 text-xs h-8"
                    >
                      Reset filters
                    </Button>
                  )}
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-3">
                <AnimatePresence>
                  {filteredAssignments.map((assignment, idx) => {
                    const dueInfo = getDueLabel(assignment.due_date)
                    const isGraded = assignment.submission?.status === 'graded'

                    return (
                      <motion.div
                        key={assignment.id}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.98 }}
                        transition={{ delay: idx * 0.02 }}
                      >
                        <Card className="border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl shadow-2xs hover:shadow-md transition-shadow overflow-hidden">
                          <CardContent className="p-3.5 sm:p-5">
                            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 sm:gap-4">

                              {/* Left Meta & Subject Information */}
                              <div className="flex-1 min-w-0">
                                <div className="flex items-start gap-2.5 sm:gap-3.5">
                                  <div className="h-9 w-9 sm:h-10 sm:w-10 rounded-xl bg-purple-100/70 dark:bg-purple-950/60 flex items-center justify-center shrink-0 text-purple-700 dark:text-purple-300 font-bold">
                                    <BookOpen className="h-4.5 w-4.5 sm:h-5 sm:w-5" />
                                  </div>

                                  <div className="flex-1 min-w-0">
                                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mb-1">
                                      <h3 className="font-bold text-sm sm:text-base text-slate-900 dark:text-white truncate max-w-full">
                                        {assignment.title}
                                      </h3>

                                      {assignment.attachment_urls && assignment.attachment_urls.length > 0 && (
                                        <Badge
                                          variant="secondary"
                                          className="text-[10px] bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-900 px-1.5 py-0.2 shrink-0"
                                        >
                                          <Paperclip className="h-2.5 w-2.5 mr-1" />
                                          {assignment.file_count || assignment.attachment_urls.length} file(s)
                                        </Badge>
                                      )}
                                    </div>

                                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
                                      <Badge variant="outline" className="text-[10px] px-1.5 py-0 font-semibold border-slate-300 dark:border-slate-700">
                                        {assignment.subject}
                                      </Badge>
                                      <span>•</span>
                                      <span className="flex items-center gap-1 truncate max-w-[140px] xs:max-w-none">
                                        <User className="h-3 w-3 shrink-0" />
                                        <span className="truncate">{assignment.teacher_name}</span>
                                      </span>
                                      <span>•</span>
                                      <span className="flex items-center gap-1 shrink-0 font-medium">
                                        <Award className="h-3 w-3 text-amber-500 shrink-0" />
                                        {assignment.total_marks} Marks
                                      </span>
                                    </div>
                                  </div>
                                </div>
                              </div>

                              {/* Right Due Status & Actions */}
                              <div className="flex flex-row sm:flex-col items-center sm:items-end justify-between sm:justify-start gap-2 pt-2.5 sm:pt-0 border-t sm:border-t-0 border-slate-100 dark:border-slate-800">
                                <div className="text-left sm:text-right">
                                  <div className="flex items-center gap-1.5 sm:justify-end">
                                    <span className={cn('text-[11px] sm:text-xs', dueInfo.color)}>
                                      {dueInfo.label}
                                    </span>
                                    {getStatusBadge(assignment)}
                                  </div>
                                  <p className="text-[10px] sm:text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">
                                    Due: {format(new Date(assignment.due_date), 'MMM dd, yyyy')}
                                  </p>
                                </div>

                                <div className="flex items-center gap-1.5 mt-0.5">
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => {
                                      setSelectedAssignment(assignment)
                                      setShowDetailsDialog(true)
                                    }}
                                    className="h-7 sm:h-8 text-xs px-2.5 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 gap-1"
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
                                      className="h-7 sm:h-8 text-xs px-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold gap-1 shadow-2xs"
                                    >
                                      <Upload className="h-3.5 w-3.5" />
                                      <span>Turn In</span>
                                    </Button>
                                  )}
                                </div>
                              </div>
                            </div>

                            {/* Graded Performance Feedback Bar */}
                            {isGraded && assignment.submission?.score !== undefined && (
                              <div className="mt-3 p-2.5 sm:p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-900/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <Sparkles className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                    <span className="font-bold text-emerald-900 dark:text-emerald-200 text-xs sm:text-sm">
                                      Score: {assignment.submission.score} / {assignment.total_marks} marks
                                    </span>
                                  </div>
                                  {assignment.submission.feedback && (
                                    <p className="text-slate-600 dark:text-slate-300 mt-1 italic text-[11px] sm:text-xs line-clamp-2">
                                      &quot;{assignment.submission.feedback}&quot;
                                    </p>
                                  )}
                                </div>

                                <span className="text-xs font-black text-emerald-700 dark:text-emerald-300 bg-white dark:bg-slate-900 px-2.5 py-1 rounded-lg border border-emerald-200 dark:border-emerald-800 shrink-0 w-fit">
                                  {Math.round((assignment.submission.score / assignment.total_marks) * 100)}%
                                </span>
                              </div>
                            )}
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

      {/* Assignment Details Dialog */}
      <Dialog open={showDetailsDialog} onOpenChange={setShowDetailsDialog}>
        <DialogContent className="max-w-2xl w-[94vw] max-h-[85vh] overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-6 shadow-2xl">
          {selectedAssignment && (
            <>
              <DialogHeader className="pb-3 border-b border-slate-100 dark:border-slate-800">
                <DialogTitle className="text-base sm:text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <BookOpen className="h-5 w-5 text-emerald-600 shrink-0" />
                  <span className="truncate">{selectedAssignment.title}</span>
                </DialogTitle>
                <DialogDescription className="text-xs text-slate-500 dark:text-slate-400">
                  {selectedAssignment.subject} • {selectedAssignment.total_marks} Marks • Instructor: {selectedAssignment.teacher_name}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-3.5 py-2 text-xs sm:text-sm">
                {selectedAssignment.description && (
                  <div>
                    <h4 className="font-bold text-slate-800 dark:text-slate-200 mb-1">Overview</h4>
                    <p className="text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/60 p-3 rounded-xl border border-slate-100 dark:border-slate-800 whitespace-pre-wrap leading-relaxed text-xs">
                      {selectedAssignment.description}
                    </p>
                  </div>
                )}

                {selectedAssignment.instructions && (
                  <div>
                    <h4 className="font-bold text-slate-800 dark:text-slate-200 mb-1">Instructions</h4>
                    <p className="text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/60 p-3 rounded-xl border border-slate-100 dark:border-slate-800 whitespace-pre-wrap leading-relaxed text-xs">
                      {selectedAssignment.instructions}
                    </p>
                  </div>
                )}

                {selectedAssignment.attachment_urls && selectedAssignment.attachment_urls.length > 0 && (
                  <div>
                    <h4 className="font-bold text-slate-800 dark:text-slate-200 mb-1.5 flex items-center gap-1.5">
                      <Paperclip className="h-3.5 w-3.5 text-slate-400" />
                      Study Materials &amp; Attachments ({selectedAssignment.attachment_urls.length})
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
                            className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 gap-2"
                          >
                            <span className="font-mono text-xs text-slate-700 dark:text-slate-200 truncate flex-1">
                              {name}
                            </span>
                            <div className="flex items-center gap-1 shrink-0">
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => setPreviewFile({ url, name })}
                                className="h-7 text-xs px-2 gap-1 text-slate-600 dark:text-slate-300"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                <span>Preview</span>
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => window.open(url, '_blank')}
                                className="h-7 text-xs px-2 gap-1 text-slate-600 dark:text-slate-300"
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

      {/* Turn In Homework Submission Dialog */}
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
                  className="h-6 w-6 p-0 text-slate-400 hover:text-slate-600 dark:hover:text-white"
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
              className="h-8 sm:h-9 text-xs"
            >
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={handleSubmitAssignment}
              disabled={!selectedFile || submitting}
              className="h-8 sm:h-9 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white gap-1"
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

      {/* Full Preview Modal */}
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