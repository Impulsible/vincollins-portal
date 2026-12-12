// app/staff/assignments/[id]/page.tsx - ASSIGNMENT DETAILS, QUESTION SHEET & SUBMISSIONS
'use client'

import { useState, useEffect, useMemo, useCallback } from 'react'
import { useRouter, useParams } from 'next/navigation'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Textarea } from '@/components/ui/textarea'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import {
  Loader2,
  ArrowLeft,
  Home,
  ChevronRight,
  Calendar,
  Users,
  FileText,
  Download,
  Eye,
  Edit,
  CheckCircle,
  Award,
  Paperclip,
  X,
  Search,
  AlertCircle,
  Trash2,
  ExternalLink,
  BookOpen,
  Copy,
  Check,
  AlertTriangle,
  Image as ImageIcon,
  Video,
  Volume2,
} from 'lucide-react'
import { format, isPast, isValid, isAfter } from 'date-fns'

// ── Types ──────────────────────────────────────────────────────────────────────
interface AttachmentItem {
  url: string
  name: string
  size?: number
}

interface Assignment {
  id: string
  title: string
  description?: string
  content?: string
  subject: string
  classes: string[]
  department?: string
  due_date: string
  total_points: number
  instructions?: string
  attachments: AttachmentItem[]
  status: string
  created_at: string
  term?: string
  session_year?: string
}

interface Submission {
  id: string
  assignment_id: string
  student_id: string
  student_name: string
  student_class: string
  student_avatar?: string
  file_url?: string
  file_name?: string
  submitted_at: string
  score: number | null
  feedback: string | null
  status: 'submitted' | 'graded'
}

