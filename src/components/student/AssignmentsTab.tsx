'use client'

import React, { useState, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { motion, AnimatePresence } from 'framer-motion'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Search,
  ArrowLeft,
  FileText,
  Calendar,
  Download,
  Paperclip,
  ExternalLink,
  Clock,
  AlertCircle,
  FileSpreadsheet,
  FileCode,
  Image as ImageIcon,
  CheckCircle2,
  Award,
  FilterX,
  User,
  LayoutGrid,
  List as ListIcon,
  X,
  Layers,
  BookOpen,
  ChevronRight,
  Sparkles,
} from 'lucide-react'
import { cn } from '@/lib/utils'

// ============================================================================
// Types
// ============================================================================

export interface AssignmentItem {
  id: string | number
  title: string
  subject?: string
  description?: string
  due_date?: string
  created_at?: string
  teacher_name?: string
  total_marks?: number | string
  total_points?: number | string
  status?: 'pending' | 'submitted' | 'graded' | string
  attachment_urls?: string[] | string | null
  attachment_names?: string[] | string | null
  file_url?: string | null
  file_name?: string | null
}

export interface AssignmentsTabProps {
  stats?: {
    allAssignments?: AssignmentItem[]
    assignments?: AssignmentItem[]
    [key: string]: unknown
  } | AssignmentItem[]
  assignments?: AssignmentItem[]
  handleTabChange: (tab: string) => void
  className?: string
}

interface ParsedAttachment {
  url: string
  name: string
  extension: string
}

// ============================================================================
// Helper Functions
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

function parseAttachments(assignment: AssignmentItem): ParsedAttachment[] {
  if (!assignment) return []

  const urls = parseStringArray(assignment.attachment_urls)
  const names = parseStringArray(assignment.attachment_names)

  if (urls.length === 0 && assignment.file_url) {
    urls.push(assignment.file_url)
    if (assignment.file_name) names.push(assignment.file_name)
  }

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
      return <FileText className="h-3.5 w-3.5 text-rose-500 shrink-0" />
    case 'doc':
    case 'docx':
    case 'txt':
      return <FileText className="h-3.5 w-3.5 text-blue-500 shrink-0" />
    case 'xls':
    case 'xlsx':
    case 'csv':
      return <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
    case 'jpg':
    case 'jpeg':
    case 'png':
    case 'webp':
    case 'gif':
      return <ImageIcon className="h-3.5 w-3.5 text-amber-500 shrink-0" />
    case 'zip':
    case 'rar':
    case 'tar':
    case 'json':
    case 'ts':
    case 'js':
    case 'py':
      return <FileCode className="h-3.5 w-3.5 text-purple-500 shrink-0" />
    default:
      return <Paperclip className="h-3.5 w-3.5 text-slate-400 dark:text-slate-500 shrink-0" />
  }
}

function getUrgencyInfo(dateString?: string) {
  if (!dateString) return null
  const dueDate = new Date(dateString)
  if (isNaN(dueDate.getTime())) return null

  const now = new Date()
  const diffHours = (dueDate.getTime() - now.getTime()) / (1000 * 60 * 60)

  if (diffHours < 0) {
    return {
      label: 'Overdue',
      type: 'overdue' as const,
      borderClass: 'border-l-rose-500',
      badge: (
        <Badge
          variant="outline"
          className="bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-900/50 text-[10px] sm:text-[11px] font-semibold gap-1 px-2 py-0.5"
        >
          <AlertCircle className="h-3 w-3" /> Overdue
        </Badge>
      ),
    }
  }

  if (diffHours <= 24) {
    return {
      label: 'Due Today',
      type: 'due-soon' as const,
      borderClass: 'border-l-amber-500',
      badge: (
        <Badge
          variant="outline"
          className="bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-200 dark:border-amber-900/50 text-[10px] sm:text-[11px] font-semibold gap-1 px-2 py-0.5"
        >
          <Clock className="h-3 w-3" /> Due Today
        </Badge>
      ),
    }
  }

  if (diffHours <= 48) {
    return {
      label: 'Due Soon',
      type: 'due-soon' as const,
      borderClass: 'border-l-orange-500',
      badge: (
        <Badge
          variant="outline"
          className="bg-orange-500/10 text-orange-600 dark:text-orange-400 border-orange-200 dark:border-orange-900/50 text-[10px] sm:text-[11px] font-semibold gap-1 px-2 py-0.5"
        >
          <Clock className="h-3 w-3" /> Due Soon
        </Badge>
      ),
    }
  }

  return {
    label: 'Upcoming',
    type: 'upcoming' as const,
    borderClass: 'border-l-emerald-500',
    badge: null,
  }
}

