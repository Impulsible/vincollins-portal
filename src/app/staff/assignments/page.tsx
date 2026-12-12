'use client'

import { useState, useEffect, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { toast } from 'sonner'
import {
  Plus, Search, Loader2, FileText,
  Eye, RefreshCw, Users, Calendar,
  Clock, CheckCircle, AlertCircle, Paperclip, Award, BookOpen,
  Trash2, Filter, AlertTriangle, Inbox, ClipboardCheck
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { format, isPast, differenceInDays, isValid } from 'date-fns'

interface SubmissionCounts {
  total: number    // every submission received
  toGrade: number  // submitted, waiting for the teacher
  graded: number   // already graded
}

interface Assignment {
  id: string
  title: string
  description?: string
  subject: string
  classes: string[]
  department?: string
  due_date: string
  total_points: number
  status: 'draft' | 'published' | 'closed'
  created_at: string
  attachment_urls?: string[]
  file_count?: number
  submission_counts: SubmissionCounts
}

const EMPTY_COUNTS: SubmissionCounts = { total: 0, toGrade: 0, graded: 0 }

type TabKey = 'all' | 'published' | 'draft' | 'overdue' | 'grading'

export default function AssignmentsPage() {
  const router = useRouter()

  const [profile, setProfile] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [assignments, setAssignments] = useState<Assignment[]>([])

  // Filters & Controls
  const [searchQuery, setSearchQuery] = useState('')
  const [activeTab, setActiveTab] = useState<TabKey>('all')
  const [selectedSubject, setSelectedSubject] = useState<string>('all')
  const [sortBy, setSortBy] = useState<'newest' | 'dueSoon' | 'points' | 'toGrade'>('newest')

  // Delete State
  const [assignmentToDelete, setAssignmentToDelete] = useState<Assignment | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  useEffect(() => {
    checkAuth()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const checkAuth = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) {
        router.replace('/portal')
        return
      }

      const { data: profileData } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', session.user.id)
        .single()

      if (profileData) {
        if (!['staff', 'admin', 'teacher'].includes(profileData.role)) {
          toast.error('Access restricted to academic staff only.')
          router.replace('/portal')
          return
        }
        setProfile(profileData)
        await loadAssignments(profileData.id)
      }
    } catch (error) {
      console.error('Auth check error:', error)
      router.replace('/portal')
    } finally {
      setLoading(false)
    }
  }

  const loadAssignments = async (userId: string, showToast = false) => {
    try {
      setRefreshing(true)
      const { data, error } = await supabase
        .from('assignments')
        .select('*')
        .eq('created_by', userId)
        .order('created_at', { ascending: false })

      if (error) throw error

      const rows = data || []

      // Submission counts per assignment (one query for all assignments)
      const counts: Record<string, SubmissionCounts> = {}
      const ids = rows.map((a: any) => a.id)
      if (ids.length > 0) {
        const { data: subs, error: subError } = await supabase
          .from('assignment_submissions')
          .select('assignment_id, status')
          .in('assignment_id', ids)

        if (subError) {
          console.error('Error fetching submission counts:', subError)
        } else {
          subs?.forEach((s: any) => {
            const c = (counts[s.assignment_id] ||= { total: 0, toGrade: 0, graded: 0 })
            c.total += 1
            if (s.status === 'graded') c.graded += 1
            else c.toGrade += 1
          })
        }
      }

      setAssignments(
        rows.map((a: any) => ({ ...a, submission_counts: counts[a.id] || EMPTY_COUNTS }))
      )
      if (showToast) {
        toast.success(`Loaded ${rows.length} assignments`)
      }
    } catch (error) {
      console.error('Error fetching assignments:', error)
      toast.error('Failed to load assignments')
    } finally {
      setRefreshing(false)
    }
  }

  const handleDeleteAssignment = async () => {
    if (!assignmentToDelete) return
    setIsDeleting(true)
    try {
      // 1. Delete associated submissions
      await supabase
        .from('assignment_submissions')
        .delete()
        .eq('assignment_id', assignmentToDelete.id)

      // 2. Delete assignment record
      const { error } = await supabase
        .from('assignments')
        .delete()
        .eq('id', assignmentToDelete.id)

      if (error) throw error

      setAssignments(prev => prev.filter(a => a.id !== assignmentToDelete.id))
      toast.success('Assignment deleted successfully')
      setAssignmentToDelete(null)
    } catch (err: any) {
      console.error('Error deleting assignment:', err)
      toast.error(err.message || 'Failed to delete assignment')
    } finally {
      setIsDeleting(false)
    }
  }

  const uniqueSubjects = useMemo(() => {
    const set = new Set<string>()
    assignments.forEach(a => {
      if (a.subject) set.add(a.subject)
    })
    return Array.from(set)
  }, [assignments])

  const filteredAssignments = useMemo(() => {
    let result = [...assignments]

    if (activeTab === 'published') {
      result = result.filter(a => a.status === 'published' && (!a.due_date || !isPast(new Date(a.due_date))))
    } else if (activeTab === 'draft') {
      result = result.filter(a => a.status === 'draft')
    } else if (activeTab === 'overdue') {
      result = result.filter(a => a.status === 'published' && a.due_date && isPast(new Date(a.due_date)))
    } else if (activeTab === 'grading') {
      result = result.filter(a => a.submission_counts.toGrade > 0)
    }

    if (selectedSubject !== 'all') {
      result = result.filter(a => a.subject === selectedSubject)
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase()
      result = result.filter(a =>
        a.title?.toLowerCase().includes(q) ||
        a.subject?.toLowerCase().includes(q) ||
        a.classes?.some((c: string) => c.toLowerCase().includes(q))
      )
    }

    result.sort((a, b) => {
      if (sortBy === 'newest') {
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      }
      if (sortBy === 'dueSoon') {
        return new Date(a.due_date).getTime() - new Date(b.due_date).getTime()
      }
      if (sortBy === 'points') {
        return (b.total_points || 0) - (a.total_points || 0)
      }
      if (sortBy === 'toGrade') {
        return b.submission_counts.toGrade - a.submission_counts.toGrade
      }
      return 0
    })

    return result
  }, [assignments, activeTab, selectedSubject, searchQuery, sortBy])

  const stats = useMemo(() => {
    return {
      total: assignments.length,
      published: assignments.filter(a => a.status === 'published').length,
      drafts: assignments.filter(a => a.status === 'draft').length,
      overdue: assignments.filter(a => a.due_date && isPast(new Date(a.due_date)) && a.status === 'published').length,
      toGrade: assignments.reduce((sum, a) => sum + a.submission_counts.toGrade, 0),
      withToGrade: assignments.filter(a => a.submission_counts.toGrade > 0).length,
    }
  }, [assignments])

  const getStatusBadge = (assignment: Assignment) => {
    if (assignment.status === 'draft') {
      return (
        <Badge className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-0 font-medium text-xs">
          Draft
        </Badge>
      )
    }

    if (assignment.due_date && isPast(new Date(assignment.due_date))) {
      return (
        <Badge className="bg-red-50 dark:bg-red-950/60 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-800/60 font-medium text-xs">
          <AlertCircle className="h-3 w-3 mr-1" /> Overdue
        </Badge>
      )
    }

    return (
      <Badge className="bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/60 font-medium text-xs">
        <CheckCircle className="h-3 w-3 mr-1" /> Published
      </Badge>
    )
  }

  const getClassesDisplay = (classes: string[]) => {
    if (!classes || classes.length === 0) return 'No target classes'
    if (classes.length <= 2) return classes.join(', ')
    return `${classes.slice(0, 2).join(', ')} +${classes.length - 2} more`
  }

  const getDueStatusText = (dueDateStr: string) => {
    const d = new Date(dueDateStr)
    if (!isValid(d)) return 'No due date'
    if (isPast(d)) return 'Past due'
    const days = differenceInDays(d, new Date())
    if (days === 0) return 'Due today'
    if (days === 1) return 'Due tomorrow'
    return `${days} days remaining`
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <div className="text-center space-y-3">
          <Loader2 className="h-8 w-8 animate-spin text-emerald-600 dark:text-emerald-400 mx-auto" />
          <p className="text-sm text-slate-500 dark:text-slate-400 font-medium">Loading assignments...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6 transition-colors duration-300">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Assignments
          </h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">
            Create, manage coursework, and track student submissions across all assigned classes
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => profile?.id && loadAssignments(profile.id, true)}
            disabled={refreshing}
            className="border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <RefreshCw className={cn("h-4 w-4 mr-2", refreshing && "animate-spin")} />
            Refresh
          </Button>
          <Button
            onClick={() => router.push('/staff/assignments/create')}
            className="bg-emerald-600 hover:bg-emerald-700 text-white font-medium shadow-sm transition-all duration-200"
          >
            <Plus className="h-4 w-4 mr-2" />
            Create Assignment
          </Button>
        </div>
      </div>

      {/* KPI Stats Overview */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
        <Card className="border border-slate-200 dark:border-slate-800 shadow-sm bg-white dark:bg-slate-900">
          <CardContent className="p-4 sm:p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total coursework</p>
              <p className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white mt-1">{stats.total}</p>
            </div>
            <div className="h-11 w-11 rounded-xl bg-blue-50 dark:bg-blue-950/50 flex items-center justify-center text-blue-600 dark:text-blue-400">
              <FileText className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border border-slate-200 dark:border-slate-800 shadow-sm bg-white dark:bg-slate-900">
          <CardContent className="p-4 sm:p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">Published</p>
              <p className="text-2xl sm:text-3xl font-bold text-emerald-700 dark:text-emerald-300 mt-1">{stats.published}</p>
            </div>
            <div className="h-11 w-11 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
              <CheckCircle className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border border-slate-200 dark:border-slate-800 shadow-sm bg-white dark:bg-slate-900">
          <CardContent className="p-4 sm:p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-amber-600 dark:text-amber-400">Drafts</p>
              <p className="text-2xl sm:text-3xl font-bold text-amber-700 dark:text-amber-300 mt-1">{stats.drafts}</p>
            </div>
            <div className="h-11 w-11 rounded-xl bg-amber-50 dark:bg-amber-950/50 flex items-center justify-center text-amber-600 dark:text-amber-400">
              <BookOpen className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border border-slate-200 dark:border-slate-800 shadow-sm bg-white dark:bg-slate-900">
          <CardContent className="p-4 sm:p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-red-600 dark:text-red-400">Past due date</p>
              <p className="text-2xl sm:text-3xl font-bold text-red-700 dark:text-red-300 mt-1">{stats.overdue}</p>
            </div>
            <div className="h-11 w-11 rounded-xl bg-red-50 dark:bg-red-950/50 flex items-center justify-center text-red-600 dark:text-red-400">
              <AlertCircle className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        {/* NEW: submissions waiting for grading */}
        <Card
          role="button"
          tabIndex={0}
          onClick={() => setActiveTab('grading')}
          onKeyDown={(e) => e.key === 'Enter' && setActiveTab('grading')}
          className="col-span-2 lg:col-span-1 cursor-pointer border border-purple-200 dark:border-purple-900/50 shadow-sm bg-purple-50/50 dark:bg-purple-950/20 hover:shadow-md transition-shadow"
        >
          <CardContent className="p-4 sm:p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-purple-700 dark:text-purple-400">Submissions to grade</p>
              <p className="text-2xl sm:text-3xl font-bold text-purple-800 dark:text-purple-300 mt-1">{stats.toGrade}</p>
            </div>
            <div className="h-11 w-11 rounded-xl bg-purple-100 dark:bg-purple-950/60 flex items-center justify-center text-purple-600 dark:text-purple-400">
              <ClipboardCheck className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Control Bar & Filter Actions */}
      <Card className="border border-slate-200 dark:border-slate-800 shadow-sm bg-white dark:bg-slate-900">
        <CardContent className="p-3 sm:p-4 space-y-3">
          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
            {/* Status Tabs */}
            <Tabs value={activeTab} onValueChange={(val: any) => setActiveTab(val)} className="w-full md:w-auto">
              <TabsList className="bg-slate-100 dark:bg-slate-800 w-full justify-start overflow-x-auto p-1">
                <TabsTrigger value="all" className="text-xs sm:text-sm">
                  All ({stats.total})
                </TabsTrigger>
                <TabsTrigger value="published" className="text-xs sm:text-sm">
                  Published ({stats.published})
                </TabsTrigger>
                <TabsTrigger value="draft" className="text-xs sm:text-sm">
                  Drafts ({stats.drafts})
                </TabsTrigger>
                <TabsTrigger value="overdue" className="text-xs sm:text-sm">
                  Overdue ({stats.overdue})
                </TabsTrigger>
                <TabsTrigger value="grading" className="text-xs sm:text-sm gap-1.5">
                  To grade
                  <span
                    className={cn(
                      'rounded-full px-1.5 text-[11px] font-semibold',
                      stats.toGrade > 0
                        ? 'bg-purple-600 text-white'
                        : 'bg-slate-200 text-slate-500 dark:bg-slate-700 dark:text-slate-400'
                    )}
                  >
                    {stats.toGrade}
                  </span>
                </TabsTrigger>
              </TabsList>
            </Tabs>

            {/* Sort Dropdown */}
            <div className="flex items-center gap-2 self-end md:self-auto w-full md:w-auto">
              <Select value={sortBy} onValueChange={(v: any) => setSortBy(v)}>
                <SelectTrigger className="h-9 text-xs w-full md:w-[200px] bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-700">
                  <SelectValue placeholder="Sort by" />
                </SelectTrigger>
                <SelectContent className="bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800">
                  <SelectItem value="newest">Newest first</SelectItem>
                  <SelectItem value="dueSoon">Due date (soonest)</SelectItem>
                  <SelectItem value="toGrade">Most to grade</SelectItem>
                  <SelectItem value="points">Total marks (high to low)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Search & Subject Select Bar */}
          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Search by title, subject, or target class..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 h-10 bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-700 text-sm"
              />
            </div>

            {uniqueSubjects.length > 0 && (
              <Select value={selectedSubject} onValueChange={setSelectedSubject}>
                <SelectTrigger className="h-10 sm:w-[200px] bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-700 text-xs sm:text-sm">
                  <Filter className="h-3.5 w-3.5 mr-2 text-slate-400" />
                  <SelectValue placeholder="All Subjects" />
                </SelectTrigger>
                <SelectContent className="bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800">
                  <SelectItem value="all">All Subjects</SelectItem>
                  {uniqueSubjects.map(sub => (
                    <SelectItem key={sub} value={sub}>{sub}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Assignment List */}
      <Card className="border border-slate-200 dark:border-slate-800 shadow-sm bg-white dark:bg-slate-900 overflow-hidden">
        <CardContent className="p-0">
          {filteredAssignments.length === 0 ? (
            <div className="text-center py-16 px-4">
              <div className="h-16 w-16 rounded-2xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 flex items-center justify-center mx-auto mb-4">
                {activeTab === 'grading' ? (
                  <ClipboardCheck className="h-8 w-8 text-slate-400" />
                ) : (
                  <FileText className="h-8 w-8 text-slate-400" />
                )}
              </div>
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-1">
                {activeTab === 'grading' ? 'Nothing waiting to be graded' : 'No assignments found'}
              </h3>
              <p className="text-slate-500 dark:text-slate-400 text-sm max-w-sm mx-auto mb-6">
                {activeTab === 'grading'
                  ? 'New student submissions will show up here as soon as they are turned in.'
                  : searchQuery || selectedSubject !== 'all' || activeTab !== 'all'
                    ? 'No matching coursework fits your search filters. Try clearing criteria.'
                    : 'Get started by creating your first class assignment and attaching study files.'}
              </p>
              {searchQuery || selectedSubject !== 'all' || activeTab !== 'all' ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => { setSearchQuery(''); setSelectedSubject('all'); setActiveTab('all'); }}
                  className="border-slate-300 dark:border-slate-700"
                >
                  Clear Filters
                </Button>
              ) : (
                <Button
                  onClick={() => router.push('/staff/assignments/create')}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white"
                >
                  <Plus className="h-4 w-4 mr-2" />
                  Create First Assignment
                </Button>
              )}
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredAssignments.map((assignment) => {
                const sc = assignment.submission_counts
                return (
                  <div
                    key={assignment.id}
                    onClick={() => router.push(`/staff/assignments/${assignment.id}`)}
                    className="p-4 sm:p-5 hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-all cursor-pointer group"
                  >
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                      {/* Main Details */}
                      <div className="space-y-2 flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h2 className="font-semibold text-base sm:text-lg text-slate-900 dark:text-slate-100 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors line-clamp-1">
                            {assignment.title}
                          </h2>
                          {getStatusBadge(assignment)}
                          {assignment.attachment_urls && assignment.attachment_urls.length > 0 && (
                            <Badge variant="secondary" className="bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-900/50 text-[11px] font-normal">
                              <Paperclip className="h-3 w-3 mr-1" />
                              {assignment.file_count || assignment.attachment_urls.length} attachment(s)
                            </Badge>
                          )}
                        </div>

                        {/* Metadata Chips */}
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-500 dark:text-slate-400">
                          <span className="flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300">
                            <BookOpen className="h-3.5 w-3.5 text-slate-400" />
                            {assignment.subject}
                          </span>

                          <span className="flex items-center gap-1.5">
                            <Users className="h-3.5 w-3.5 text-slate-400" />
                            {getClassesDisplay(assignment.classes)}
                          </span>

                          <span className="flex items-center gap-1.5 font-medium text-amber-600 dark:text-amber-400">
                            <Award className="h-3.5 w-3.5" />
                            {assignment.total_points} marks
                          </span>

                          {assignment.due_date && (
                            <span className="flex items-center gap-1.5">
                              <Calendar className="h-3.5 w-3.5 text-slate-400" />
                              Due: {format(new Date(assignment.due_date), 'MMM dd, yyyy')}
                            </span>
                          )}

                          {assignment.due_date && (
                            <span className={cn(
                              "flex items-center gap-1 font-medium",
                              isPast(new Date(assignment.due_date))
                                ? "text-red-600 dark:text-red-400"
                                : "text-slate-600 dark:text-slate-400"
                            )}>
                              <Clock className="h-3.5 w-3.5" />
                              {getDueStatusText(assignment.due_date)}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Submission counts */}
                      {assignment.status !== 'draft' && (
                        <div className="flex items-center gap-2 shrink-0">
                          <div
                            className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-800 dark:bg-slate-950/60"
                            title="Total submissions received"
                          >
                            <Inbox className="h-4 w-4 text-slate-400" />
                            <div className="leading-tight">
                              <p className="text-sm font-bold text-slate-900 dark:text-white">{sc.total}</p>
                              <p className="text-[10px] text-slate-500 dark:text-slate-400">
                                {sc.total === 1 ? 'submission' : 'submissions'}
                              </p>
                            </div>
                          </div>
                          <div
                            className={cn(
                              'flex items-center gap-2 rounded-xl border px-3 py-2',
                              sc.toGrade > 0
                                ? 'border-purple-200 bg-purple-50 dark:border-purple-900/50 dark:bg-purple-950/30'
                                : 'border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950/60'
                            )}
                            title="Submitted work waiting to be graded"
                          >
                            <ClipboardCheck
                              className={cn('h-4 w-4', sc.toGrade > 0 ? 'text-purple-600 dark:text-purple-400' : 'text-slate-400')}
                            />
                            <div className="leading-tight">
                              <p
                                className={cn(
                                  'text-sm font-bold',
                                  sc.toGrade > 0 ? 'text-purple-700 dark:text-purple-300' : 'text-slate-900 dark:text-white'
                                )}
                              >
                                {sc.toGrade}
                              </p>
                              <p className="text-[10px] text-slate-500 dark:text-slate-400">to grade</p>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Action Buttons */}
                      <div className="flex items-center gap-2 self-end lg:self-center shrink-0" onClick={(e) => e.stopPropagation()}>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => router.push(`/staff/assignments/${assignment.id}`)}
                          className="text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-xs"
                        >
                          <Eye className="h-4 w-4 mr-1.5" />
                          {sc.toGrade > 0 ? 'Grade work' : 'Submissions'}
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setAssignmentToDelete(assignment)}
                          className="h-8 w-8 text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                          title="Delete assignment"
                          aria-label="Delete assignment"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Delete Confirmation Dialog */}
      <Dialog open={!!assignmentToDelete} onOpenChange={(open) => !open && setAssignmentToDelete(null)}>
        <DialogContent className="max-w-md bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800">
          <DialogHeader>
            <div className="h-10 w-10 rounded-full bg-red-100 dark:bg-red-950/60 text-red-600 flex items-center justify-center mb-2">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <DialogTitle className="text-slate-900 dark:text-white">Delete Assignment</DialogTitle>
            <DialogDescription className="text-slate-500 dark:text-slate-400 text-sm">
              Are you sure you want to delete <span className="font-semibold text-slate-800 dark:text-slate-200">&quot;{assignmentToDelete?.title}&quot;</span>?
              {assignmentToDelete && assignmentToDelete.submission_counts.total > 0
                ? ` This will also remove ${assignmentToDelete.submission_counts.total} student submission${assignmentToDelete.submission_counts.total === 1 ? '' : 's'}${assignmentToDelete.submission_counts.toGrade > 0 ? ` (${assignmentToDelete.submission_counts.toGrade} not yet graded)` : ''} and cannot be undone.`
                : ' All attached files will be permanently removed.'}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-4 gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={() => setAssignmentToDelete(null)}
              disabled={isDeleting}
              className="border-slate-200 dark:border-slate-700"
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeleteAssignment}
              disabled={isDeleting}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              {isDeleting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Trash2 className="h-4 w-4 mr-2" />}
              Delete Permanently
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}