// ── Universal In-App File Preview Modal ─────────────────────────────────────────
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
  const isImage = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg'].includes(ext)
  const isPdf = ext === 'pdf'
  const isVideo = ['mp4', 'webm', 'mov'].includes(ext)
  const isAudio = ['mp3', 'wav', 'ogg', 'm4a'].includes(ext)
  const isOffice = ['doc', 'docx', 'ppt', 'pptx', 'xls', 'xlsx'].includes(ext)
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
          setTextContent(txt.length > 50000 ? txt.substring(0, 50000) + '\n\n... (file truncated)' : txt)
        })
        .catch(() => setTextError('Could not load text file content'))
        .finally(() => setLoadingText(false))
    }
  }, [fileUrl, isCodeOrText])

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="max-w-[94vw] lg:max-w-4xl max-h-[90vh] overflow-hidden p-0 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800">
        <DialogHeader className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-row items-center justify-between">
          <div className="flex items-center gap-2 truncate pr-4">
            {isImage ? (
              <ImageIcon className="h-4 w-4 text-emerald-500 shrink-0" />
            ) : isPdf ? (
              <FileText className="h-4 w-4 text-red-500 shrink-0" />
            ) : isVideo ? (
              <Video className="h-4 w-4 text-blue-500 shrink-0" />
            ) : isAudio ? (
              <Volume2 className="h-4 w-4 text-purple-500 shrink-0" />
            ) : (
              <Paperclip className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            )}
            <DialogTitle className="text-sm font-semibold truncate text-slate-900 dark:text-white">
              {fileName}
            </DialogTitle>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button
              variant="outline"
              size="sm"
              onClick={() => window.open(fileUrl, '_blank')}
              className="h-8 text-xs border-slate-200 dark:border-slate-700"
            >
              <ExternalLink className="h-3.5 w-3.5 mr-1" /> Open Direct
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={onClose}
              className="h-8 w-8 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </DialogHeader>

        <div className="p-4 overflow-auto max-h-[calc(90vh-80px)] flex items-center justify-center bg-slate-50 dark:bg-slate-950 min-h-[400px]">
          {isImage && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={fileUrl}
              alt={fileName}
              className="max-w-full max-h-[70vh] object-contain rounded shadow-sm"
            />
          )}

          {isPdf && (
            <iframe
              src={`${fileUrl}#toolbar=0`}
              className="w-full h-[70vh] rounded border border-slate-200 dark:border-slate-800 bg-white"
              title={fileName}
            />
          )}

          {isVideo && (
            <video controls className="w-full max-h-[70vh] rounded bg-black">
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
              className="w-full h-[70vh] rounded border border-slate-200 dark:border-slate-800 bg-white"
              title={fileName}
            />
          )}

          {!isImage && !isPdf && !isVideo && !isAudio && !isCodeOrText && !isOffice && (
            <div className="text-center py-12 space-y-3">
              <FileText className="h-12 w-12 text-slate-400 mx-auto" />
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                Direct in-browser preview not supported for this file
              </p>
              <Button
                onClick={() => window.open(fileUrl, '_blank')}
                className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs"
              >
                <Download className="h-3.5 w-3.5 mr-1.5" /> Download File
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

// ── Main Page Component ────────────────────────────────────────────────────────
export default function StaffAssignmentDetailPage() {
  const router = useRouter()
  const params = useParams()
  const rawId = (params?.id as string) || ''

  // Resilient check: allows UUIDs, integer IDs, and string IDs (only guards subroutes like 'create')
  const isCreateRoute = rawId === 'create'
  const isTargetValid = Boolean(rawId && rawId !== 'create' && rawId !== 'undefined' && rawId !== 'null')

  const [loading, setLoading] = useState(!isCreateRoute)
  const [profile, setProfile] = useState<any>(null)
  const [assignment, setAssignment] = useState<Assignment | null>(null)
  const [submissions, setSubmissions] = useState<Submission[]>([])
  const [copiedQuestions, setCopiedQuestions] = useState(false)

  // Tabs & Filters
  const [activeTab, setActiveTab] = useState('submissions')
  const [submissionSearch, setSubmissionSearch] = useState('')
  const [submissionStatusFilter, setSubmissionStatusFilter] = useState<'all' | 'graded' | 'submitted'>('all')
  const [submissionClassFilter, setSubmissionClassFilter] = useState<string>('all')

  // Grading Modal
  const [selectedSubmission, setSelectedSubmission] = useState<Submission | null>(null)
  const [gradeScore, setGradeScore] = useState<string>('')
  const [gradeFeedback, setGradeFeedback] = useState('')
  const [submittingGrade, setSubmittingGrade] = useState(false)

  // Preview Modal
  const [previewTarget, setPreviewTarget] = useState<{ url: string; name: string } | null>(null)

  // Delete Assignment Modal
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [deletingAssignment, setDeletingAssignment] = useState(false)

  // ── Normalize Classes from DB ────────────────────────────────────────────────
  const extractClasses = (data: any): string[] => {
    if (Array.isArray(data.classes) && data.classes.length > 0) return data.classes
    if (Array.isArray(data.target_classes) && data.target_classes.length > 0) return data.target_classes
    if (typeof data.class === 'string' && data.class.trim()) {
      return data.class.split(',').map((s: string) => s.trim())
    }
    if (typeof data.class_name === 'string' && data.class_name.trim()) {
      return data.class_name.split(',').map((s: string) => s.trim())
    }
    if (typeof data.target_class === 'string' && data.target_class.trim()) {
      return data.target_class.split(',').map((s: string) => s.trim())
    }
    return ['All Students']
  }

  // ── Normalize Attachments ───────────────────────────────────────────────────
  const extractAttachments = (data: any): AttachmentItem[] => {
    const list: AttachmentItem[] = []

    if (Array.isArray(data.attachment_urls) && data.attachment_urls.length > 0) {
      data.attachment_urls.forEach((url: string, index: number) => {
        const name = data.attachment_names?.[index] || `Attachment ${index + 1}`
        list.push({ url, name })
      })
    }

    if (data.file_url && !list.some((a) => a.url === data.file_url)) {
      list.push({
        url: data.file_url,
        name: data.file_name || 'Coursework Material',
        size: data.file_size,
      })
    }

    return list
  }

  // ── Data Fetcher ────────────────────────────────────────────────────────────
  const loadData = useCallback(async (targetId: string) => {
    try {
      setLoading(true)

      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (user) {
        const { data: profileData } = await supabase
          .from('profiles')
          .select('id, full_name, role')
          .eq('id', user.id)
          .maybeSingle()
        if (profileData) setProfile(profileData)
      }

      // 1. Fetch Assignment Record
      const { data: assignmentData, error: aErr } = await supabase
        .from('assignments')
        .select('*')
        .eq('id', targetId)
        .single()

      if (aErr || !assignmentData) {
        throw aErr || new Error('Assignment not found')
      }

      const parsedAssignment: Assignment = {
        id: assignmentData.id,
        title: assignmentData.title || 'Untitled Assignment',
        description: assignmentData.description || '',
        content: assignmentData.content || '',
        subject: assignmentData.subject || 'General',
        classes: extractClasses(assignmentData),
        department: assignmentData.department || '',
        due_date: assignmentData.due_date || '',
        total_points: Number(assignmentData.total_points ?? assignmentData.total_marks ?? 100),
        instructions: assignmentData.instructions || '',
        attachments: extractAttachments(assignmentData),
        status: assignmentData.status || 'published',
        created_at: assignmentData.created_at,
        term: assignmentData.term,
        session_year: assignmentData.session_year,
      }
      setAssignment(parsedAssignment)

      // 2. Fetch Submissions
      const { data: subsData, error: sErr } = await supabase
        .from('assignment_submissions')
        .select('*')
        .eq('assignment_id', targetId)
        .order('submitted_at', { ascending: false })

      if (sErr) {
        console.warn('Submissions query warning:', sErr)
      }

      const rawSubmissions = subsData || []

      // 3. Enrich with Student Profiles safely
      if (rawSubmissions.length > 0) {
        const studentIds = Array.from(new Set(rawSubmissions.map((s) => s.student_id).filter(Boolean)))

        const { data: studentProfiles } = await supabase
          .from('profiles')
          .select('id, full_name, first_name, last_name, photo_url, avatar_url, class_name')
          .in('id', studentIds)

        const profileMap = new Map()
        studentProfiles?.forEach((p) => {
          const resolvedName =
            p.full_name || [p.first_name, p.last_name].filter(Boolean).join(' ') || 'Student'
          profileMap.set(p.id, {
            name: resolvedName,
            avatar: p.photo_url || p.avatar_url || '',
            className: p.class_name || 'Assigned Class',
          })
        })

        const enriched: Submission[] = rawSubmissions.map((s) => {
          const p = profileMap.get(s.student_id)
          return {
            id: s.id,
            assignment_id: s.assignment_id,
            student_id: s.student_id,
            student_name: s.student_name || p?.name || 'Student',
            student_class: s.student_class || s.class_name || p?.className || 'Class',
            student_avatar: p?.avatar || '',
            file_url: s.file_url || s.attachment_url,
            file_name: s.file_name || s.attachment_name || 'Submission File',
            submitted_at: s.submitted_at || s.created_at || new Date().toISOString(),
            score: s.score !== undefined && s.score !== null ? Number(s.score) : null,
            feedback: s.feedback || null,
            status: s.status === 'graded' || s.score !== null ? 'graded' : 'submitted',
          }
        })

        setSubmissions(enriched)
      } else {
        setSubmissions([])
      }
    } catch (err: any) {
      console.error('Error loading assignment details:', err)
      toast.error('Could not load assignment details')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (isCreateRoute) return
    if (!isTargetValid) {
      setLoading(false)
      return
    }
    loadData(rawId)
  }, [rawId, isCreateRoute, isTargetValid, loadData])

  // ── Grading Modal Logic ─────────────────────────────────────────────────────
  const openGradeModal = (sub: Submission) => {
    setSelectedSubmission(sub)
    setGradeScore(sub.score !== null && sub.score !== undefined ? sub.score.toString() : '')
    setGradeFeedback(sub.feedback || '')
  }

  const setQuickScore = (fraction: number) => {
    if (!assignment) return
    const calculated = Math.round(assignment.total_points * fraction * 10) / 10
    setGradeScore(calculated.toString())
  }

  const handleSaveGrade = async () => {
    if (!selectedSubmission || !assignment) return

    if (gradeScore === '' || isNaN(Number(gradeScore))) {
      toast.error('Please enter a valid numeric score')
      return
    }

    const numScore = parseFloat(gradeScore)
    if (numScore < 0 || numScore > assignment.total_points) {
      toast.error(`Score must be between 0 and ${assignment.total_points}`)
      return
    }

    setSubmittingGrade(true)
    try {
      const nowIso = new Date().toISOString()
      const { error } = await supabase
        .from('assignment_submissions')
        .update({
          score: numScore,
          feedback: gradeFeedback.trim() || null,
          status: 'graded',
          graded_by: profile?.id,
          graded_at: nowIso,
        })
        .eq('id', selectedSubmission.id)

      if (error) throw error

      try {
        await supabase.from('notifications').insert({
          user_id: selectedSubmission.student_id,
          title: `Coursework Graded: ${assignment.title}`,
          message: `Your score: ${numScore}/${assignment.total_points}.${
            gradeFeedback ? ` Feedback: "${gradeFeedback.trim()}"` : ''
          }`,
          type: 'grade',
          link: '/student/assignments',
          read: false,
          created_at: nowIso,
        })
      } catch (notifErr) {
        console.warn('Could not dispatch notification:', notifErr)
      }

      setSubmissions((prev) =>
        prev.map((s) =>
          s.id === selectedSubmission.id
            ? {
                ...s,
                score: numScore,
                feedback: gradeFeedback.trim() || null,
                status: 'graded',
              }
            : s
        )
      )

      toast.success('Grade recorded successfully')
      setSelectedSubmission(null)
    } catch (err: any) {
      console.error('Grading error:', err)
      toast.error(err.message || 'Failed to submit evaluation')
    } finally {
      setSubmittingGrade(false)
    }
  }

  // ── Delete Assignment Logic ─────────────────────────────────────────────────
  const handleDeleteAssignment = async () => {
    if (!assignment) return
    setDeletingAssignment(true)
    try {
      await supabase.from('assignment_submissions').delete().eq('assignment_id', assignment.id)

      const { error } = await supabase.from('assignments').delete().eq('id', assignment.id)

      if (error) throw error

      toast.success('Assignment deleted successfully')
      router.replace('/staff/assignments')
    } catch (err: any) {
      console.error('Delete assignment error:', err)
      toast.error(err.message || 'Failed to delete assignment')
    } finally {
      setDeletingAssignment(false)
      setShowDeleteModal(false)
    }
  }

  const handleCopyQuestions = () => {
    if (!assignment?.content) return
    navigator.clipboard.writeText(assignment.content)
    setCopiedQuestions(true)
    toast.success('Questions copied to clipboard')
    setTimeout(() => setCopiedQuestions(false), 2000)
  }

  // ── Filtered Submissions Memo ───────────────────────────────────────────────
  const filteredSubmissions = useMemo(() => {
    return submissions.filter((sub) => {
      if (submissionStatusFilter !== 'all' && sub.status !== submissionStatusFilter) return false
      if (submissionClassFilter !== 'all' && sub.student_class !== submissionClassFilter) return false
      if (submissionSearch.trim()) {
        const q = submissionSearch.toLowerCase()
        return (
          sub.student_name.toLowerCase().includes(q) || sub.student_class.toLowerCase().includes(q)
        )
      }
      return true
    })
  }, [submissions, submissionStatusFilter, submissionClassFilter, submissionSearch])

  // ── Stats Memo ──────────────────────────────────────────────────────────────
  const stats = useMemo(() => {
    const total = submissions.length
    const graded = submissions.filter((s) => s.status === 'graded').length
    const pending = total - graded
    const avg =
      graded > 0
        ? submissions.filter((s) => s.score !== null).reduce((sum, s) => sum + (s.score || 0), 0) / graded
        : 0
    return { total, graded, pending, avg: avg.toFixed(1) }
  }, [submissions])

  const calculatedPercentage = useMemo(() => {
    if (!assignment || gradeScore === '' || isNaN(Number(gradeScore))) return null
    const num = parseFloat(gradeScore)
    if (assignment.total_points <= 0) return null
    return Math.round((num / assignment.total_points) * 100)
  }, [assignment, gradeScore])

  if (isCreateRoute) {
    return null
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <div className="text-center space-y-3">
          <Loader2 className="h-8 w-8 animate-spin text-emerald-600 dark:text-emerald-400 mx-auto" />
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Loading coursework details...
          </p>
        </div>
      </div>
    )
  }

  if (!assignment) {
    return (
      <div className="p-8 text-center max-w-md mx-auto space-y-4">
        <AlertCircle className="h-10 w-10 text-amber-500 mx-auto" />
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Assignment Not Found</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          This coursework may have been removed or does not exist.
        </p>
        <Button asChild variant="outline" size="sm">
          <Link href="/staff/assignments">
            <ArrowLeft className="h-3.5 w-3.5 mr-1.5" /> Back to Assignments
          </Link>
        </Button>
      </div>
    )
  }

  const isOverdue =
    assignment.due_date && isValid(new Date(assignment.due_date)) && isPast(new Date(assignment.due_date))

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6 transition-colors duration-300">
      {/* Universal File Preview Modal */}
      {previewTarget && (
        <UniversalFilePreviewModal
          fileUrl={previewTarget.url}
          fileName={previewTarget.name}
          onClose={() => setPreviewTarget(null)}
        />
      )}

      {/* Delete Confirmation Modal */}
      <Dialog open={showDeleteModal} onOpenChange={setShowDeleteModal}>
        <DialogContent className="max-w-md bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800">
          <DialogHeader>
            <DialogTitle className="text-slate-900 dark:text-white">Delete Assignment</DialogTitle>
            <DialogDescription className="text-xs text-slate-500 dark:text-slate-400">
              Are you sure you want to delete &ldquo;{assignment.title}&rdquo;? All submitted student work
              and grades for this assignment will also be permanently deleted.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0 mt-4">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowDeleteModal(false)}
              disabled={deletingAssignment}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={handleDeleteAssignment}
              disabled={deletingAssignment}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              {deletingAssignment ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> Deleting...
                </>
              ) : (
                'Delete Assignment'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Breadcrumb Navigation */}
      <div className="flex items-center justify-between flex-wrap gap-2 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div className="flex items-center gap-2 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
          <Link
            href="/staff"
            className="hover:text-emerald-600 dark:hover:text-emerald-400 flex items-center gap-1 transition-colors"
          >
            <Home className="h-3.5 w-3.5" /> Dashboard
          </Link>
          <ChevronRight className="h-3.5 w-3.5" />
          <Link
            href="/staff/assignments"
            className="hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors"
          >
            Assignments
          </Link>
          <ChevronRight className="h-3.5 w-3.5" />
          <span className="text-slate-900 dark:text-slate-100 font-medium truncate max-w-[200px]">
            {assignment.title}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowDeleteModal(true)}
            className="border-red-200 dark:border-red-900/50 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs h-8"
          >
            <Trash2 className="h-3.5 w-3.5 mr-1" /> Delete
          </Button>
          <Button
            variant="outline"
            size="sm"
            asChild
            className="border-slate-200 dark:border-slate-700 text-xs h-8"
          >
            <Link href="/staff/assignments">
              <ArrowLeft className="mr-1.5 h-3.5 w-3.5" /> All Assignments
            </Link>
          </Button>
        </div>
      </div>

      {/* Assignment Header Card */}
      <Card className="border border-slate-200 dark:border-slate-800 shadow-sm bg-white dark:bg-slate-900">
        <CardContent className="p-5 sm:p-6 space-y-4">
          <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
            <div className="space-y-2 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <Badge
                  className={cn(
                    'border-0 text-xs font-medium',
                    isOverdue
                      ? 'bg-red-50 text-red-600 dark:bg-red-950/60'
                      : 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60'
                  )}
                >
                  {isOverdue ? 'Past Due Date' : assignment.status}
                </Badge>
                <Badge variant="outline" className="border-slate-200 dark:border-slate-700 text-xs">
                  <BookOpen className="h-3 w-3 mr-1 text-emerald-600" />
                  {assignment.subject}
                </Badge>
                {assignment.department && (
                  <Badge variant="outline" className="border-slate-200 dark:border-slate-700 text-xs">
                    {assignment.department}
                  </Badge>
                )}
                {assignment.content && (
                  <Badge className="bg-purple-100 text-purple-700 dark:bg-purple-950/50 dark:text-purple-300 border-0 text-xs">
                    <FileText className="h-3 w-3 mr-1" /> Question Sheet Attached
                  </Badge>
                )}
              </div>

              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
                {assignment.title}
              </h1>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-slate-500 dark:text-slate-400">
                {assignment.due_date && isValid(new Date(assignment.due_date)) && (
                  <span className="flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5" />
                    Due: {format(new Date(assignment.due_date), 'MMM dd, yyyy h:mm a')}
                  </span>
                )}
                <span className="flex items-center gap-1.5 font-medium text-amber-600 dark:text-amber-400">
                  <Award className="h-3.5 w-3.5" />
                  {assignment.total_points} Max Marks
                </span>
                <span className="flex items-center gap-1.5">
                  <Users className="h-3.5 w-3.5" />
                  Classes: {assignment.classes.join(', ')}
                </span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Tabs Layout */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="bg-slate-100 dark:bg-slate-800 p-1">
          <TabsTrigger value="submissions" className="text-xs sm:text-sm">
            Submissions ({submissions.length})
          </TabsTrigger>
          <TabsTrigger value="overview" className="text-xs sm:text-sm">
            Questions & Coursework Materials
          </TabsTrigger>
          <TabsTrigger value="analytics" className="text-xs sm:text-sm">
            Performance Analytics
          </TabsTrigger>
        </TabsList>

        {/* 1. Submissions Management Tab */}
        <TabsContent value="submissions" className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Search students by name or class..."
                value={submissionSearch}
                onChange={(e) => setSubmissionSearch(e.target.value)}
                className="pl-9 h-9 text-xs bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800"
              />
            </div>

            <Select
              value={submissionStatusFilter}
              onValueChange={(v: any) => setSubmissionStatusFilter(v)}
            >
              <SelectTrigger className="h-9 w-full sm:w-[150px] text-xs bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800">
                <SelectValue placeholder="All Submissions" />
              </SelectTrigger>
              <SelectContent className="bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800">
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="submitted">Needs Grading</SelectItem>
                <SelectItem value="graded">Graded</SelectItem>
              </SelectContent>
            </Select>

            <Select value={submissionClassFilter} onValueChange={setSubmissionClassFilter}>
              <SelectTrigger className="h-9 w-full sm:w-[150px] text-xs bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800">
                <SelectValue placeholder="All Classes" />
              </SelectTrigger>
              <SelectContent className="bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800">
                <SelectItem value="all">All Classes</SelectItem>
                {assignment.classes.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <Card className="border border-slate-200 dark:border-slate-800 shadow-sm bg-white dark:bg-slate-900">
            <CardContent className="p-0">
              {filteredSubmissions.length === 0 ? (
                <div className="text-center py-16">
                  <Users className="h-10 w-10 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
                  <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    No submissions found
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    {submissions.length === 0
                      ? 'Students enrolled in the target classes have not turned in responses yet.'
                      : 'No submissions match your active filter.'}
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredSubmissions.map((sub) => {
                    const isLate =
                      assignment.due_date &&
                      isAfter(new Date(sub.submitted_at), new Date(assignment.due_date))

                    return (
                      <div
                        key={sub.id}
                        className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors"
                      >
                        <div className="flex items-center gap-3">
                          <Avatar className="h-10 w-10">
                            <AvatarImage src={sub.student_avatar} />
                            <AvatarFallback className="bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 text-xs font-bold">
                              {sub.student_name.slice(0, 2).toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <h4 className="font-semibold text-sm text-slate-900 dark:text-white">
                                {sub.student_name}
                              </h4>
                              <Badge
                                variant="outline"
                                className="text-[10px] py-0 border-slate-200 dark:border-slate-700"
                              >
                                {sub.student_class}
                              </Badge>
                              {isLate && (
                                <Badge className="bg-red-50 dark:bg-red-950/60 text-red-600 dark:text-red-300 text-[10px] border-0">
                                  <AlertTriangle className="h-2.5 w-2.5 mr-1" /> Late
                                </Badge>
                              )}
                            </div>
                            <p className="text-xs text-slate-400 mt-0.5">
                              Turned in: {format(new Date(sub.submitted_at), 'MMM dd, h:mm a')}
                              {sub.file_name && (
                                <span className="font-mono ml-2 text-slate-500">• {sub.file_name}</span>
                              )}
                            </p>
                          </div>
                        </div>

                        {/* Right: Scores & Actions */}
                        <div className="flex items-center gap-2 self-end md:self-auto flex-wrap">
                          {sub.status === 'graded' ? (
                            <Badge className="bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-xs">
                              {sub.score} / {assignment.total_points}
                            </Badge>
                          ) : (
                            <Badge
                              variant="outline"
                              className="text-amber-600 dark:text-amber-400 border-amber-200 dark:border-amber-900/50 text-xs"
                            >
                              Needs Grading
                            </Badge>
                          )}

                          {sub.file_url && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() =>
                                setPreviewTarget({
                                  url: sub.file_url!,
                                  name: sub.file_name || 'Submission File',
                                })
                              }
                              className="h-8 text-xs text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/50"
                            >
                              <Eye className="h-3.5 w-3.5 mr-1" /> View Work
                            </Button>
                          )}

                          <Button
                            size="sm"
                            onClick={() => openGradeModal(sub)}
                            className="h-8 text-xs bg-emerald-600 hover:bg-emerald-700 text-white"
                          >
                            <Edit className="h-3.5 w-3.5 mr-1" />
                            {sub.status === 'graded' ? 'Edit Grade' : 'Grade'}
                          </Button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* 2. Questions, Overview & Attached Files Tab */}
        <TabsContent value="overview" className="space-y-4">
          {/* Assignment Question Sheet / Content */}
          {assignment.content && (
            <Card className="border border-purple-200/80 dark:border-purple-900/40 shadow-sm bg-purple-50/20 dark:bg-purple-950/10">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-base text-slate-900 dark:text-white flex items-center gap-2">
                  <FileText className="h-4 w-4 text-purple-600 dark:text-purple-400" />
                  Assignment Questions & Problem Set
                </CardTitle>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleCopyQuestions}
                  className="h-7 text-xs text-purple-700 dark:text-purple-300 hover:bg-purple-100 dark:hover:bg-purple-900/40"
                >
                  {copiedQuestions ? (
                    <>
                      <Check className="h-3.5 w-3.5 mr-1 text-emerald-600" /> Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5 mr-1" /> Copy Questions
                    </>
                  )}
                </Button>
              </CardHeader>
              <CardContent>
                <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-purple-100 dark:border-purple-900/40 font-sans text-xs sm:text-sm whitespace-pre-wrap leading-relaxed select-text text-slate-800 dark:text-slate-200">
                  {assignment.content}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Instructions and Description Card */}
          <Card className="border border-slate-200 dark:border-slate-800 shadow-sm bg-white dark:bg-slate-900">
            <CardHeader>
              <CardTitle className="text-base text-slate-900 dark:text-white">
                Coursework Description & Submission Guidelines
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm text-slate-600 dark:text-slate-300">
              {assignment.description && (
                <div>
                  <h4 className="font-semibold text-xs text-slate-400 uppercase tracking-wider mb-1">
                    Overview
                  </h4>
                  <p className="whitespace-pre-wrap bg-slate-50 dark:bg-slate-800/50 p-3 rounded-lg border border-slate-100 dark:border-slate-800">
                    {assignment.description}
                  </p>
                </div>
              )}

              {assignment.instructions && (
                <div>
                  <h4 className="font-semibold text-xs text-slate-400 uppercase tracking-wider mb-1">
                    Specific Submission Guidelines
                  </h4>
                  <p className="whitespace-pre-wrap bg-slate-50 dark:bg-slate-800/50 p-3 rounded-lg border border-slate-100 dark:border-slate-800">
                    {assignment.instructions}
                  </p>
                </div>
              )}

              {/* Attachments Section */}
              {assignment.attachments.length > 0 && (
                <div className="pt-2">
                  <h4 className="font-semibold text-xs text-slate-400 uppercase tracking-wider mb-2">
                    Attached Teacher Coursework Files ({assignment.attachments.length})
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {assignment.attachments.map((file, i) => (
                      <div
                        key={i}
                        className="flex items-center justify-between p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950"
                      >
                        <div className="flex items-center gap-2 truncate flex-1 pr-2">
                          <Paperclip className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          <div className="truncate">
                            <span className="text-xs font-medium truncate block">{file.name}</span>
                            {file.size && (
                              <span className="text-[10px] text-slate-400">
                                {(file.size / (1024 * 1024)).toFixed(2)} MB
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex gap-1 shrink-0">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setPreviewTarget({ url: file.url, name: file.name })}
                            className="h-7 w-7 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/50"
                            title="Preview"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => window.open(file.url, '_blank')}
                            className="h-7 w-7 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/50"
                            title="Download"
                          >
                            <Download className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* 3. Analytics Tab */}
        <TabsContent value="analytics">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Card className="border border-slate-200 dark:border-slate-800 shadow-sm bg-white dark:bg-slate-900">
              <CardContent className="p-4 text-center">
                <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Class Submissions</p>
                <p className="text-3xl font-bold text-slate-900 dark:text-white mt-1">{stats.total}</p>
              </CardContent>
            </Card>

            <Card className="border border-slate-200 dark:border-slate-800 shadow-sm bg-white dark:bg-slate-900">
              <CardContent className="p-4 text-center">
                <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Graded Submissions</p>
                <p className="text-3xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
                  {stats.graded}
                </p>
              </CardContent>
            </Card>

            <Card className="border border-slate-200 dark:border-slate-800 shadow-sm bg-white dark:bg-slate-900">
              <CardContent className="p-4 text-center">
                <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Class Average Score</p>
                <p className="text-3xl font-bold text-blue-600 dark:text-blue-400 mt-1">
                  {stats.avg} / {assignment.total_points}
                </p>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      {/* Grading Evaluation Dialog */}
      <Dialog open={!!selectedSubmission} onOpenChange={(open) => !open && setSelectedSubmission(null)}>
        <DialogContent className="max-w-md bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800">
          <DialogHeader>
            <DialogTitle className="text-slate-900 dark:text-white">Grade Student Submission</DialogTitle>
            <DialogDescription className="text-xs text-slate-500 dark:text-slate-400">
              {selectedSubmission?.student_name} ({selectedSubmission?.student_class})
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div>
              <div className="flex justify-between items-center mb-1">
                <Label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Score (out of {assignment.total_points})
                </Label>
                {calculatedPercentage !== null && (
                  <span
                    className={cn(
                      'text-xs font-bold',
                      calculatedPercentage >= 70
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : calculatedPercentage >= 50
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-red-600 dark:text-red-400'
                    )}
                  >
                    {calculatedPercentage}%
                  </span>
                )}
              </div>

              <Input
                type="number"
                min={0}
                max={assignment.total_points}
                step="0.5"
                value={gradeScore}
                onChange={(e) => setGradeScore(e.target.value)}
                placeholder={`0 - ${assignment.total_points}`}
                className="bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800"
              />

              {/* Quick score buttons */}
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
                  onClick={() => setGradeScore('0')}
                  className="px-2 py-0.5 text-[11px] font-medium rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors"
                >
                  0
                </button>
              </div>
            </div>

            <div>
              <Label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Teacher Feedback & Observations
              </Label>
              <Textarea
                rows={3}
                value={gradeFeedback}
                onChange={(e) => setGradeFeedback(e.target.value)}
                placeholder="Constructive feedback for the student..."
                className="mt-1 bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-xs"
              />
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSelectedSubmission(null)}
              disabled={submittingGrade}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={handleSaveGrade}
              disabled={submittingGrade}
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              {submittingGrade ? (
                <Loader2 className="h-4 w-4 animate-spin mr-1.5" />
              ) : (
                <CheckCircle className="h-4 w-4 mr-1.5" />
              )}
              Save Grade
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}