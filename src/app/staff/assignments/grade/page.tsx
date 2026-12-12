// app/staff/assignments/grade/page.tsx - COMPLETE STAFF GRADING QUEUE & EVALUATION
'use client'

import { useState, useEffect, useCallback, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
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
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { toast } from 'sonner'
import { format, isAfter } from 'date-fns'
import { cn } from '@/lib/utils'
import {
  Loader2,
  ArrowLeft,
  Home,
  ChevronRight,
  Search,
  Download,
  CheckCircle,
  Clock,
  FileText,
  User,
  Calendar,
  Award,
  BookOpen,
  Eye,
  RefreshCw,
  ExternalLink,
  CheckCheck,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Image as ImageIcon,
  Video,
  Volume2,
} from 'lucide-react'

interface Submission {
  id: string
  assignment_id: string
  student_id: string
  student_name: string
  student_class: string
  file_url: string
  file_name: string
  submitted_at: string
  status: 'submitted' | 'graded' | string
  score?: number
  feedback?: string
  graded_at?: string
  graded_by?: string
  assignment_title?: string
  assignment_subject?: string
  assignment_due_date?: string
  assignment_content?: string
  assignment_description?: string
  total_marks: number
}

interface AssignmentOption {
  id: string
  title: string
  subject: string
  total_marks: number
  due_date?: string
  content?: string
  description?: string
  classes?: string[]
}

// Universal In-App File Preview Modal
function UniversalFilePreviewModal({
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
  const isCodeOrText = ['txt', 'md', 'json', 'csv', 'html', 'css', 'js', 'ts', 'py', 'java'].includes(ext)

  useEffect(() => {
    if (isCodeOrText) {
      setLoadingText(true)
      setTextError(null)
      fetch(fileUrl)
        .then((res) => {
          if (!res.ok) throw new Error('Failed to load text file')
          return res.text()
        })
        .then((txt) => {
          setTextContent(txt.length > 50000 ? txt.substring(0, 50000) + '\n\n... (truncated)' : txt)
        })
        .catch(() => setTextError('Could not render text file content'))
        .finally(() => setLoadingText(false))
    }
  }, [fileUrl, isCodeOrText])

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="max-w-[94vw] lg:max-w-4xl max-h-[90vh] p-0 overflow-hidden bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl">
        <DialogHeader className="p-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 flex flex-row items-center justify-between">
          <div className="flex items-center gap-2 min-w-0 pr-4">
            {isImage ? (
              <ImageIcon className="h-5 w-5 text-emerald-500 shrink-0" />
            ) : isPdf ? (
              <FileText className="h-5 w-5 text-red-500 shrink-0" />
            ) : isVideo ? (
              <Video className="h-5 w-5 text-blue-500 shrink-0" />
            ) : isAudio ? (
              <Volume2 className="h-5 w-5 text-purple-500 shrink-0" />
            ) : (
              <FileText className="h-5 w-5 text-slate-500 shrink-0" />
            )}
            <DialogTitle className="text-sm font-semibold truncate text-slate-900 dark:text-white">
              {fileName}
            </DialogTitle>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button
              size="sm"
              variant="outline"
              onClick={() => window.open(fileUrl, '_blank')}
              className="h-8 text-xs border-slate-200 dark:border-slate-700"
            >
              <Download className="h-3.5 w-3.5 mr-1" />
              Download
            </Button>
          </div>
        </DialogHeader>

        <div className="p-4 overflow-auto max-h-[calc(90vh-80px)] bg-slate-100/50 dark:bg-slate-950 flex items-center justify-center min-h-[400px]">
          {isImage && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={fileUrl}
              alt={fileName}
              className="max-w-full max-h-[70vh] object-contain rounded-lg shadow-sm"
            />
          )}

          {isPdf && (
            <iframe
              src={`${fileUrl}#toolbar=0`}
              className="w-full h-[72vh] rounded-lg border border-slate-200 dark:border-slate-800 bg-white"
              title={fileName}
            />
          )}

          {isVideo && (
            <video controls className="w-full max-h-[70vh] rounded-lg bg-black">
              <source src={fileUrl} />
              Your browser does not support video playback.
            </video>
          )}

          {isAudio && (
            <div className="p-8 text-center bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800">
              <Volume2 className="h-12 w-12 text-purple-500 mx-auto mb-2" />
              <p className="text-sm font-semibold mb-4">{fileName}</p>
              <audio controls className="w-full max-w-sm mx-auto">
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
                <div className="text-center py-12 text-red-500 text-xs">{textError}</div>
              ) : (
                <pre className="p-4 text-xs font-mono bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 rounded-lg border border-slate-200 dark:border-slate-800 overflow-auto max-h-[60vh] whitespace-pre-wrap">
                  {textContent}
                </pre>
              )}
            </div>
          )}

          {isOffice && (
            <iframe
              src={`https://docs.google.com/viewer?url=${encodeURIComponent(fileUrl)}&embedded=true`}
              className="w-full h-[72vh] rounded-lg border border-slate-200 dark:border-slate-800 bg-white"
              title={fileName}
            />
          )}

          {!isImage && !isPdf && !isVideo && !isAudio && !isCodeOrText && !isOffice && (
            <div className="text-center py-12">
              <FileText className="h-12 w-12 text-slate-400 mx-auto mb-3" />
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                Direct in-browser preview not supported
              </p>
              <p className="text-xs text-slate-500 mt-1 mb-4">
                Download the file to inspect the student&apos;s work.
              </p>
              <Button
                onClick={() => window.open(fileUrl, '_blank')}
                className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs h-9"
              >
                <Download className="h-3.5 w-3.5 mr-1.5" />
                Download {fileName}
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

export default function GradeAssignmentsPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [submissions, setSubmissions] = useState<Submission[]>([])
  const [assignmentOptions, setAssignmentOptions] = useState<AssignmentOption[]>([])
  const [currentUserId, setCurrentUserId] = useState<string | null>(null)
  const [userRole, setUserRole] = useState<string>('teacher')

  // Filters
  const [searchQuery, setSearchQuery] = useState('')
  const [activeTab, setActiveTab] = useState<'pending' | 'graded' | 'all'>('pending')
  const [selectedAssignmentFilter, setSelectedAssignmentFilter] = useState<string>('all')
  const [selectedClassFilter, setSelectedClassFilter] = useState<string>('all')

  // Grading Modal State
  const [gradingSubmission, setGradingSubmission] = useState<Submission | null>(null)
  const [score, setScore] = useState('')
  const [feedback, setFeedback] = useState('')
  const [submittingGrade, setSubmittingGrade] = useState(false)
  const [showQuestionsAccordion, setShowQuestionsAccordion] = useState(false)

  // In-app File Preview Modal State
  const [previewFile, setPreviewFile] = useState<{ url: string; name: string } | null>(null)

  const loadSubmissions = useCallback(async () => {
    setLoading(true)
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession()
      if (!session) {
        router.push('/portal')
        return
      }
      setCurrentUserId(session.user.id)

      // Fetch user profile to check role
      const { data: profile } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', session.user.id)
        .maybeSingle()

      const role = profile?.role || 'teacher'
      setUserRole(role)
      const isAdmin = ['admin', 'principal', 'super_admin'].includes(role)

      // 1. Fetch assignments: Admins can see all, teachers see their own
      let query = supabase.from('assignments').select('*').order('created_at', { ascending: false })
      if (!isAdmin) {
        query = query.eq('created_by', session.user.id)
      }

      const { data: assignmentsData, error: assignmentsError } = await query

      if (assignmentsError) throw assignmentsError

      const teacherAssignments: AssignmentOption[] = (assignmentsData || []).map((a: any) => ({
        id: a.id,
        title: a.title,
        subject: a.subject,
        total_marks: a.total_points || a.total_marks || 100,
        due_date: a.due_date,
        content: a.content || '',
        description: a.description || '',
        classes: a.classes || a.target_classes || (a.class ? [a.class] : []),
      }))

      setAssignmentOptions(teacherAssignments)

      const assignmentIds = teacherAssignments.map((a) => a.id)
      if (assignmentIds.length === 0) {
        setSubmissions([])
        setLoading(false)
        return
      }

      // 2. Fetch submissions for these assignments
      const { data: submissionsData, error: submissionsError } = await supabase
        .from('assignment_submissions')
        .select('*')
        .in('assignment_id', assignmentIds)
        .order('submitted_at', { ascending: false })

      if (submissionsError) throw submissionsError

      const assignmentMap = new Map(teacherAssignments.map((a) => [a.id, a]))

      const enriched: Submission[] = (submissionsData || []).map((s: any) => {
        const parent = assignmentMap.get(s.assignment_id)
        return {
          id: s.id,
          assignment_id: s.assignment_id,
          student_id: s.student_id,
          student_name: s.student_name || 'Student',
          student_class: s.student_class || 'Unassigned',
          file_url: s.file_url,
          file_name: s.file_name || 'submission',
          submitted_at: s.submitted_at,
          status: s.status || 'submitted',
          score: s.score !== null ? s.score : undefined,
          feedback: s.feedback || undefined,
          graded_at: s.graded_at,
          graded_by: s.graded_by,
          assignment_title: parent?.title || 'Unknown Assignment',
          assignment_subject: parent?.subject || 'General',
          assignment_due_date: parent?.due_date,
          assignment_content: parent?.content,
          assignment_description: parent?.description,
          total_marks: parent?.total_marks || 100,
        }
      })

      setSubmissions(enriched)
    } catch (err: any) {
      console.error('Error loading submissions:', err)
      toast.error(err.message || 'Failed to load submissions')
    } finally {
      setLoading(false)
    }
  }, [router])

  useEffect(() => {
    loadSubmissions()
  }, [loadSubmissions])

  // Extract unique classes across all assignments and submissions
  const availableClasses = useMemo(() => {
    const classSet = new Set<string>()
    submissions.forEach((s) => {
      if (s.student_class) classSet.add(s.student_class)
    })
    assignmentOptions.forEach((a) => {
      if (Array.isArray(a.classes)) {
        a.classes.forEach((c) => classSet.add(c))
      }
    })
    return Array.from(classSet).sort()
  }, [submissions, assignmentOptions])

  // Filtered submissions pipeline
  const filteredSubmissions = useMemo(() => {
    return submissions.filter((s) => {
      if (activeTab === 'pending' && s.status !== 'submitted') return false
      if (activeTab === 'graded' && s.status !== 'graded') return false

      if (selectedAssignmentFilter !== 'all' && s.assignment_id !== selectedAssignmentFilter) {
        return false
      }

      if (selectedClassFilter !== 'all' && s.student_class !== selectedClassFilter) {
        return false
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase()
        const matchesName = s.student_name?.toLowerCase().includes(q)
        const matchesAssignment = s.assignment_title?.toLowerCase().includes(q)
        const matchesClass = s.student_class?.toLowerCase().includes(q)
        const matchesSubject = s.assignment_subject?.toLowerCase().includes(q)
        if (!matchesName && !matchesAssignment && !matchesClass && !matchesSubject) {
          return false
        }
      }

      return true
    })
  }, [submissions, activeTab, selectedAssignmentFilter, selectedClassFilter, searchQuery])

  // Stats calculation
  const stats = useMemo(() => {
    const total = submissions.length
    const pending = submissions.filter((s) => s.status === 'submitted').length
    const graded = submissions.filter((s) => s.status === 'graded').length
    return { total, pending, graded }
  }, [submissions])

  const handleOpenGradeModal = (sub: Submission) => {
    setGradingSubmission(sub)
    setScore(sub.score !== undefined ? sub.score.toString() : '')
    setFeedback(sub.feedback || '')
    setShowQuestionsAccordion(false)
  }

  // Quick Score Presets
  const setQuickScore = (fraction: number) => {
    if (!gradingSubmission) return
    const calculated = Math.round(gradingSubmission.total_marks * fraction * 10) / 10
    setScore(calculated.toString())
  }

  const handleGradeSubmit = async () => {
    if (!gradingSubmission) return

    if (score === '' || isNaN(Number(score))) {
      toast.error('Please enter a valid numeric score')
      return
    }

    const numScore = parseFloat(score)
    const maxScore = gradingSubmission.total_marks || 100

    if (numScore < 0 || numScore > maxScore) {
      toast.error(`Score must be between 0 and ${maxScore}`)
      return
    }

    setSubmittingGrade(true)
    try {
      const nowIso = new Date().toISOString()

      // 1. Update the submission row
      const { error: updateError } = await supabase
        .from('assignment_submissions')
        .update({
          score: numScore,
          feedback: feedback.trim() || null,
          status: 'graded',
          graded_at: nowIso,
          graded_by: currentUserId,
        })
        .eq('id', gradingSubmission.id)

      if (updateError) throw updateError

      // 2. Notify the student in realtime
      try {
        await supabase.from('notifications').insert({
          user_id: gradingSubmission.student_id,
          title: `📝 Coursework Graded: ${gradingSubmission.assignment_title}`,
          message: `Your score: ${numScore}/${maxScore} points.${
            feedback.trim() ? ` Feedback: "${feedback.trim()}"` : ''
          }`,
          type: 'grade',
          link: '/student/assignments',
          created_at: nowIso,
          read: false,
        })
      } catch (notifErr) {
        console.warn('Student notification could not be dispatched:', notifErr)
      }

      toast.success(`Score of ${numScore}/${maxScore} saved for ${gradingSubmission.student_name}!`)

      // 3. Optimistic local state update
      setSubmissions((prev) =>
        prev.map((s) =>
          s.id === gradingSubmission.id
            ? {
                ...s,
                score: numScore,
                feedback: feedback.trim() || undefined,
                status: 'graded',
                graded_at: nowIso,
                graded_by: currentUserId || undefined,
              }
            : s
        )
      )

      setGradingSubmission(null)
    } catch (err: any) {
      console.error('Error grading submission:', err)
      toast.error(err.message || 'Failed to submit grade')
    } finally {
      setSubmittingGrade(false)
    }
  }

  // Calculate percentage and letter representation
  const gradePercentage = useMemo(() => {
    if (!gradingSubmission || score === '' || isNaN(Number(score))) return null
    const num = parseFloat(score)
    const max = gradingSubmission.total_marks || 100
    if (max <= 0) return null
    return Math.round((num / max) * 100)
  }, [gradingSubmission, score])

  return (
    <div className="w-full min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors duration-300">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {/* Navigation Breadcrumb */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            <Link
              href="/staff"
              className="hover:text-emerald-600 dark:hover:text-emerald-400 flex items-center gap-1 transition-colors"
            >
              <Home className="h-3.5 w-3.5" />
              <span>Dashboard</span>
            </Link>
            <ChevronRight className="h-3.5 w-3.5 text-slate-400 dark:text-slate-600" />
            <Link
              href="/staff/assignments"
              className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors"
            >
              Assignments
            </Link>
            <ChevronRight className="h-3.5 w-3.5 text-slate-400 dark:text-slate-600" />
            <span className="text-slate-900 dark:text-slate-200 font-medium">Grading Queue</span>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={loadSubmissions}
              disabled={loading}
              className="h-8 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <RefreshCw className={cn('h-3.5 w-3.5 mr-1.5', loading && 'animate-spin')} />
              Refresh
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => router.push('/staff/assignments')}
              className="h-8 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <ArrowLeft className="h-3.5 w-3.5 mr-1.5" />
              Assignments
            </Button>
          </div>
        </div>

        {/* Page Header */}
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              Submission Grading Queue
            </h1>
            {['admin', 'principal', 'super_admin'].includes(userRole) && (
              <Badge variant="secondary" className="text-xs bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300">
                School-Wide Admin View
              </Badge>
            )}
          </div>
          <p className="text-slate-500 dark:text-slate-400 mt-1 text-sm max-w-2xl">
            Review student submissions, inspect uploaded work files, award marks, and provide written constructive feedback.
          </p>
        </div>

        {/* Summary Stat Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
          <Card className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm rounded-xl">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Turned In</p>
                <p className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white mt-0.5">
                  {stats.total}
                </p>
              </div>
              <div className="h-10 w-10 rounded-xl bg-blue-50 dark:bg-blue-950/50 flex items-center justify-center text-blue-600 dark:text-blue-400">
                <FileText className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>

          <Card className="border border-amber-200/80 dark:border-amber-900/40 bg-amber-50/50 dark:bg-amber-950/20 shadow-sm rounded-xl">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-amber-700 dark:text-amber-400">Needs Grading</p>
                <p className="text-2xl sm:text-3xl font-extrabold text-amber-800 dark:text-amber-300 mt-0.5">
                  {stats.pending}
                </p>
              </div>
              <div className="h-10 w-10 rounded-xl bg-amber-100 dark:bg-amber-900/50 flex items-center justify-center text-amber-700 dark:text-amber-400">
                <Clock className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>

          <Card className="border border-emerald-200/80 dark:border-emerald-900/40 bg-emerald-50/50 dark:bg-emerald-950/20 shadow-sm rounded-xl">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">Evaluated & Graded</p>
                <p className="text-2xl sm:text-3xl font-extrabold text-emerald-800 dark:text-emerald-300 mt-0.5">
                  {stats.graded}
                </p>
              </div>
              <div className="h-10 w-10 rounded-xl bg-emerald-100 dark:bg-emerald-900/50 flex items-center justify-center text-emerald-700 dark:text-emerald-400">
                <CheckCheck className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Filter Toolbar */}
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 bg-white dark:bg-slate-900 p-3 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <Tabs
            value={activeTab}
            onValueChange={(v) => setActiveTab(v as any)}
            className="w-full lg:w-auto"
          >
            <TabsList className="bg-slate-100 dark:bg-slate-800 p-1 w-full lg:w-auto grid grid-cols-3 lg:flex">
              <TabsTrigger
                value="pending"
                className="text-xs font-medium data-[state=active]:bg-white dark:data-[state=active]:bg-slate-900 data-[state=active]:text-slate-900 dark:data-[state=active]:text-white data-[state=active]:shadow-sm"
              >
                Needs Grading ({stats.pending})
              </TabsTrigger>
              <TabsTrigger
                value="graded"
                className="text-xs font-medium data-[state=active]:bg-white dark:data-[state=active]:bg-slate-900 data-[state=active]:text-slate-900 dark:data-[state=active]:text-white data-[state=active]:shadow-sm"
              >
                Graded ({stats.graded})
              </TabsTrigger>
              <TabsTrigger
                value="all"
                className="text-xs font-medium data-[state=active]:bg-white dark:data-[state=active]:bg-slate-900 data-[state=active]:text-slate-900 dark:data-[state=active]:text-white data-[state=active]:shadow-sm"
              >
                All Submissions ({stats.total})
              </TabsTrigger>
            </TabsList>
          </Tabs>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 flex-1 lg:max-w-2xl lg:justify-end">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
              <Input
                placeholder="Search student, coursework, or class..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-8 h-9 text-xs sm:text-sm bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800"
              />
            </div>

            <Select value={selectedAssignmentFilter} onValueChange={setSelectedAssignmentFilter}>
              <SelectTrigger className="w-full sm:w-[190px] h-9 text-xs bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800">
                <SelectValue placeholder="All Coursework" />
              </SelectTrigger>
              <SelectContent className="bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 max-h-60">
                <SelectItem value="all" className="text-xs">
                  All Coursework
                </SelectItem>
                {assignmentOptions.map((a) => (
                  <SelectItem key={a.id} value={a.id} className="text-xs truncate">
                    {a.title} ({a.subject})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {availableClasses.length > 0 && (
              <Select value={selectedClassFilter} onValueChange={setSelectedClassFilter}>
                <SelectTrigger className="w-full sm:w-[130px] h-9 text-xs bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800">
                  <SelectValue placeholder="All Classes" />
                </SelectTrigger>
                <SelectContent className="bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800">
                  <SelectItem value="all" className="text-xs">
                    All Classes
                  </SelectItem>
                  {availableClasses.map((cls) => (
                    <SelectItem key={cls} value={cls} className="text-xs">
                      {cls}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
        </div>

        {/* Submissions List Container */}
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center text-slate-400 dark:text-slate-500">
            <Loader2 className="h-8 w-8 animate-spin text-emerald-600 dark:text-emerald-400 mb-2" />
            <p className="text-sm">Loading submissions queue...</p>
          </div>
        ) : filteredSubmissions.length === 0 ? (
          <Card className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm rounded-2xl">
            <CardContent className="text-center py-16 px-4">
              <div className="h-14 w-14 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700/60 flex items-center justify-center mx-auto mb-3 text-slate-400">
                <FileText className="h-7 w-7" />
              </div>
              <h3 className="text-base font-semibold text-slate-800 dark:text-slate-200">
                No submissions found
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">
                {activeTab === 'pending'
                  ? 'All turned-in student assignments have been graded! Check back when students submit more work.'
                  : activeTab === 'graded'
                  ? 'No submissions have been graded yet.'
                  : 'No submissions match your active search terms or class filters.'}
              </p>
              {(selectedAssignmentFilter !== 'all' || selectedClassFilter !== 'all' || searchQuery) && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSelectedAssignmentFilter('all')
                    setSelectedClassFilter('all')
                    setSearchQuery('')
                    setActiveTab('all')
                  }}
                  className="mt-4 text-xs h-8 border-slate-200 dark:border-slate-700"
                >
                  Clear all filters
                </Button>
              )}
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {filteredSubmissions.map((sub) => {
              const isGraded = sub.status === 'graded'
              const isLate =
                sub.assignment_due_date && isAfter(new Date(sub.submitted_at), new Date(sub.assignment_due_date))

              return (
                <Card
                  key={sub.id}
                  className={cn(
                    'border shadow-sm bg-white dark:bg-slate-900 transition-all rounded-xl overflow-hidden',
                    !isGraded
                      ? 'border-l-4 border-l-amber-500 dark:border-l-amber-400 border-slate-200 dark:border-slate-800'
                      : 'border-slate-200 dark:border-slate-800'
                  )}
                >
                  <CardContent className="p-4 sm:p-5">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                      {/* Left: Student & Assignment Information */}
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 mb-1.5">
                          <h3 className="font-semibold text-sm sm:text-base text-slate-900 dark:text-white">
                            {sub.student_name}
                          </h3>
                          <Badge
                            variant="outline"
                            className="text-[11px] border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-medium"
                          >
                            <User className="h-3 w-3 mr-1 text-slate-400" />
                            {sub.student_class}
                          </Badge>
                          <Badge
                            className={cn(
                              'text-[10px] font-semibold border-0',
                              isGraded
                                ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                                : 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                            )}
                          >
                            {isGraded ? '✓ Graded' : '⏳ Needs Evaluation'}
                          </Badge>
                          {isLate && (
                            <Badge className="text-[10px] font-semibold bg-red-100 dark:bg-red-950/60 text-red-700 dark:text-red-300 border-0">
                              <AlertTriangle className="h-2.5 w-2.5 mr-1" />
                              Turned in Late
                            </Badge>
                          )}
                        </div>

                        {/* Assignment Details */}
                        <div className="flex flex-wrap items-center gap-x-2 sm:gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                          <span className="flex items-center gap-1 font-medium text-slate-700 dark:text-slate-300">
                            <BookOpen className="h-3.5 w-3.5 text-slate-400" />
                            {sub.assignment_title}
                          </span>
                          <span>•</span>
                          <span>{sub.assignment_subject}</span>
                          <span>•</span>
                          <span className="flex items-center gap-1">
                            <Award className="h-3.5 w-3.5 text-slate-400" />
                            Max Points: {sub.total_marks}
                          </span>
                          <span>•</span>
                          <span className="flex items-center gap-1">
                            <Calendar className="h-3.5 w-3.5 text-slate-400" />
                            {format(new Date(sub.submitted_at), 'MMM dd, yyyy h:mm a')}
                          </span>
                        </div>

                        {/* Attached File Name */}
                        {sub.file_name && (
                          <div className="mt-2 flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 font-mono bg-slate-50 dark:bg-slate-800/60 px-2.5 py-1 rounded-md border border-slate-100 dark:border-slate-800 w-fit">
                            <FileText className="h-3.5 w-3.5 text-slate-400" />
                            <span className="truncate max-w-xs sm:max-w-md">{sub.file_name}</span>
                          </div>
                        )}

                        {/* Display existing score + feedback if graded */}
                        {isGraded && sub.score !== undefined && (
                          <div className="mt-3 p-2.5 rounded-lg bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200/60 dark:border-emerald-900/40 text-xs space-y-1">
                            <div className="flex items-center justify-between font-semibold text-emerald-800 dark:text-emerald-300">
                              <span>
                                Grade Assigned: {sub.score} / {sub.total_marks}
                              </span>
                              <span className="text-[11px] font-normal text-emerald-700/80 dark:text-emerald-400">
                                {Math.round((sub.score / (sub.total_marks || 100)) * 100)}%
                              </span>
                            </div>
                            {sub.feedback && (
                              <p className="text-slate-600 dark:text-slate-300 italic">
                                &quot;{sub.feedback}&quot;
                              </p>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Right: Actions */}
                      <div className="flex items-center gap-2 shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-slate-100 dark:border-slate-800">
                        {sub.file_url && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              setPreviewFile({
                                url: sub.file_url,
                                name: sub.file_name || 'submission',
                              })
                            }
                            className="h-9 text-xs border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800"
                          >
                            <Eye className="h-3.5 w-3.5 mr-1 text-slate-400" />
                            Inspect File
                          </Button>
                        )}

                        <Button
                          size="sm"
                          onClick={() => handleOpenGradeModal(sub)}
                          className={cn(
                            'h-9 text-xs font-medium text-white shadow-sm',
                            isGraded
                              ? 'bg-blue-600 hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-500'
                              : 'bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-600 dark:hover:bg-emerald-500'
                          )}
                        >
                          <CheckCircle className="h-3.5 w-3.5 mr-1" />
                          {isGraded ? 'Edit Evaluation' : 'Score & Grade'}
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        )}
      </div>

      {/* Accessible Grade Evaluation Modal */}
      <Dialog
        open={!!gradingSubmission}
        onOpenChange={(open) => {
          if (!open) setGradingSubmission(null)
        }}
      >
        <DialogContent className="max-w-lg w-[94vw] p-5 sm:p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl max-h-[90vh] overflow-y-auto">
          {gradingSubmission && (
            <>
              <DialogHeader className="pb-3 border-b border-slate-100 dark:border-slate-800">
                <DialogTitle className="text-lg font-bold text-slate-900 dark:text-white">
                  Evaluate Submission
                </DialogTitle>
                <DialogDescription className="text-xs text-slate-500 dark:text-slate-400">
                  Grading <strong className="text-slate-700 dark:text-slate-200">{gradingSubmission.student_name}</strong>{' '}
                  ({gradingSubmission.student_class})
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4 pt-3">
                {/* Assignment Info Pill */}
                <div className="bg-slate-50 dark:bg-slate-800/60 p-3 rounded-xl border border-slate-100 dark:border-slate-800 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <p className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                      {gradingSubmission.assignment_title}
                    </p>
                    <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                      Max: {gradingSubmission.total_marks} Pts
                    </span>
                  </div>
                  <p className="text-slate-500 dark:text-slate-400">
                    Subject: {gradingSubmission.assignment_subject}
                  </p>
                </div>

                {/* View Assignment Questions Accordion */}
                {(gradingSubmission.assignment_content || gradingSubmission.assignment_description) && (
                  <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden text-xs">
                    <button
                      type="button"
                      onClick={() => setShowQuestionsAccordion(!showQuestionsAccordion)}
                      className="w-full p-2.5 bg-slate-50 dark:bg-slate-800/50 flex items-center justify-between font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    >
                      <span className="flex items-center gap-1.5">
                        <BookOpen className="h-3.5 w-3.5 text-purple-600 dark:text-purple-400" />
                        View Assignment Prompt & Questions
                      </span>
                      {showQuestionsAccordion ? (
                        <ChevronUp className="h-3.5 w-3.5 text-slate-400" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                      )}
                    </button>
                    {showQuestionsAccordion && (
                      <div className="p-3 bg-white dark:bg-slate-900 border-t border-slate-100 dark:border-slate-800 max-h-48 overflow-y-auto whitespace-pre-wrap leading-relaxed text-slate-600 dark:text-slate-300 font-sans">
                        {gradingSubmission.assignment_content || gradingSubmission.assignment_description}
                      </div>
                    )}
                  </div>
                )}

                {/* Student's Submission File Preview Shortcut */}
                {gradingSubmission.file_url && (
                  <div className="flex items-center justify-between p-2.5 rounded-xl bg-blue-50/60 dark:bg-blue-950/30 border border-blue-200/60 dark:border-blue-900/40 text-xs">
                    <div className="flex items-center gap-2 min-w-0 pr-2">
                      <FileText className="h-4 w-4 text-blue-600 shrink-0" />
                      <span className="truncate text-slate-800 dark:text-slate-200 font-mono">
                        {gradingSubmission.file_name || 'Student Submission File'}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          setPreviewFile({
                            url: gradingSubmission.file_url,
                            name: gradingSubmission.file_name || 'submission',
                          })
                        }
                        className="h-7 text-xs text-blue-700 dark:text-blue-300 hover:bg-blue-100 px-2"
                      >
                        <Eye className="h-3.5 w-3.5 mr-1" />
                        Inspect
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => window.open(gradingSubmission.file_url, '_blank')}
                        className="h-7 text-xs text-blue-700 dark:text-blue-300 hover:bg-blue-100 px-2"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                )}

                {/* Score Input & Quick Preset Buttons */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <Label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Score (out of {gradingSubmission.total_marks || 100})
                    </Label>
                    {gradePercentage !== null && (
                      <span
                        className={cn(
                          'text-xs font-bold',
                          gradePercentage >= 70
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : gradePercentage >= 50
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-red-600 dark:text-red-400'
                        )}
                      >
                        {gradePercentage}% ({score} / {gradingSubmission.total_marks})
                      </span>
                    )}
                  </div>
                  <Input
                    type="number"
                    min={0}
                    max={gradingSubmission.total_marks || 100}
                    step="0.5"
                    value={score}
                    onChange={(e) => setScore(e.target.value)}
                    placeholder={`0 - ${gradingSubmission.total_marks || 100}`}
                    className="h-10 bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                  />

                  {/* Quick percentage buttons */}
                  <div className="flex items-center gap-1.5 mt-2">
                    <span className="text-[10px] text-slate-400 mr-1">Quick:</span>
                    <button
                      type="button"
                      onClick={() => setQuickScore(1)}
                      className="px-2 py-0.5 text-[11px] font-medium rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors"
                    >
                      100%
                    </button>
                    <button
                      type="button"
                      onClick={() => setQuickScore(0.85)}
                      className="px-2 py-0.5 text-[11px] font-medium rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors"
                    >
                      85%
                    </button>
                    <button
                      type="button"
                      onClick={() => setQuickScore(0.7)}
                      className="px-2 py-0.5 text-[11px] font-medium rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors"
                    >
                      70%
                    </button>
                    <button
                      type="button"
                      onClick={() => setQuickScore(0.5)}
                      className="px-2 py-0.5 text-[11px] font-medium rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors"
                    >
                      50%
                    </button>
                    <button
                      type="button"
                      onClick={() => setScore('0')}
                      className="px-2 py-0.5 text-[11px] font-medium rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors"
                    >
                      0
                    </button>
                  </div>
                </div>

                {/* Written Feedback Textarea */}
                <div>
                  <Label className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1 block">
                    Constructive Feedback for Student
                  </Label>
                  <Textarea
                    rows={4}
                    value={feedback}
                    onChange={(e) => setFeedback(e.target.value)}
                    placeholder="Enter written comments, correction notes, or praise..."
                    className="resize-none bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs sm:text-sm"
                  />
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100 dark:border-slate-800 mt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setGradingSubmission(null)}
                  disabled={submittingGrade}
                  className="h-9 text-xs border-slate-200 dark:border-slate-700"
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={handleGradeSubmit}
                  disabled={submittingGrade}
                  className="h-9 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white"
                >
                  {submittingGrade ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                      Saving Grade...
                    </>
                  ) : (
                    'Save Grade & Notify'
                  )}
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Universal In-App File Preview Dialog */}
      {previewFile && (
        <UniversalFilePreviewModal
          fileUrl={previewFile.url}
          fileName={previewFile.name}
          onClose={() => setPreviewFile(null)}
        />
      )}
    </div>
  )
}