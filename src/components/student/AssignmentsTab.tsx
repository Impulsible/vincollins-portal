'use client'

import React, { useState, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { motion, AnimatePresence } from 'framer-motion'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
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
} from 'lucide-react'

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
    // JSON array: ["url1", "url2"]
    if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
      try {
        const parsed = JSON.parse(trimmed)
        if (Array.isArray(parsed)) {
          return parsed.map((u) => String(u || '').trim()).filter(Boolean)
        }
      } catch {}
    }
    // PostgreSQL array: {url1,url2}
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
      borderClass: 'border-l-rose-500 dark:border-l-rose-500',
      badge: (
        <Badge
          variant="outline"
          className="bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-900/50 text-[11px] font-medium gap-1 px-2 py-0.5"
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
      borderClass: 'border-l-amber-500 dark:border-l-amber-500',
      badge: (
        <Badge
          variant="outline"
          className="bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-200 dark:border-amber-900/50 text-[11px] font-medium gap-1 px-2 py-0.5"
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
      borderClass: 'border-l-orange-500 dark:border-l-orange-500',
      badge: (
        <Badge
          variant="outline"
          className="bg-orange-500/10 text-orange-600 dark:text-orange-400 border-orange-200 dark:border-orange-900/50 text-[11px] font-medium gap-1 px-2 py-0.5"
        >
          <Clock className="h-3 w-3" /> Due Soon
        </Badge>
      ),
    }
  }

  return {
    label: 'Upcoming',
    type: 'upcoming' as const,
    borderClass: 'border-l-emerald-500 dark:border-l-emerald-500',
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
  const [selectedUrgency, setSelectedUrgency] = useState<'all' | 'due-soon' | 'overdue'>('all')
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

    allAssignments.forEach((a) => {
      const urgency = getUrgencyInfo(a.due_date)
      if (urgency?.type === 'overdue') overdueCount++
      if (urgency?.type === 'due-soon') dueSoonCount++
    })

    return {
      total: allAssignments.length,
      overdue: overdueCount,
      dueSoon: dueSoonCount,
    }
  }, [allAssignments])

  // Filter & Sort Logic
  const filteredAssignments = useMemo(() => {
    return allAssignments
      .filter((assignment) => {
        // Search query filter
        const query = searchQuery.toLowerCase().trim()
        const matchesQuery =
          !query ||
          assignment.title?.toLowerCase().includes(query) ||
          assignment.subject?.toLowerCase().includes(query) ||
          assignment.description?.toLowerCase().includes(query) ||
          assignment.teacher_name?.toLowerCase().includes(query)

        // Subject filter
        const matchesSubject =
          selectedSubject === 'all' ||
          assignment.subject?.toLowerCase() === selectedSubject.toLowerCase()

        // Urgency status filter
        const urgency = getUrgencyInfo(assignment.due_date)
        const matchesUrgency =
          selectedUrgency === 'all' ||
          (selectedUrgency === 'overdue' && urgency?.type === 'overdue') ||
          (selectedUrgency === 'due-soon' && urgency?.type === 'due-soon')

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
    if (!dateString) return 'No date set'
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
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.25 }}
        className={`w-full space-y-6 ${className}`}
      >
        {/* Top Header Section */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-4 border-b border-slate-200/80 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                Assignments & Coursework
              </h1>
              <Badge
                variant="secondary"
                className="bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-semibold px-2.5 py-0.5 border-none"
              >
                {allAssignments.length}
              </Badge>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
              Manage your tasks, homework, and submission deadlines across all classes.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <Button
              variant="default"
              size="sm"
              onClick={() => router.push('/student/assignments')}
              className="h-9 px-3.5 text-xs sm:text-sm bg-blue-600 hover:bg-blue-700 text-white font-medium shadow-sm transition-all cursor-pointer"
            >
              <ExternalLink className="mr-1.5 h-4 w-4" />
              Coursework Portal
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleTabChange('overview')}
              className="h-9 px-3 text-xs sm:text-sm border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <ArrowLeft className="mr-1.5 h-4 w-4" />
              Back
            </Button>
          </div>
        </div>

        {/* Quick Metric Badges */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/80 shadow-xs flex items-center gap-3">
            <div className="p-2 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400">
              <FileText className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Total Tasks</p>
              <p className="text-base font-bold text-slate-900 dark:text-slate-100">{metrics.total}</p>
            </div>
          </div>

          <div className="p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/80 shadow-xs flex items-center gap-3">
            <div className="p-2 rounded-lg bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400">
              <Clock className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Due Soon</p>
              <p className="text-base font-bold text-amber-600 dark:text-amber-400">{metrics.dueSoon}</p>
            </div>
          </div>

          <div className="p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/80 shadow-xs flex items-center gap-3">
            <div className="p-2 rounded-lg bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400">
              <AlertCircle className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Overdue</p>
              <p className="text-base font-bold text-rose-600 dark:text-rose-400">{metrics.overdue}</p>
            </div>
          </div>

          <div className="p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/80 shadow-xs flex items-center gap-3">
            <div className="p-2 rounded-lg bg-purple-50 dark:bg-purple-950/50 text-purple-600 dark:text-purple-400">
              <Layers className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Subjects</p>
              <p className="text-base font-bold text-purple-600 dark:text-purple-400">{subjects.length}</p>
            </div>
          </div>
        </div>

        {/* Filter and Control Toolbar */}
        <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/60">
          {/* Search Input */}
          <div className="relative flex-1 min-w-[240px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              placeholder="Search assignments by title, subject, or teacher..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 pr-8 h-9 text-xs sm:text-sm bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5"
                aria-label="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Filter Dropdowns and Actions */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Subject Selector */}
            <Select value={selectedSubject} onValueChange={setSelectedSubject}>
              <SelectTrigger className="h-9 w-[130px] sm:w-[150px] text-xs bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700">
                <SelectValue placeholder="All Subjects" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Subjects</SelectItem>
                {subjects.map((sub) => (
                  <SelectItem key={sub} value={sub}>
                    {sub}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Urgency Filter */}
            <Select
              value={selectedUrgency}
              onValueChange={(val: 'all' | 'due-soon' | 'overdue') => setSelectedUrgency(val)}
            >
              <SelectTrigger className="h-9 w-[120px] text-xs bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="due-soon">Due Soon</SelectItem>
                <SelectItem value="overdue">Overdue</SelectItem>
              </SelectContent>
            </Select>

            {/* Sort Selector */}
            <Select
              value={sortBy}
              onValueChange={(val: 'due-asc' | 'due-desc' | 'created-desc' | 'points-desc') => setSortBy(val)}
            >
              <SelectTrigger className="h-9 w-[140px] text-xs bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700">
                <SelectValue placeholder="Sort by" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="due-asc">Due: Soonest</SelectItem>
                <SelectItem value="due-desc">Due: Latest</SelectItem>
                <SelectItem value="created-desc">Newest Added</SelectItem>
                <SelectItem value="points-desc">Highest Points</SelectItem>
              </SelectContent>
            </Select>

            {/* View Mode Toggle */}
            <div className="flex items-center border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 rounded-lg p-0.5">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setViewMode('grid')}
                className={`h-7.5 w-7.5 p-0 rounded-md cursor-pointer ${
                  viewMode === 'grid'
                    ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-2xs'
                    : 'text-slate-400 hover:text-slate-600'
                }`}
                aria-label="Grid view"
              >
                <LayoutGrid className="h-3.5 w-3.5" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setViewMode('list')}
                className={`h-7.5 w-7.5 p-0 rounded-md cursor-pointer ${
                  viewMode === 'list'
                    ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-2xs'
                    : 'text-slate-400 hover:text-slate-600'
                }`}
                aria-label="List view"
              >
                <ListIcon className="h-3.5 w-3.5" />
              </Button>
            </div>

            {/* Clear Filters Button */}
            {isFiltering && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleResetFilters}
                className="h-9 px-2 text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
              >
                <FilterX className="h-3.5 w-3.5 mr-1" />
                Reset
              </Button>
            )}
          </div>
        </div>

        {/* Results Counter / Filter status */}
        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 px-1">
          <span>
            Showing <strong className="text-slate-800 dark:text-slate-200">{filteredAssignments.length}</strong> of{' '}
            {allAssignments.length} assignments
          </span>
          {isFiltering && (
            <span className="italic text-slate-400">Filters applied</span>
          )}
        </div>

        {/* Assignments Presentation (Grid or List) */}
        <AnimatePresence mode="popLayout">
          {filteredAssignments.length === 0 ? (
            /* Empty State */
            <motion.div
              key="empty-state"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
            >
              <Card className="border border-dashed border-slate-200 dark:border-slate-800 bg-white/50 dark:bg-slate-900/40 rounded-2xl">
                <CardContent className="p-8 sm:p-12 text-center">
                  <div className="w-14 h-14 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center mx-auto mb-3">
                    <FileText className="h-7 w-7 text-slate-400" />
                  </div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-1">
                    No assignments found
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-sm mx-auto mb-4">
                    {isFiltering
                      ? 'No coursework matched your filter criteria. Try adjusting or resetting your search.'
                      : 'You do not have any assignments assigned for your current classes.'}
                  </p>
                  {isFiltering && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleResetFilters}
                      className="text-xs border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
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
              className={
                viewMode === 'grid'
                  ? 'grid gap-4 grid-cols-1 md:grid-cols-2 lg:grid-cols-3'
                  : 'space-y-3'
              }
              role="list"
              aria-label="Assignments list"
            >
              {filteredAssignments.map((assignment, index) => {
                const files = parseAttachments(assignment)
                const urgency = getUrgencyInfo(assignment.due_date)
                const marks = assignment.total_marks || assignment.total_points
                const borderAccent = urgency?.borderClass || 'border-l-slate-300 dark:border-l-slate-700'

                return (
                  <motion.div
                    key={assignment.id || index}
                    layout
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    transition={{ duration: 0.2, delay: index * 0.03 }}
                  >
                    <Card
                      onClick={() => router.push(`/student/assignments?id=${assignment.id}`)}
                      className={`group hover:shadow-md transition-all duration-200 border border-slate-200/80 dark:border-slate-800 border-l-4 ${borderAccent} bg-white dark:bg-slate-900 rounded-xl overflow-hidden cursor-pointer flex flex-col justify-between h-full`}
                    >
                      <CardHeader className="p-4 pb-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <CardTitle className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors line-clamp-2 leading-snug">
                            {assignment.title}
                          </CardTitle>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {assignment.subject && (
                              <Badge
                                variant="secondary"
                                className="text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-none px-2 py-0.5"
                              >
                                {assignment.subject}
                              </Badge>
                            )}
                          </div>
                        </div>

                        {/* Urgency & Status Badge Row */}
                        <div className="flex flex-wrap items-center gap-2 mt-2">
                          {urgency?.badge}
                          {assignment.status === 'submitted' && (
                            <Badge
                              variant="outline"
                              className="text-[10px] bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800 flex items-center gap-1 py-0 px-1.5"
                            >
                              <CheckCircle2 className="h-3 w-3" /> Submitted
                            </Badge>
                          )}
                        </div>
                      </CardHeader>

                      <CardContent className="p-4 pt-1 flex-1 flex flex-col justify-between space-y-3">
                        {/* Description */}
                        <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                          {assignment.description || 'No description provided.'}
                        </p>

                        {/* Attachments Section */}
                        {files.length > 0 && (
                          <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 space-y-1.5">
                            <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500 flex items-center gap-1">
                              <Paperclip className="h-3 w-3" />
                              {files.length} Attachment{files.length !== 1 ? 's' : ''}:
                            </span>
                            <div className="flex flex-wrap gap-1.5">
                              {files.slice(0, 3).map((file, i) => (
                                <Tooltip key={i}>
                                  <TooltipTrigger asChild>
                                    <div
                                      onClick={(e) => handleDownloadFile(e, file.url)}
                                      className="flex items-center gap-1.5 bg-slate-100/90 dark:bg-slate-800/70 hover:bg-blue-50 dark:hover:bg-blue-950/50 border border-slate-200/60 dark:border-slate-700/60 hover:border-blue-200 dark:hover:border-blue-800/60 rounded-md px-2 py-0.5 text-[11px] text-slate-700 dark:text-slate-300 transition-all cursor-pointer"
                                    >
                                      {getFileIcon(file.extension)}
                                      <span className="truncate max-w-[100px]">{file.name}</span>
                                      <Download className="h-3 w-3 text-slate-400 hover:text-blue-600" />
                                    </div>
                                  </TooltipTrigger>
                                  <TooltipContent side="top">
                                    <p className="text-xs">Download {file.name}</p>
                                  </TooltipContent>
                                </Tooltip>
                              ))}
                              {files.length > 3 && (
                                <span className="text-[10px] font-medium text-slate-400 dark:text-slate-500 bg-slate-100 dark:bg-slate-800/60 rounded px-1.5 py-0.5 self-center">
                                  +{files.length - 3} more
                                </span>
                              )}
                            </div>
                          </div>
                        )}

                        {/* Footer Meta Row */}
                        <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between text-xs text-slate-500 dark:text-slate-400 gap-2 mt-auto">
                          <div className="flex items-center gap-1.5 font-medium">
                            <Calendar className="h-3.5 w-3.5 text-slate-400" />
                            <span>Due: {formatDate(assignment.due_date)}</span>
                          </div>

                          <div className="flex items-center gap-2">
                            {marks && (
                              <div className="flex items-center gap-1 text-[11px] font-medium bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 px-2 py-0.5 rounded-full">
                                <Award className="h-3 w-3 text-amber-500" />
                                <span>{marks} pts</span>
                              </div>
                            )}
                            {assignment.teacher_name && (
                              <div className="flex items-center gap-1 text-[11px] text-slate-400" title={`Assigned by ${assignment.teacher_name}`}>
                                <User className="h-3 w-3" />
                                <span className="truncate max-w-[80px]">{assignment.teacher_name}</span>
                              </div>
                            )}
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