// ============================================================================
// Main Component
// ============================================================================

export function AssignmentsTab({
  stats,
  assignments: propAssignments,
  handleTabChange,
  className = '',
}: AssignmentsTabProps) {
  const router = useRouter()

  const [searchQuery, setSearchQuery] = useState('')
  const [selectedSubject, setSelectedSubject] = useState<string>('all')
  const [selectedUrgency, setSelectedUrgency] = useState<'all' | 'pending' | 'due-soon' | 'overdue' | 'submitted'>('all')
  const [sortBy, setSortBy] = useState<'due-asc' | 'due-desc' | 'created-desc' | 'points-desc'>('due-asc')
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')

  // Safely extract all assignments from props
  const allAssignments: AssignmentItem[] = useMemo(() => {
    if (Array.isArray(propAssignments) && propAssignments.length > 0) return propAssignments
    if (stats && typeof stats === 'object') {
      if ('allAssignments' in stats && Array.isArray(stats.allAssignments)) return stats.allAssignments
      if ('assignments' in stats && Array.isArray(stats.assignments)) return stats.assignments
      if (Array.isArray(stats)) return stats
    }
    return []
  }, [stats, propAssignments])

  // Extract unique subjects for filter dropdown
  const subjects = useMemo(() => {
    const set = new Set<string>()
    allAssignments.forEach((a) => {
      if (a.subject) set.add(a.subject.trim())
    })
    return Array.from(set).sort()
  }, [allAssignments])

  // Summary Metrics
  const metrics = useMemo(() => {
    let overdueCount = 0
    let dueSoonCount = 0
    let submittedCount = 0

    allAssignments.forEach((a) => {
      const urgency = getUrgencyInfo(a.due_date)
      if (urgency?.type === 'overdue') overdueCount++
      if (urgency?.type === 'due-soon') dueSoonCount++
      if (a.status === 'submitted' || a.status === 'graded') submittedCount++
    })

    return {
      total: allAssignments.length,
      overdue: overdueCount,
      dueSoon: dueSoonCount,
      submitted: submittedCount,
    }
  }, [allAssignments])

  // Filter & Sort Logic
  const filteredAssignments = useMemo(() => {
    return allAssignments
      .filter((assignment) => {
        const query = searchQuery.toLowerCase().trim()
        const matchesQuery =
          !query ||
          assignment.title?.toLowerCase().includes(query) ||
          assignment.subject?.toLowerCase().includes(query) ||
          assignment.description?.toLowerCase().includes(query) ||
          assignment.teacher_name?.toLowerCase().includes(query)

        const matchesSubject =
          selectedSubject === 'all' ||
          assignment.subject?.toLowerCase() === selectedSubject.toLowerCase()

        const urgency = getUrgencyInfo(assignment.due_date)
        const isSubmitted = assignment.status === 'submitted' || assignment.status === 'graded'

        let matchesUrgency = true
        if (selectedUrgency === 'overdue') matchesUrgency = urgency?.type === 'overdue' && !isSubmitted
        if (selectedUrgency === 'due-soon') matchesUrgency = urgency?.type === 'due-soon' && !isSubmitted
        if (selectedUrgency === 'pending') matchesUrgency = !isSubmitted
        if (selectedUrgency === 'submitted') matchesUrgency = isSubmitted

        return matchesQuery && matchesSubject && matchesUrgency
      })
      .sort((a, b) => {
        if (sortBy === 'due-asc') {
          const dateA = a.due_date ? new Date(a.due_date).getTime() : Infinity
          const dateB = b.due_date ? new Date(b.due_date).getTime() : Infinity
          return dateA - dateB
        }
        if (sortBy === 'due-desc') {
          const dateA = a.due_date ? new Date(a.due_date).getTime() : 0
          const dateB = b.due_date ? new Date(b.due_date).getTime() : 0
          return dateB - dateA
        }
        if (sortBy === 'created-desc') {
          const dateA = a.created_at ? new Date(a.created_at).getTime() : 0
          const dateB = b.created_at ? new Date(b.created_at).getTime() : 0
          return dateB - dateA
        }
        if (sortBy === 'points-desc') {
          const ptsA = Number(a.total_marks || a.total_points || 0)
          const ptsB = Number(b.total_marks || b.total_points || 0)
          return ptsB - ptsA
        }
        return 0
      })
  }, [allAssignments, searchQuery, selectedSubject, selectedUrgency, sortBy])

  const formatDate = (dateString?: string) => {
    if (!dateString) return 'No deadline'
    try {
      const d = new Date(dateString)
      if (isNaN(d.getTime())) return 'Invalid date'
      return d.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    } catch {
      return 'N/A'
    }
  }

  const handleDownloadFile = (e: React.MouseEvent, fileUrl: string) => {
    e.stopPropagation()
    if (!fileUrl) return
    window.open(fileUrl, '_blank', 'noopener,noreferrer')
  }

  const handleResetFilters = () => {
    setSearchQuery('')
    setSelectedSubject('all')
    setSelectedUrgency('all')
    setSortBy('due-asc')
  }

  const isFiltering =
    searchQuery.trim() !== '' ||
    selectedSubject !== 'all' ||
    selectedUrgency !== 'all'

  return (
    <TooltipProvider delayDuration={150}>
      <motion.div
        key="assignments-tab"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        className={cn('w-full space-y-4 sm:space-y-6', className)}
      >
        {/* Top Header Banner */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200/80 dark:border-slate-800">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-lg sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 truncate">
                Assignments &amp; Coursework
              </h1>
              <Badge
                variant="secondary"
                className="bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-bold px-2 py-0.5 text-xs border-none"
              >
                {allAssignments.length}
              </Badge>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5 truncate">
              Track your pending homework, submissions, and deadlines.
            </p>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
            <Button
              variant="default"
              size="sm"
              onClick={() => router.push('/student/assignments')}
              className="h-8 sm:h-9 px-3 text-xs sm:text-sm bg-emerald-600 hover:bg-emerald-700 text-white font-semibold shadow-xs cursor-pointer gap-1.5"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Full Portal</span>
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleTabChange('overview')}
              className="h-8 sm:h-9 px-3 text-xs sm:text-sm border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer gap-1"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Overview</span>
            </Button>
          </div>
        </div>

        {/* Responsive Metric Counters (2-col mobile, 4-col desktop) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3">
          <div
            onClick={() => setSelectedUrgency('all')}
            className={cn(
              'p-3 sm:p-3.5 rounded-xl border bg-white dark:bg-slate-900 shadow-2xs flex items-center justify-between cursor-pointer transition-all active:scale-[0.98]',
              selectedUrgency === 'all'
                ? 'border-blue-500 ring-1 ring-blue-500/30'
                : 'border-slate-200/80 dark:border-slate-800'
            )}
          >
            <div>
              <p className="text-[10px] sm:text-xs text-slate-500 dark:text-slate-400 font-semibold uppercase tracking-wider">
                Total Tasks
              </p>
              <p className="text-base sm:text-xl font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                {metrics.total}
              </p>
            </div>
            <FileText className="h-5 w-5 text-blue-500 shrink-0" />
          </div>

          <div
            onClick={() => setSelectedUrgency('due-soon')}
            className={cn(
              'p-3 sm:p-3.5 rounded-xl border bg-white dark:bg-slate-900 shadow-2xs flex items-center justify-between cursor-pointer transition-all active:scale-[0.98]',
              selectedUrgency === 'due-soon'
                ? 'border-amber-500 ring-1 ring-amber-500/30'
                : 'border-slate-200/80 dark:border-slate-800'
            )}
          >
            <div>
              <p className="text-[10px] sm:text-xs text-amber-600 dark:text-amber-400 font-semibold uppercase tracking-wider">
                Due Soon
              </p>
              <p className="text-base sm:text-xl font-bold text-amber-600 dark:text-amber-400 mt-0.5">
                {metrics.dueSoon}
              </p>
            </div>
            <Clock className="h-5 w-5 text-amber-500 shrink-0" />
          </div>

          <div
            onClick={() => setSelectedUrgency('overdue')}
            className={cn(
              'p-3 sm:p-3.5 rounded-xl border bg-white dark:bg-slate-900 shadow-2xs flex items-center justify-between cursor-pointer transition-all active:scale-[0.98]',
              selectedUrgency === 'overdue'
                ? 'border-rose-500 ring-1 ring-rose-500/30'
                : 'border-slate-200/80 dark:border-slate-800'
            )}
          >
            <div>
              <p className="text-[10px] sm:text-xs text-rose-600 dark:text-rose-400 font-semibold uppercase tracking-wider">
                Overdue
              </p>
              <p className="text-base sm:text-xl font-bold text-rose-600 dark:text-rose-400 mt-0.5">
                {metrics.overdue}
              </p>
            </div>
            <AlertCircle className="h-5 w-5 text-rose-500 shrink-0" />
          </div>

          <div
            onClick={() => setSelectedUrgency('submitted')}
            className={cn(
              'p-3 sm:p-3.5 rounded-xl border bg-white dark:bg-slate-900 shadow-2xs flex items-center justify-between cursor-pointer transition-all active:scale-[0.98]',
              selectedUrgency === 'submitted'
                ? 'border-emerald-500 ring-1 ring-emerald-500/30'
                : 'border-slate-200/80 dark:border-slate-800'
            )}
          >
            <div>
              <p className="text-[10px] sm:text-xs text-emerald-600 dark:text-emerald-400 font-semibold uppercase tracking-wider">
                Turned In
              </p>
              <p className="text-base sm:text-xl font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
                {metrics.submitted}
              </p>
            </div>
            <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0" />
          </div>
        </div>

        {/* Mobile-Friendly Filter Toolbar */}
        <div className="bg-white dark:bg-slate-900 p-3 sm:p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs space-y-2.5">
          {/* Horizontal Snap Scroll Filter Chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none -mx-1 px-1">
            <button
              onClick={() => setSelectedUrgency('all')}
              className={cn(
                'px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all cursor-pointer shrink-0',
                selectedUrgency === 'all'
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200'
              )}
            >
              All ({allAssignments.length})
            </button>
            <button
              onClick={() => setSelectedUrgency('pending')}
              className={cn(
                'px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all cursor-pointer shrink-0',
                selectedUrgency === 'pending'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-400 hover:bg-blue-100'
              )}
            >
              To Do
            </button>
            <button
              onClick={() => setSelectedUrgency('due-soon')}
              className={cn(
                'px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all cursor-pointer shrink-0',
                selectedUrgency === 'due-soon'
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 hover:bg-amber-100'
              )}
            >
              Due Soon ({metrics.dueSoon})
            </button>
            <button
              onClick={() => setSelectedUrgency('overdue')}
              className={cn(
                'px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all cursor-pointer shrink-0',
                selectedUrgency === 'overdue'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 hover:bg-rose-100'
              )}
            >
              Overdue ({metrics.overdue})
            </button>
            <button
              onClick={() => setSelectedUrgency('submitted')}
              className={cn(
                'px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all cursor-pointer shrink-0',
                selectedUrgency === 'submitted'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100'
              )}
            >
              Turned In ({metrics.submitted})
            </button>
          </div>

          {/* Search + Dropdowns */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 pt-1 border-t border-slate-100 dark:border-slate-800">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
              <Input
                placeholder="Search coursework or teacher..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-8.5 pr-8 h-8.5 text-xs bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 rounded-xl"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <Select value={selectedSubject} onValueChange={setSelectedSubject}>
                <SelectTrigger className="flex-1 sm:w-[130px] h-8.5 text-xs bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 rounded-xl">
                  <SelectValue placeholder="All Subjects" />
                </SelectTrigger>
                <SelectContent className="bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800">
                  <SelectItem value="all" className="text-xs">All Subjects</SelectItem>
                  {subjects.map((s) => (
                    <SelectItem key={s} value={s} className="text-xs">
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={sortBy} onValueChange={(val: any) => setSortBy(val)}>
                <SelectTrigger className="w-[125px] h-8.5 text-xs bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 rounded-xl">
                  <SelectValue placeholder="Sort" />
                </SelectTrigger>
                <SelectContent className="bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800">
                  <SelectItem value="due-asc" className="text-xs">Due: Soonest</SelectItem>
                  <SelectItem value="due-desc" className="text-xs">Due: Latest</SelectItem>
                  <SelectItem value="created-desc" className="text-xs">Newest Added</SelectItem>
                  <SelectItem value="points-desc" className="text-xs">Highest Marks</SelectItem>
                </SelectContent>
              </Select>

              {/* View Mode Toggle */}
              <div className="hidden xs:flex items-center border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 rounded-xl p-0.5">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setViewMode('grid')}
                  className={cn(
                    'h-7 w-7 p-0 rounded-lg cursor-pointer',
                    viewMode === 'grid'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-2xs'
                      : 'text-slate-400 hover:text-slate-600'
                  )}
                  aria-label="Grid view"
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setViewMode('list')}
                  className={cn(
                    'h-7 w-7 p-0 rounded-lg cursor-pointer',
                    viewMode === 'list'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-2xs'
                      : 'text-slate-400 hover:text-slate-600'
                  )}
                  aria-label="List view"
                >
                  <ListIcon className="h-3.5 w-3.5" />
                </Button>
              </div>

              {isFiltering && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleResetFilters}
                  className="h-8.5 px-2 text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer shrink-0"
                >
                  <FilterX className="h-3.5 w-3.5 mr-1" />
                  <span className="hidden xs:inline">Reset</span>
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Results Counter */}
        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 px-1">
          <span>
            Showing <strong className="text-slate-800 dark:text-slate-200">{filteredAssignments.length}</strong> of{' '}
            {allAssignments.length} assignments
          </span>
          {isFiltering && (
            <span className="italic text-slate-400">Filters applied</span>
          )}
        </div>

        {/* Assignments Presentation */}
        <AnimatePresence mode="popLayout">
          {filteredAssignments.length === 0 ? (
            <motion.div
              key="empty-state"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
            >
              <Card className="border border-dashed border-slate-200 dark:border-slate-800 bg-white/50 dark:bg-slate-900/40 rounded-2xl">
                <CardContent className="p-8 sm:p-12 text-center">
                  <div className="w-12 h-12 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center mx-auto mb-3">
                    <FileText className="h-6 w-6 text-slate-400" />
                  </div>
                  <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 mb-1">
                    No coursework found
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto mb-3">
                    {isFiltering
                      ? 'No coursework matched your filter criteria. Try adjusting or resetting your search.'
                      : 'You do not have any assignments published for your class right now.'}
                  </p>
                  {isFiltering && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleResetFilters}
                      className="text-xs h-8 cursor-pointer"
                    >
                      <FilterX className="mr-1.5 h-3.5 w-3.5" />
                      Clear all filters
                    </Button>
                  )}
                </CardContent>
              </Card>
            </motion.div>
          ) : (
            <div
              className={cn(
                viewMode === 'grid'
                  ? 'grid gap-3 grid-cols-1 md:grid-cols-2 lg:grid-cols-3'
                  : 'space-y-2.5'
              )}
              role="list"
            >
              {filteredAssignments.map((assignment, index) => {
                const files = parseAttachments(assignment)
                const urgency = getUrgencyInfo(assignment.due_date)
                const marks = assignment.total_marks || assignment.total_points
                const borderAccent = urgency?.borderClass || 'border-l-slate-300 dark:border-l-slate-700'
                const isSubmitted = assignment.status === 'submitted' || assignment.status === 'graded'

                return (
                  <motion.div
                    key={assignment.id || index}
                    layout
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    transition={{ duration: 0.2, delay: index * 0.02 }}
                  >
                    <Card
                      onClick={() => router.push(`/student/assignments`)}
                      className={cn(
                        'group hover:shadow-md transition-all duration-200 border border-slate-200/80 dark:border-slate-800 border-l-4 bg-white dark:bg-slate-900 rounded-xl overflow-hidden cursor-pointer flex flex-col justify-between h-full',
                        isSubmitted ? 'border-l-blue-500' : borderAccent
                      )}
                    >
                      <CardHeader className="p-3.5 sm:p-4 pb-2">
                        <div className="flex items-start justify-between gap-2">
                          <CardTitle className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors line-clamp-2 leading-snug">
                            {assignment.title}
                          </CardTitle>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {assignment.subject && (
                              <Badge
                                variant="secondary"
                                className="text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-none px-2 py-0.5"
                              >
                                {assignment.subject}
                              </Badge>
                            )}
                          </div>
                        </div>

                        {/* Status / Urgency Row */}
                        <div className="flex flex-wrap items-center gap-1.5 mt-2">
                          {urgency?.badge}
                          {isSubmitted && (
                            <Badge
                              variant="outline"
                              className="text-[10px] bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300 border-blue-200 dark:border-blue-800 flex items-center gap-1 py-0 px-1.5 font-semibold"
                            >
                              <CheckCircle2 className="h-3 w-3" /> Submitted
                            </Badge>
                          )}
                        </div>
                      </CardHeader>

                      <CardContent className="p-3.5 sm:p-4 pt-1 flex-1 flex flex-col justify-between space-y-2.5">
                        <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                          {assignment.description || 'No description provided.'}
                        </p>

                        {/* Attachment Pills */}
                        {files.length > 0 && (
                          <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 space-y-1">
                            <span className="text-[10px] font-medium text-slate-400 flex items-center gap-1">
                              <Paperclip className="h-2.5 w-2.5" />
                              {files.length} File{files.length !== 1 ? 's' : ''}:
                            </span>
                            <div className="flex flex-wrap gap-1">
                              {files.slice(0, 2).map((file, i) => (
                                <div
                                  key={i}
                                  onClick={(e) => handleDownloadFile(e, file.url)}
                                  className="flex items-center gap-1 bg-slate-100/90 dark:bg-slate-800/80 hover:bg-blue-50 dark:hover:bg-blue-950/50 border border-slate-200/80 dark:border-slate-700 rounded-lg px-2 py-0.5 text-[10px] text-slate-700 dark:text-slate-300 transition-all max-w-[130px] truncate"
                                >
                                  {getFileIcon(file.extension)}
                                  <span className="truncate">{file.name}</span>
                                </div>
                              ))}
                              {files.length > 2 && (
                                <span className="text-[10px] font-medium text-slate-400 bg-slate-100 dark:bg-slate-800 rounded px-1.5 py-0.5 self-center">
                                  +{files.length - 2} more
                                </span>
                              )}
                            </div>
                          </div>
                        )}

                        {/* Footer Meta Row */}
                        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 gap-2 mt-auto">
                          <div className="flex items-center gap-1 text-[11px] font-medium">
                            <Calendar className="h-3 w-3 text-slate-400" />
                            <span>{formatDate(assignment.due_date)}</span>
                          </div>

                          <div className="flex items-center gap-1.5">
                            {marks && (
                              <span className="flex items-center gap-1 text-[10px] font-semibold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 px-1.5 py-0.5 rounded-md border border-amber-200/60 dark:border-amber-900/40">
                                <Award className="h-2.5 w-2.5 text-amber-500" />
                                {marks} pts
                              </span>
                            )}
                            <ChevronRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-blue-500 transition-colors" />
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                )
              })}
            </div>
          )}
        </AnimatePresence>
      </motion.div>
    </TooltipProvider>
  )
}