// components/admin/report-cards/ReportCardApproval.tsx - PRODUCTION READY
'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { supabase } from '@/lib/supabase'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel,
  AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Label } from '@/components/ui/label'
import { toast } from 'sonner'
import { useReactToPrint } from 'react-to-print'
import {
  Loader2, CheckCircle, XCircle, Eye, FileText,
  Search, RefreshCw, Send, Clock, CheckCircle2,
  User, FileCheck, Download, Sparkles,
  ArrowLeft, Award, TrendingUp, TrendingDown,
  School, Mail, Phone, Edit2, Save, Calendar,
  Lock, EyeOff, Filter, Users, Shield, ShieldCheck, Check,
} from 'lucide-react'
import { useRouter, useSearchParams } from 'next/navigation'
import { cn } from '@/lib/utils'

// ── Types ──────────────────────────────────────────────────────────────────────
type ReportCardStatus = 'generated' | 'pending' | 'approved' | 'published' | 'rejected'

interface SubjectScoreItem {
  name?: string
  subject?: string
  ca?: number
  exam?: number
  total?: number
  grade?: string
  remark?: string
}

interface ReportCard {
  id: string
  student_id: string
  student_name: string
  student_display_name?: string
  student_vin: string
  student_admission_number?: string
  student_photo_url?: string
  class: string
  term: string
  academic_year: string
  subjects_data: SubjectScoreItem[]
  teacher_comments: string
  principal_comments: string
  class_teacher: string
  average_score: number
  total_score?: number
  status: ReportCardStatus
  submitted_at: string
  school_name?: string
  student_email?: string
  student_phone?: string
  next_term_date?: string
  published_at?: string | null
}

interface ReportCardApprovalProps {
  onRefresh?: () => void
  hideBackButton?: boolean
}

// ── Helpers ────────────────────────────────────────────────────────────────────
const formatScore = (val: number | null | undefined): string => {
  if (typeof val !== 'number' || isNaN(val)) return '0.00'
  return val.toFixed(2)
}

const SUBJECT_NAME_MAP: Record<string, string> = {
  'Physical Education': 'PHE',
  'P.H.E.': 'PHE',
  'P H E': 'PHE',
  'Physical and Health Education': 'PHE',
  'Security Edu': 'Security Education',
  'Computer Studies': 'Information Technology',
  'ICT': 'Information Technology',
  'C.R.S.': 'CRS',
  'C.R.K': 'CRS',
  'Christian Religious Studies': 'CRS',
  'Christian Religious Knowledge': 'CRS',
  'C.C.A.': 'CCA',
  'Cultural and Creative Arts': 'CCA',
  'Agric Science': 'Agricultural Science',
  'Basic Sci': 'Basic Science',
  'Basic Tech': 'Basic Technology',
  'Bus Studies': 'Business Studies',
  'Civic Edu': 'Civic Education',
  'Social Std': 'Social Studies',
  'Home Econ': 'Home Economics',
  'Further Maths': 'Further Mathematics',
  'Lit in English': 'Literature in English',
  'English': 'English Studies',
}

const normalizeSubjectName = (name: string): string => {
  const trimmed = name?.trim() || ''
  return SUBJECT_NAME_MAP[trimmed] || trimmed
}

const SUBJECT_ORDER: Record<string, number> = {
  'English Language': 1, 'English Studies': 1, 'Mathematics': 2,
  'Physics': 3, 'Chemistry': 4, 'Further Mathematics': 5, 'Basic Science': 6,
  'Biology': 7, 'Agricultural Science': 8, 'Basic Technology': 9,
  'Economics': 10, 'Geography': 11, 'Social Studies': 12, 'Civic Education': 13,
  'Government': 14, 'History': 15, 'Commerce': 16, 'Financial Accounting': 17,
  'Business Studies': 18, 'Literature in English': 19, 'CRS': 20, 'CCA': 21,
  'Creative Arts': 21, 'Music': 22, 'Yoruba': 23, 'French': 23,
  'Data Processing': 24, 'Information Technology': 25, 'Home Economics': 26,
  'PHE': 27, 'Security Education': 28,
}

const sortSubjectsByOrder = (subjects: SubjectScoreItem[]) =>
  [...subjects].sort((a, b) =>
    (SUBJECT_ORDER[a.name || a.subject || ''] || 999) - (SUBJECT_ORDER[b.name || b.subject || ''] || 999)
  )

const getSubjectGrade = (score: number): string => {
  if (score >= 75) return 'A1'
  if (score >= 70) return 'B2'
  if (score >= 65) return 'B3'
  if (score >= 60) return 'C4'
  if (score >= 55) return 'C5'
  if (score >= 50) return 'C6'
  if (score >= 45) return 'D7'
  if (score >= 40) return 'E8'
  return 'F9'
}

const getSubjectGradeStyle = (grade: string): string => {
  const base = 'text-white font-extrabold px-1.5 py-0.5 rounded text-[10px] print:text-[8.5px] print:px-1.5 print:py-0.2 inline-block tracking-wider text-center min-w-[26px] print:min-w-[22px] shadow-xs'
  switch (grade) {
    case 'A1': return `bg-emerald-600 grade-badge-a1 ${base}`
    case 'B2': return `bg-blue-600 grade-badge-b2 ${base}`
    case 'B3': return `bg-blue-600 grade-badge-b3 ${base}`
    case 'C4': case 'C5': case 'C6': return `bg-cyan-600 grade-badge-c4 ${base}`
    case 'D7': case 'E8': return `bg-amber-600 grade-badge-d7 ${base}`
    case 'F9': return `bg-rose-600 grade-badge-f9 ${base}`
    default: return `bg-slate-600 ${base}`
  }
}

const getSubjectGradeRemark = (grade: string): string =>
  ({ A1: 'Excellent', B2: 'Very Good', B3: 'Good', C4: 'Credit', C5: 'Credit', C6: 'Credit', D7: 'Pass', E8: 'Pass', F9: 'Fail' }[grade] || '')

const getOverallGrade = (score: number): string => {
  if (score >= 80) return 'A'
  if (score >= 70) return 'B'
  if (score >= 60) return 'C'
  if (score >= 50) return 'P'
  return 'F'
}

const getOverallGradeColor = (grade: string): string => {
  switch (grade) {
    case 'A': return 'bg-emerald-100 text-emerald-800 border-emerald-300 overall-badge-a dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800'
    case 'B': return 'bg-blue-100 text-blue-800 border-blue-300 overall-badge-b dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800'
    case 'C': return 'bg-cyan-100 text-cyan-800 border-cyan-300 overall-badge-c dark:bg-cyan-950/60 dark:text-cyan-300 dark:border-cyan-800'
    case 'P': return 'bg-amber-100 text-amber-800 border-amber-300 overall-badge-p dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800'
    case 'F': return 'bg-rose-100 text-rose-800 border-rose-300 overall-badge-f dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800'
    default: return 'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
  }
}

const TERMS = ['First Term', 'Second Term', 'Third Term']
const ACADEMIC_YEARS = ['2024/2025', '2025/2026', '2026/2027']
const CLASSES = ['all', 'JSS 1', 'JSS 2', 'JSS 3', 'SS 1', 'SS 2', 'SS 3']

const getTermValue = (label: string): string =>
  ({ 'First Term': 'first', 'Second Term': 'second', 'Third Term': 'third' }[label] || 'third')

const getTermLabel = (value: string): string =>
  ({ first: 'First Term', second: 'Second Term', third: 'Third Term' }[value] || 'Term')

const isPublishedToStudent = (status: ReportCardStatus) => status === 'published'

const statusConfig: Record<string, { label: string; className: string; icon: any }> = {
  published: { label: 'Published', className: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800/80', icon: CheckCircle2 },
  approved: { label: 'Approved', className: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-400 dark:border-blue-800/80', icon: CheckCircle },
  generated: { label: 'Generated', className: 'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/40 dark:text-violet-400 dark:border-violet-800/80', icon: FileText },
  pending: { label: 'Pending', className: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-800/80', icon: Clock },
  rejected: { label: 'Rejected', className: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-400 dark:border-rose-800/80', icon: XCircle },
}

const StatusPill = ({ status }: { status: string }) => {
  const cfg = statusConfig[status] || {
    label: status,
    className: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
    icon: FileText,
  }
  const Icon = cfg.icon
  return (
    <span className={cn('inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium border', cfg.className)}>
      <Icon className="h-3 w-3 shrink-0" />
      {cfg.label}
    </span>
  )
}

const StatCard = ({
  label, value, iconClass, icon: Icon, valueClass, onClick, active,
}: {
  label: string; value: number; iconClass: string; icon: any
  valueClass?: string; onClick?: () => void; active?: boolean
}) => (
  <button
    type="button"
    onClick={onClick}
    className={cn(
      'w-full text-left p-3.5 sm:p-4 rounded-xl border transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-slate-400 dark:focus:ring-offset-slate-900',
      'bg-white dark:bg-slate-900',
      active 
        ? 'border-slate-800 dark:border-slate-400 shadow-md ring-2 ring-slate-800/10 dark:ring-slate-400/20' 
        : 'border-slate-200 dark:border-slate-800/80 shadow-sm hover:border-slate-300 dark:hover:border-slate-700',
    )}
  >
    <div className="flex items-start justify-between">
      <div>
        <p className="text-[10px] sm:text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-0.5 sm:mb-1">{label}</p>
        <p className={cn('text-xl sm:text-2xl font-bold tracking-tight', valueClass || 'text-slate-900 dark:text-white')}>{value}</p>
      </div>
      <div className={cn('p-2 sm:p-2.5 rounded-lg shrink-0', iconClass)}>
        <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
      </div>
    </div>
  </button>
)

// ── Report Card Certificate Preview ──────────────────────────────────────────
interface PreviewProps {
  card: ReportCard
  schoolSettings: any
  nextTermDate: string
  teacherComment: string
  principalComment: string
  editingTeacher: boolean
  editingPrincipal: boolean
  processingAction: boolean
  onEditTeacher: () => void
  onSaveTeacher: () => void
  onEditPrincipal: () => void
  onSavePrincipal: () => void
  onTeacherChange: (v: string) => void
  onPrincipalChange: (v: string) => void
}

function ReportCardPreview({
  card, schoolSettings, nextTermDate,
  teacherComment, principalComment,
  editingTeacher, editingPrincipal, processingAction,
  onEditTeacher, onSaveTeacher, onEditPrincipal, onSavePrincipal,
  onTeacherChange, onPrincipalChange,
}: PreviewProps) {
  const rawSubjects = card.subjects_data || []
  const normalizedMap = new Map<string, SubjectScoreItem>()
  
  rawSubjects.forEach((s) => {
    const name = normalizeSubjectName(s.name || s.subject || '')
    if (normalizedMap.has(name)) {
      const existing = normalizedMap.get(name)!
      if ((s.total || 0) > (existing.total || 0)) {
        normalizedMap.set(name, { ...s, name, subject: name })
      }
    } else {
      normalizedMap.set(name, { ...s, name, subject: name })
    }
  })
  
  const displaySubjects = sortSubjectsByOrder(Array.from(normalizedMap.values()))
  const subjectCount = displaySubjects.length

  // ── Layout thresholds ────────────────────────────────────────────────────────
  // >= 11 subjects: 100% UNTOUCHED original compact layout
  const isCompact = subjectCount >= 11

  // Dynamic row padding and remark height
  const tableTdPadding = isCompact 
    ? 'py-1 print:py-[2.5px]' 
    : 'py-2 sm:py-2.5 print:py-2'

  const domainRowPadding = isCompact
    ? 'py-0.5 print:py-[2px]'
    : 'py-1 sm:py-1.5 print:py-1'

  const remarkMinHeight = isCompact
    ? 'min-h-[44px] print:min-h-[38px]'
    : 'min-h-[64px] print:min-h-[54px]'

  const computedTotal = displaySubjects.reduce((acc, s) => acc + (Number(s.total) || 0), 0)
  const computedAverage = displaySubjects.length > 0 ? (computedTotal / displaySubjects.length) : (Number(card.average_score) || 0)
  
  const overallGrade = getOverallGrade(computedAverage)
  const formattedAvg = formatScore(computedAverage)
  const termDisplay = getTermLabel(card.term)
  
  const fmtNextTerm = nextTermDate
    ? new Date(nextTermDate).toLocaleDateString('en-NG', { day: 'numeric', month: 'long', year: 'numeric' })
    : 'To be announced'
    
  const bestSubject = displaySubjects.length > 0
    ? displaySubjects.reduce((a, b) => (Number(a.total) || 0) > (Number(b.total) || 0) ? a : b)
    : null
  const worstSubject = displaySubjects.length > 0
    ? displaySubjects.reduce((a, b) => (Number(a.total) || 0) < (Number(b.total) || 0) ? a : b)
    : null
  const showImprove = worstSubject && (Number(worstSubject.total) || 0) < 50
  const canEdit = !isPublishedToStudent(card.status)

  return (
    <div className={cn(
      "print-card-outer bg-[#fdfbf7] dark:bg-slate-900 border-[3.5px] border-[#0f2444] dark:border-blue-950 p-2 sm:p-3 rounded-md shadow-md text-slate-900 dark:text-slate-100 select-text print:p-1.5 print:border-[2.5px] print:shadow-none print:m-0 print:mx-auto",
      !isCompact && "adaptive-fill"
    )}>
      <div className={cn(
        "print-card-inner border-[1.5px] border-[#b45309] bg-white dark:bg-slate-900 relative flex flex-col justify-between",
        isCompact ? "p-3 sm:p-4 print:p-3" : "p-3.5 sm:p-5 print:p-3.5"
      )}>
        
        {/* Certificate Gold Corner Accents */}
        <div className="absolute top-1 left-1 w-3.5 h-3.5 border-t-2 border-l-2 border-[#b45309] pointer-events-none" />
        <div className="absolute top-1 right-1 w-3.5 h-3.5 border-t-2 border-r-2 border-[#b45309] pointer-events-none" />
        <div className="absolute bottom-1 left-1 w-3.5 h-3.5 border-b-2 border-l-2 border-[#b45309] pointer-events-none" />
        <div className="absolute bottom-1 right-1 w-3.5 h-3.5 border-b-2 border-r-2 border-[#b45309] pointer-events-none" />

        {isPublishedToStudent(card.status) && (
          <div className="no-print mb-3 flex items-center gap-2 bg-emerald-50 border border-emerald-200 rounded-md px-3 py-1.5 text-xs text-emerald-800 font-medium">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>This report card is <strong>published</strong> and currently visible to the student.</span>
          </div>
        )}

        {/* TOP SECTION: School Header & Meta */}
        <div>
          {/* Header Section */}
          <div className={cn(
            "border-b-2 border-[#0f2444]",
            isCompact ? "pb-2 mb-2 print:pb-1.5 print:mb-1.5" : "pb-2.5 mb-2.5 sm:pb-3 sm:mb-3 print:pb-2 print:mb-2"
          )}>
            <div className="flex flex-row items-center justify-between gap-2.5 sm:gap-4 print:gap-3">
              
              {/* School Logo */}
              <div className="w-16 h-16 sm:w-20 sm:h-20 print:w-16 print:h-16 shrink-0 flex items-center justify-center border-2 border-[#0f2444] rounded bg-blue-50/70 p-1">
                {schoolSettings.logo ? (
                  <img src={schoolSettings.logo} alt="School Logo" className="w-full h-full object-contain" />
                ) : (
                  <School className="h-8 w-8 sm:h-10 sm:w-10 print:h-8 print:w-8 text-[#0f2444]" />
                )}
              </div>

              {/* School Info */}
              <div className="flex-1 text-center min-w-0 px-1">
                <h1 className="text-base sm:text-xl print:text-lg font-extrabold uppercase text-[#0f2444] dark:text-blue-300 tracking-wide leading-tight break-words">
                  {schoolSettings.name || 'VINCOLLINS COLLEGE'}
                </h1>
                <p className="text-[10px] sm:text-xs print:text-[10px] text-slate-700 dark:text-slate-300 mt-0.5 leading-snug break-words font-medium">
                  {schoolSettings.address || '7/9 Lawani Street, off Ishaga Rd, Surulere, Lagos'}
                </p>
                <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 mt-0.5 text-[9px] sm:text-[11px] print:text-[9.5px] text-slate-600 dark:text-slate-400 font-medium">
                  <span className="flex items-center gap-1">
                    <Mail className="h-3 w-3 print:h-2.5 print:w-2.5 shrink-0 text-slate-500" />
                    <span className="break-all">{schoolSettings.email || 'vincollinscollege@gmail.com'}</span>
                  </span>
                  <span className="text-slate-400 hidden sm:inline">•</span>
                  <span className="flex items-center gap-1">
                    <Phone className="h-3 w-3 print:h-2.5 print:w-2.5 shrink-0 text-slate-500" />
                    {schoolSettings.phone || '+234 912 1155 554'}
                  </span>
                </div>
                <p className="text-[10px] sm:text-xs print:text-[9.5px] italic text-[#b45309] dark:text-amber-400 mt-0.5 font-bold">
                  &ldquo;{schoolSettings.motto || 'Geared Towards Excellence'}&rdquo;
                </p>
                <div className="mt-1 pt-1 sm:mt-1.5 sm:pt-1.5 print:mt-1.5 print:pt-1 border-t border-blue-200 dark:border-blue-900/60">
                  <h2 className="font-extrabold text-xs sm:text-base print:text-sm text-[#0f2444] dark:text-blue-300 leading-tight tracking-wide uppercase">
                    Academic Performance Report
                  </h2>
                  <p className="text-[10px] sm:text-xs print:text-[9.5px] font-bold text-slate-700 dark:text-slate-300 mt-0.5">
                    Academic Session: {card.academic_year} • {termDisplay}
                  </p>
                </div>
              </div>

              {/* Passport Photo with Verification Watermark */}
              <div className="w-16 h-20 sm:w-20 sm:h-24 print:w-16 print:h-20 border-2 border-[#0f2444] rounded overflow-hidden shrink-0 bg-slate-50 relative shadow-sm flex items-center justify-center">
                {card.student_photo_url ? (
                  <img src={card.student_photo_url} alt="Student passport" className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center text-slate-400">
                    <User className="h-8 w-8 sm:h-10 sm:w-10 print:h-8 print:w-8" />
                    <span className="text-[6.5px] sm:text-[7.5px] uppercase tracking-wider font-bold mt-0.5">Photo</span>
                  </div>
                )}
                <div className="absolute bottom-1 left-1/2 -translate-x-1/2 rotate-[-18deg] bg-emerald-600/90 text-white text-[7.5px] sm:text-[8.5px] print:text-[7.5px] font-black px-1.5 py-0.5 rounded shadow tracking-wider uppercase flex items-center gap-0.5 whitespace-nowrap pointer-events-none grade-badge-a1">
                  <ShieldCheck className="h-2.5 w-2.5 shrink-0" /> VERIFIED
                </div>
              </div>
            </div>
          </div>

          {/* Student Meta Details with Dotted Underlines */}
          <div className={cn(
            "grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 sm:gap-y-2 text-[11px] sm:text-xs border-b border-slate-200 dark:border-slate-800 print:grid-cols-2",
            isCompact ? "mb-2 pb-2 print:mb-1.5 print:pb-1.5 print:text-[10px]" : "mb-3 pb-2.5 print:mb-2.5 print:pb-2 print:text-[10.5px]"
          )}>
            <div className="flex items-baseline gap-1.5">
              <span className="font-bold text-slate-800 dark:text-slate-200 shrink-0">Student Name:</span>
              <span className="flex-1 font-semibold text-slate-900 dark:text-white border-b border-dotted border-slate-400 pb-0.5 truncate uppercase">
                {card.student_display_name || card.student_name || 'Unknown'}
              </span>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="font-bold text-slate-800 dark:text-slate-200 shrink-0">Admission No:</span>
              <span className="flex-1 font-semibold font-mono text-slate-900 dark:text-white border-b border-dotted border-slate-400 pb-0.5 truncate">
                {card.student_admission_number || '—'}
              </span>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="font-bold text-slate-800 dark:text-slate-200 shrink-0">Class:</span>
              <span className="flex-1 font-semibold text-slate-900 dark:text-white border-b border-dotted border-slate-400 pb-0.5">
                {card.class || '—'}
              </span>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="font-bold text-slate-800 dark:text-slate-200 shrink-0">Resumes:</span>
              <span className="flex-1 font-semibold text-slate-900 dark:text-white border-b border-dotted border-slate-400 pb-0.5 flex items-center gap-1.5">
                <Calendar className="h-3 w-3 text-blue-700 shrink-0" />
                {fmtNextTerm}
              </span>
            </div>
          </div>
        </div>

        {/* MIDDLE SECTION: Adaptive Scores Table & Domains (Zero Void Engine) */}
        <div className={cn(
          "flex flex-col md:grid md:grid-cols-[2.2fr_1.1fr] print:grid print:grid-cols-[2.2fr_1.1fr]",
          isCompact 
            ? "gap-2.5 mb-2 print:gap-2.5 print:mb-1.5" 
            : "gap-3 mb-3 print:gap-3 print:mb-2.5 items-stretch"
        )}>
          
          {/* Left Column: Scores Table */}
          <div className={cn(
            "min-w-0",
            !isCompact && "flex flex-col h-full justify-between"
          )}>
            <div className={cn(
              "border border-blue-900 rounded-sm overflow-hidden shadow-xs",
              !isCompact && "flex flex-col flex-1 h-full"
            )}>
              <div className={cn(
                "overflow-x-auto",
                !isCompact && "flex flex-col flex-1 h-full"
              )}>
                <table 
                  style={!isCompact ? { height: '100%' } : undefined}
                  className={cn(
                    "w-full border-collapse text-[10px] sm:text-xs table-fixed min-w-[380px] print:min-w-0 print:text-[9.5px]",
                    !isCompact && "flex-1 h-full"
                  )}
                >
                  <thead className="bg-[#1e40af] print-header-blue text-white font-bold tracking-wide shrink-0">
                    <tr>
                      <th className="border border-blue-700 px-2 py-1 sm:py-1.5 print:py-1.5 text-left w-[32%]">Subject</th>
                      <th className="border border-blue-700 px-1 py-1 sm:py-1.5 print:py-1.5 text-center w-[11%]">CA (40)</th>
                      <th className="border border-blue-700 px-1 py-1 sm:py-1.5 print:py-1.5 text-center w-[11%]">Exam (60)</th>
                      <th className="border border-blue-700 px-1 py-1 sm:py-1.5 print:py-1.5 text-center w-[13%]">Total (100)</th>
                      <th className="border border-blue-700 px-1 py-1 sm:py-1.5 print:py-1.5 text-center w-[11%]">Grade</th>
                      <th className="border border-blue-700 px-2 py-1 sm:py-1.5 print:py-1.5 text-left w-[22%]">Remark</th>
                    </tr>
                  </thead>
                  <tbody 
                    style={!isCompact ? { height: '100%' } : undefined}
                    className={cn(
                      "divide-y divide-slate-200 dark:divide-slate-800",
                      !isCompact && "h-full"
                    )}
                  >
                    {displaySubjects.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="text-center py-6 text-slate-500 font-medium">No recorded subject scores found.</td>
                      </tr>
                    ) : (
                      displaySubjects.map((s, idx) => {
                        const grade = s.grade || getSubjectGrade(Number(s.total) || 0)
                        return (
                          <tr 
                            key={`${s.name || s.subject}-${idx}`} 
                            className={cn(
                              idx % 2 === 0 ? 'bg-white dark:bg-slate-900' : 'bg-slate-50/90 dark:bg-slate-800/50',
                              !isCompact && "h-[1px]" // Forces browser table algorithm to distribute vertical height equally
                            )}
                          >
                            <td className={cn("border border-slate-300 dark:border-slate-700 px-2 font-medium text-slate-800 dark:text-slate-200 break-words align-middle", tableTdPadding)}>{s.name || s.subject}</td>
                            <td className={cn("border border-slate-300 dark:border-slate-700 text-center font-mono text-slate-700 dark:text-slate-300 align-middle", tableTdPadding)}>{s.ca ?? 0}</td>
                            <td className={cn("border border-slate-300 dark:border-slate-700 text-center font-mono text-slate-700 dark:text-slate-300 align-middle", tableTdPadding)}>{s.exam ?? 0}</td>
                            <td className={cn("border border-slate-300 dark:border-slate-700 text-center font-bold font-mono text-slate-900 dark:text-white align-middle", tableTdPadding)}>{s.total ?? 0}</td>
                            <td className={cn("border border-slate-300 dark:border-slate-700 text-center align-middle", tableTdPadding)}>
                              <span className={getSubjectGradeStyle(grade)}>{grade}</span>
                            </td>
                            <td className={cn("border border-slate-300 dark:border-slate-700 px-2 text-[9px] sm:text-[10px] print:text-[8.5px] text-slate-700 dark:text-slate-300 break-words font-medium align-middle", tableTdPadding)}>
                              {s.remark || getSubjectGradeRemark(grade)}
                            </td>
                          </tr>
                        )
                      })
                    )}
                  </tbody>
                  <tfoot className="bg-blue-50/80 print-bg-blue-light dark:bg-slate-800 font-bold border-t-2 border-blue-900 text-slate-900 dark:text-white shrink-0">
                    <tr>
                      <td colSpan={3} className="border border-slate-300 dark:border-slate-700 px-2 py-1 sm:py-1.5 print:py-1.5 text-right text-[10px] sm:text-xs print:text-[9px] uppercase tracking-wider text-slate-700 dark:text-slate-300">
                        Total / Average:
                      </td>
                      <td className="border border-slate-300 dark:border-slate-700 text-center py-1 sm:py-1.5 print:py-1.5 font-mono text-slate-950 dark:text-white font-extrabold">{computedTotal}</td>
                      <td className="border border-slate-300 dark:border-slate-700 text-center py-1 sm:py-1.5 print:py-1.5">
                        <span className={cn('px-2 py-0.5 rounded text-[10px] print:text-[8.5px] font-bold border', getOverallGradeColor(overallGrade))}>
                          {overallGrade}
                        </span>
                      </td>
                      <td className="border border-slate-300 dark:border-slate-700 text-center py-1 sm:py-1.5 print:py-1.5 font-mono text-slate-950 dark:text-white font-extrabold">{formattedAvg}%</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          </div>

          {/* Right Column: Summaries & Domains */}
          <div className={cn("flex flex-col justify-between", isCompact ? "space-y-1.5 print:space-y-1.5" : "space-y-2 sm:space-y-2.5 print:space-y-2")}>
            
            {/* Performance Summary Card */}
            <div className="border border-blue-900 rounded-sm overflow-hidden bg-white dark:bg-slate-900 shadow-xs">
              <div className="bg-[#1e40af] print-header-blue text-white text-[10px] sm:text-xs print:text-[10px] font-bold px-2.5 py-1 uppercase tracking-wider">
                Performance Summary
              </div>
              <div className={cn(
                "text-[11px] sm:text-xs print:text-[10px] text-slate-800 dark:text-slate-200",
                isCompact ? "p-1.5 space-y-1 print:p-1.5 print:space-y-0.5" : "p-2 sm:p-2.5 print:p-2 space-y-1.5 print:space-y-1"
              )}>
                <div className="flex justify-between items-center py-0.5">
                  <span className="font-medium text-slate-600 dark:text-slate-400">Total Score:</span>
                  <span className="font-mono font-bold text-slate-950 dark:text-white">{computedTotal}</span>
                </div>
                <div className="flex justify-between items-center py-0.5 border-t border-slate-100 dark:border-slate-800">
                  <span className="font-medium text-slate-600 dark:text-slate-400">Average:</span>
                  <span className="font-mono font-extrabold text-slate-950 dark:text-white">{formattedAvg}%</span>
                </div>
                <div className="flex justify-between items-center py-0.5 border-t border-slate-100 dark:border-slate-800">
                  <span className="font-medium text-slate-600 dark:text-slate-400">Overall Grade:</span>
                  <span className={cn('px-2 py-0.5 rounded text-[10px] print:text-[8.5px] font-bold border', getOverallGradeColor(overallGrade))}>
                    {overallGrade} ({ { A: 'Excellent', B: 'Very Good', C: 'Good', P: 'Pass', F: 'Fail' }[overallGrade] || '' })
                  </span>
                </div>
                {bestSubject && (
                  <div className="flex justify-between items-start text-emerald-800 dark:text-emerald-300 pt-1 border-t border-slate-200 dark:border-slate-800">
                    <span className="flex items-center gap-1 font-semibold text-[10px] print:text-[9px]"><TrendingUp className="h-3 w-3 shrink-0" /> Best:</span>
                    <span className="font-bold text-right text-[10px] print:text-[9px] break-words ml-2 font-mono">
                      {bestSubject.name || bestSubject.subject} ({bestSubject.total})
                    </span>
                  </div>
                )}
                {showImprove && worstSubject && (
                  <div className="flex justify-between items-start text-rose-700 dark:text-rose-400 pt-1 border-t border-slate-100 dark:border-slate-800">
                    <span className="flex items-center gap-1 font-semibold text-[10px] print:text-[9px]"><TrendingDown className="h-3 w-3 shrink-0" /> Needs Focus:</span>
                    <span className="font-bold text-right text-[10px] print:text-[9px] break-words ml-2 font-mono">
                      {worstSubject.name || worstSubject.subject} ({worstSubject.total})
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Affective & Psychomotor Domains */}
            <div className="grid grid-cols-2 md:grid-cols-1 gap-2 sm:gap-2.5 print:grid-cols-1 print:gap-2">
              <div className="border border-slate-300 dark:border-slate-800 rounded-sm overflow-hidden bg-white dark:bg-slate-900">
                <div className="bg-slate-800 print-header-slate text-white text-[9px] sm:text-[10px] print:text-[9px] font-bold px-2 py-0.5 sm:py-1 uppercase tracking-wider">
                  Affective Domain
                </div>
                <div className="p-0.5 sm:p-1">
                  <table className="w-full border-collapse border border-slate-200 dark:border-slate-800 text-[9px] sm:text-[10px] print:text-[9px]">
                    <tbody>
                      {[{name:'Honesty',rating:4},{name:'Neatness',rating:4},{name:'Obedience',rating:4},{name:'Orderliness',rating:3},{name:'Diligence',rating:4},{name:'Punctuality',rating:4},{name:'Leadership',rating:3},{name:'Politeness',rating:4}].map(item => (
                        <tr key={item.name} className="border-b border-slate-100 dark:border-slate-800 last:border-0">
                          <td className={cn("px-1.5 font-medium text-slate-700 dark:text-slate-300", domainRowPadding)}>{item.name}</td>
                          <td className={cn("text-center w-6 font-bold text-blue-800 dark:text-blue-400 font-mono", domainRowPadding)}>{item.rating}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="border border-slate-300 dark:border-slate-800 rounded-sm overflow-hidden bg-white dark:bg-slate-900">
                <div className="bg-slate-800 print-header-slate text-white text-[9px] sm:text-[10px] print:text-[9px] font-bold px-2 py-0.5 sm:py-1 uppercase tracking-wider">
                  Psychomotor Domain
                </div>
                <div className="p-0.5 sm:p-1">
                  <table className="w-full border-collapse border border-slate-200 dark:border-slate-800 text-[9px] sm:text-[10px] print:text-[9px]">
                    <tbody>
                      {[{name:'Handwriting',rating:4},{name:'Verbal Fluency',rating:4},{name:'Sports',rating:3},{name:'Handling Tools',rating:3},{name:'Club Activities',rating:4}].map(item => (
                        <tr key={item.name} className="border-b border-slate-100 dark:border-slate-800 last:border-0">
                          <td className={cn("px-1.5 font-medium text-slate-700 dark:text-slate-300", domainRowPadding)}>{item.name}</td>
                          <td className={cn("text-center w-6 font-bold text-emerald-800 dark:text-emerald-400 font-mono", domainRowPadding)}>{item.rating}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <div className="border border-slate-200 dark:border-slate-800 rounded-sm p-1 sm:p-1.5 print:p-1.5 bg-slate-50 print-bg-slate-light dark:bg-slate-800/50 text-[8px] sm:text-[9px] print:text-[8px] text-slate-600 dark:text-slate-400 font-medium">
              <div className="font-bold text-slate-800 dark:text-slate-200 mb-0.5">Rating Scale:</div>
              <div className="flex flex-wrap gap-x-2 gap-y-0.5">
                <span>5-Ex</span>
                <span>4-V.Good</span>
                <span>3-Good</span>
                <span>2-Fair</span>
                <span>1-Weak</span>
              </div>
            </div>
          </div>
        </div>

        {/* BOTTOM SECTION: Remarks, Grading Key & Verification Footer */}
        <div>
          {/* Bottom Section: Side-by-Side Endorsement Remarks */}
          <div className={cn(
            "grid grid-cols-1 md:grid-cols-2 print:grid-cols-2",
            isCompact 
              ? "gap-2 mb-1.5 print:gap-2 print:mb-1.5" 
              : "gap-2.5 mb-2 print:gap-2.5 print:mb-2"
          )}>
            
            {/* Class Teacher Remark */}
            <div className="border border-purple-300 dark:border-purple-900 rounded-sm overflow-hidden bg-white dark:bg-slate-900 flex flex-col justify-between">
              <div>
                <div className="bg-[#7e22ce] print-header-purple text-white px-2.5 py-0.5 sm:py-1 print:py-1 text-[10px] sm:text-xs print:text-[10px] font-bold flex items-center justify-between gap-1">
                  <span className="flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5 shrink-0" />
                    CLASS TEACHER&apos;S REMARK
                  </span>
                  <span className="no-print">
                    {canEdit && !editingTeacher && (
                      <Button variant="ghost" size="sm"
                        className="h-5 text-[9px] text-white hover:text-white hover:bg-purple-800 px-2 py-0"
                        onClick={onEditTeacher}>
                        <Edit2 className="h-2.5 w-2.5 mr-1" />Edit
                      </Button>
                    )}
                    {canEdit && editingTeacher && (
                      <Button variant="ghost" size="sm"
                        className="h-5 text-[9px] text-white hover:text-white hover:bg-purple-800 px-2 py-0"
                        onClick={onSaveTeacher} disabled={processingAction}>
                        {processingAction ? <Loader2 className="h-2.5 w-2.5 mr-1 animate-spin" /> : <Save className="h-2.5 w-2.5 mr-1" />}
                        Save
                      </Button>
                    )}
                    {!canEdit && (
                      <span className="text-[9px] text-purple-200 flex items-center gap-1">
                        <Lock className="h-2.5 w-2.5" /> Published
                      </span>
                    )}
                  </span>
                </div>
                {canEdit && editingTeacher ? (
                  <div className="p-1.5 bg-purple-50/50 dark:bg-slate-800/50">
                    <Textarea 
                      value={teacherComment} 
                      onChange={e => onTeacherChange(e.target.value)}
                      className="w-full rounded border border-purple-300 dark:border-purple-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-[11px] p-2 min-h-[50px] resize-none focus:outline-none focus:ring-1 focus:ring-purple-600"
                      placeholder="Enter teacher's comments…" 
                    />
                  </div>
                ) : (
                  <div className={cn(
                    "p-2 sm:p-2.5 print:p-2 text-[10px] sm:text-xs print:text-[10px] italic leading-relaxed bg-purple-50/40 print-bg-purple-light dark:bg-purple-950/20 text-slate-800 dark:text-slate-200 break-words font-medium flex items-center",
                    remarkMinHeight
                  )}>
                    "{teacherComment || 'No comment recorded.'}"
                  </div>
                )}
              </div>
              <div className="bg-slate-50 print-bg-slate-light dark:bg-slate-800/80 border-t border-purple-100 dark:border-purple-900/40 px-2.5 py-1 sm:py-1.5 print:py-1 text-[9px] sm:text-[10px] print:text-[9px] text-slate-600 dark:text-slate-400 font-medium flex items-center justify-between">
                <span>Signed: <strong className="text-slate-800 dark:text-slate-200">{card.class_teacher || 'Class Teacher'}</strong></span>
                <span className="inline-flex items-center gap-0.5 text-emerald-700 dark:text-emerald-400 font-semibold text-[8.5px]">
                  <Check className="h-2.5 w-2.5" /> Endorsed
                </span>
              </div>
            </div>

            {/* Principal Remark & Seal */}
            <div className="border border-blue-300 dark:border-blue-900 rounded-sm overflow-hidden bg-white dark:bg-slate-900 flex flex-col justify-between">
              <div>
                <div className="bg-[#1e40af] print-header-blue text-white px-2.5 py-0.5 sm:py-1 print:py-1 text-[10px] sm:text-xs print:text-[10px] font-bold flex items-center justify-between gap-1">
                  <span className="flex items-center gap-1.5">
                    <Award className="h-3.5 w-3.5 shrink-0" />
                    PRINCIPAL&apos;S REMARK & ENDORSEMENT
                  </span>
                  <span className="no-print">
                    {canEdit && !editingPrincipal && (
                      <Button variant="ghost" size="sm"
                        className="h-5 text-[9px] text-white hover:text-white hover:bg-blue-900 px-2 py-0"
                        onClick={onEditPrincipal}>
                        <Edit2 className="h-2.5 w-2.5 mr-1" />Edit
                      </Button>
                    )}
                    {canEdit && editingPrincipal && (
                      <Button variant="ghost" size="sm"
                        className="h-5 text-[9px] text-white hover:text-white hover:bg-blue-900 px-2 py-0"
                        onClick={onSavePrincipal} disabled={processingAction}>
                        {processingAction ? <Loader2 className="h-2.5 w-2.5 mr-1 animate-spin" /> : <Save className="h-2.5 w-2.5 mr-1" />}
                        Save
                      </Button>
                    )}
                    {!canEdit && (
                      <span className="text-[9px] text-blue-200 flex items-center gap-1">
                        <Lock className="h-2.5 w-2.5" /> Published
                      </span>
                    )}
                  </span>
                </div>
                {canEdit && editingPrincipal ? (
                  <div className="p-1.5 bg-blue-50/50 dark:bg-slate-800/50">
                    <Textarea 
                      value={principalComment} 
                      onChange={e => onPrincipalChange(e.target.value)}
                      className="w-full rounded border border-blue-300 dark:border-blue-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-[11px] p-2 min-h-[50px] resize-none focus:outline-none focus:ring-1 focus:ring-blue-600"
                      placeholder="Enter principal's remarks…" 
                    />
                  </div>
                ) : (
                  <div className={cn(
                    "p-2 sm:p-2.5 print:p-2 text-[10px] sm:text-xs print:text-[10px] italic leading-relaxed bg-blue-50/40 print-bg-blue-light dark:bg-blue-950/20 text-slate-800 dark:text-slate-200 break-words font-medium flex items-center",
                    remarkMinHeight
                  )}>
                    "{principalComment || 'No comment recorded.'}"
                  </div>
                )}
              </div>
              <div className="bg-slate-50 print-bg-slate-light dark:bg-slate-800/80 border-t border-blue-100 dark:border-blue-900/40 px-2.5 py-1 sm:py-1.5 print:py-1 text-[9px] sm:text-[10px] print:text-[9px] flex items-center justify-between text-slate-600 dark:text-slate-400 font-medium">
                <span>Status: <strong className="text-slate-800 dark:text-slate-200">Officially Certified</strong></span>
                <div className="rotate-[-6deg] border border-dashed border-blue-900 dark:border-blue-400 bg-blue-50/80 print-bg-blue-light dark:bg-blue-950/60 rounded px-1.5 py-0.5 text-[7.5px] sm:text-[8px] font-black text-blue-950 dark:text-blue-300 uppercase tracking-wider">
                  ★ OFFICIAL SEAL ★
                </div>
              </div>
            </div>
          </div>

          {/* Grading Key */}
          <div className="border border-slate-300 dark:border-slate-800 rounded-sm overflow-hidden bg-white dark:bg-slate-900 mb-2 print:mb-2">
            <div className="bg-slate-800 print-header-slate text-white text-[8.5px] sm:text-[10px] px-2 py-0.5 font-bold">Grading Key</div>
            <div className="p-1 sm:p-1.5 print:p-1.5 bg-white dark:bg-slate-900">
              <div className="grid grid-cols-5 sm:grid-cols-9 gap-1 text-[8px] sm:text-[9.5px] print:text-[8.5px]">
                {(['A1|75-100','B2|70-74','B3|65-69','C4|60-64','C5|55-59','C6|50-54','D7|45-49','E8|40-44','F9|0-39']).map(item => {
                  const [g, r] = item.split('|')
                  return (
                    <div key={g} className="flex items-center gap-1 font-medium">
                      <span className={getSubjectGradeStyle(g)}>{g}</span>
                      <span className="text-slate-700 dark:text-slate-300 font-mono">{r}</span>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>

          {/* Certificate Verification Footer */}
          <div className="border-t border-slate-300 dark:border-slate-800 pt-1 text-center text-[8px] sm:text-[9.5px] print:text-[8px] text-slate-500 dark:text-slate-400 font-semibold uppercase tracking-wider">
            OFFICIAL VERIFIED RECORD • VC-{card.student_admission_number || 'STU'}-{card.academic_year.replace('/', '-')}-{card.term.toUpperCase()} • {schoolSettings.motto || 'Geared Towards Excellence'}
          </div>
        </div>

      </div>
    </div>
  )
}

// ── Main Component ─────────────────────────────────────────────────────────────
export function ReportCardApproval({ onRefresh, hideBackButton = false }: ReportCardApprovalProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [loading, setLoading] = useState(true)
  const [isLoadingTerm, setIsLoadingTerm] = useState(true)
  const [reportCards, setReportCards] = useState<ReportCard[]>([])
  const [selectedClass, setSelectedClass] = useState(searchParams?.get('class') || 'all')
  const [selectedTerm, setSelectedTerm] = useState('')
  const [selectedYear, setSelectedYear] = useState('')
  const [selectedStatus, setSelectedStatus] = useState(searchParams?.get('status') || 'all')
  const [searchQuery, setSearchQuery] = useState('')
  const [currentTerm, setCurrentTerm] = useState('')
  const [currentSession, setCurrentSession] = useState('')
  const [selectedCard, setSelectedCard] = useState<ReportCard | null>(null)
  const [showReviewDialog, setShowReviewDialog] = useState(false)
  const [showRejectDialog, setShowRejectDialog] = useState(false)
  const [showUnpublishDialog, setShowUnpublishDialog] = useState(false)
  const [rejectReason, setRejectReason] = useState('')
  const [principalComment, setPrincipalComment] = useState('')
  const [teacherComment, setTeacherComment] = useState('')
  const [editingPrincipal, setEditingPrincipal] = useState(false)
  const [editingTeacher, setEditingTeacher] = useState(false)
  const [processingAction, setProcessingAction] = useState(false)
  const [profile, setProfile] = useState<any>(null)
  const [schoolSettings, setSchoolSettings] = useState<any>({})
  const [nextTermDate, setNextTermDate] = useState('')
  const [stats, setStats] = useState({
    total: 0, generated: 0, pending: 0,
    approved: 0, published: 0, rejected: 0,
  })
  const reportRef = useRef<HTMLDivElement>(null)

  // Certificate-Preserving Print Style with Adaptive A4 Fit
  const handleDownloadPDF = useReactToPrint({
    contentRef: reportRef,
    documentTitle: `${selectedCard?.student_display_name || selectedCard?.student_name || 'Student'}_Report_Card`,
    pageStyle: `
      @page {
        size: A4 portrait;
        margin: 4.5mm 6mm !important;
      }
      @media print {
        *, *::before, *::after {
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
          color-adjust: exact !important;
        }
        html, body {
          background: #ffffff !important;
          margin: 0 !important;
          padding: 0 !important;
          color: #0f172a !important;
          font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif !important;
        }
        .no-print {
          display: none !important;
        }

        /* Base Outer Card */
        .print-card-outer {
          page-break-inside: avoid !important;
          break-inside: avoid !important;
          width: 100% !important;
          max-width: 100% !important;
          margin: 0 auto !important;
          background: #fdfbf7 !important;
          border: 2.5px solid #0f2444 !important;
          padding: 1.5mm !important;
          box-shadow: none !important;
          border-radius: 2px !important;
          box-sizing: border-box !important;
          color: #0f172a !important;
        }

        /* Adaptive fill for <= 10 subjects: spans entire A4 canvas symmetrically */
        .print-card-outer.adaptive-fill {
          min-height: calc(297mm - 11mm) !important;
          display: flex !important;
          flex-direction: column !important;
          justify-content: space-between !important;
        }

        .print-card-outer.adaptive-fill .print-card-inner {
          flex: 1 !important;
          display: flex !important;
          flex-direction: column !important;
          justify-content: space-between !important;
        }

        .print-card-inner {
          border: 1.5px solid #b45309 !important;
          background: #ffffff !important;
          padding: 3.5mm 4mm !important;
          box-sizing: border-box !important;
          color: #0f172a !important;
        }

        table {
          width: 100% !important;
          border-collapse: collapse !important;
        }
        th, thead tr th {
          color: #ffffff !important;
          background-color: #1e40af !important;
          border-color: #1d4ed8 !important;
        }

        /* ── Section Headers ── */
        .print-header-blue {
          background-color: #1e40af !important;
          color: #ffffff !important;
        }
        .print-header-purple {
          background-color: #7e22ce !important;
          color: #ffffff !important;
        }
        .print-header-slate {
          background-color: #1e293b !important;
          color: #ffffff !important;
        }

        /* ── Tinted Backgrounds ── */
        .print-bg-purple-light {
          background-color: #faf5ff !important;
          color: #1e1b4b !important;
        }
        .print-bg-blue-light {
          background-color: #eff6ff !important;
          color: #172554 !important;
        }
        .print-bg-slate-light {
          background-color: #f8fafc !important;
          color: #0f172a !important;
        }

        /* ── Subject Grade Badges ── */
        .grade-badge-a1 {
          background-color: #059669 !important;
          color: #ffffff !important;
        }
        .grade-badge-b2, .grade-badge-b3 {
          background-color: #2563eb !important;
          color: #ffffff !important;
        }
        .grade-badge-c4, .grade-badge-c5, .grade-badge-c6 {
          background-color: #0891b2 !important;
          color: #ffffff !important;
        }
        .grade-badge-d7, .grade-badge-e8 {
          background-color: #d97706 !important;
          color: #ffffff !important;
        }
        .grade-badge-f9 {
          background-color: #e11d48 !important;
          color: #ffffff !important;
        }

        /* ── Overall Grade Badges ── */
        .overall-badge-a {
          background-color: #d1fae5 !important;
          color: #065f46 !important;
          border-color: #6ee7b7 !important;
        }
        .overall-badge-b {
          background-color: #dbeafe !important;
          color: #1e40af !important;
          border-color: #93c5fd !important;
        }
        .overall-badge-c {
          background-color: #cffafe !important;
          color: #155e75 !important;
          border-color: #67e8f9 !important;
        }
        .overall-badge-p {
          background-color: #fef3c7 !important;
          color: #92400e !important;
          border-color: #fcd34d !important;
        }
        .overall-badge-f {
          background-color: #ffe4e6 !important;
          color: #9f1239 !important;
          border-color: #fda4af !important;
        }

        /* Prevent dark-mode text bleeding onto print page */
        .print-card-outer * {
          color-scheme: light !important;
        }
      }
    `,
  })

  const getDisplayName = (card: ReportCard) =>
    card.student_display_name || card.student_name || 'Unknown Student'

  const fetchCurrentTerm = useCallback(async () => {
    try {
      const { data: settings, error } = await supabase
        .from('school_settings')
        .select('current_term, current_session')
        .order('created_at', { ascending: false })
        .limit(1)
        .single()
      if (error) {
        setCurrentTerm('third')
        setCurrentSession('2025/2026')
        setIsLoadingTerm(false)
        return
      }
      if (settings) {
        const term = settings.current_term || 'third'
        const session = settings.current_session || '2025/2026'
        
        setCurrentTerm(term)
        setCurrentSession(session)
        
        if (!selectedTerm) setSelectedTerm(getTermLabel(term))
        if (!selectedYear) setSelectedYear(session)
      }
    } catch {
      setCurrentTerm('third')
      setCurrentSession('2025/2026')
    } finally {
      setIsLoadingTerm(false)
    }
  }, [selectedTerm, selectedYear])

  useEffect(() => {
    const loadSessionProfile = async () => {
      const { data: { session } } = await supabase.auth.getSession()
      if (session?.user) {
        const { data } = await supabase.from('profiles').select('*').eq('id', session.user.id).single()
        setProfile(data)
      }
    }
    loadSessionProfile()
  }, [])

  useEffect(() => {
    const loadSchoolSettings = async () => {
      const { data } = await supabase.from('school_settings').select('*').maybeSingle()
      if (data) {
        setSchoolSettings({
          name: data.school_name || 'VINCOLLINS COLLEGE',
          address: data.school_address || '7/9 Lawani Street, off Ishaga Rd, Surulere, Lagos',
          phone: data.school_phone || '+234 912 1155 554',
          email: data.school_email || 'vincollinscollege@gmail.com',
          logo: data.logo_path || '',
          motto: data.school_motto || 'Geared Towards Excellence',
        })
      }
    }
    loadSchoolSettings()
  }, [])

  useEffect(() => {
    const loadNextTermDate = async () => {
      try {
        const { data } = await supabase.from('system_settings').select('value').eq('key', 'next_term_date').maybeSingle()
        if (data?.value) setNextTermDate(data.value)
      } catch (e) { 
        console.error('Failed to load next term date:', e) 
      }
    }
    loadNextTermDate()
  }, [])

  useEffect(() => {
    fetchCurrentTerm()
  }, [fetchCurrentTerm])

  const loadReportCards = useCallback(async () => {
    setLoading(true)
    try {
      const termValue = getTermValue(selectedTerm)
      let query = supabase.from('report_cards').select('*')
        .eq('term', termValue).eq('academic_year', selectedYear)
        .order('submitted_at', { ascending: false })
      if (selectedClass !== 'all') query = query.eq('class', selectedClass)
      if (selectedStatus !== 'all') query = query.eq('status', selectedStatus)
      const { data, error } = await query
      if (error) throw error
      const studentIds = data?.map((rc: any) => rc.student_id).filter(Boolean) || []
      let studentData: Record<string, any> = {}
      
      if (studentIds.length > 0) {
        const { data: students } = await supabase
          .from('profiles')
          .select('id, email, photo_url, admission_number, display_name, full_name, is_active')
          .in('id', studentIds)
          .eq('is_active', true)
        
        studentData = (students || []).reduce((acc: any, s: any) => {
          acc[s.id] = {
            email: s.email || '',
            photo_url: s.photo_url || '',
            admission_number: s.admission_number || '',
            display_name: s.display_name || s.full_name || '',
          }
          return acc
        }, {})
      }
      const cards: ReportCard[] = (data || [])
        .filter((rc: any) => studentData[rc.student_id] !== undefined)
        .map((rc: any) => {
          const rawSubjects = rc.subjects_data || []
          const normalizedSubjectsMap = new Map<string, SubjectScoreItem>()
          
          rawSubjects.forEach((s: any) => {
            const name = normalizeSubjectName(s.name || s.subject || '')
            if (normalizedSubjectsMap.has(name)) {
              const existing = normalizedSubjectsMap.get(name)!
              if ((s.total || 0) > (existing.total || 0)) {
                normalizedSubjectsMap.set(name, { ...s, name, subject: name })
              }
            } else {
              normalizedSubjectsMap.set(name, { ...s, name, subject: name })
            }
          })
          
          const uniqueSubjects = Array.from(normalizedSubjectsMap.values())
          const totalFromSubjects = uniqueSubjects.reduce((acc, s) => acc + (Number(s.total) || 0), 0)
          const computedAvg = uniqueSubjects.length > 0 ? (totalFromSubjects / uniqueSubjects.length) : (Number(rc.average_score) || 0)
          
          return {
            id: rc.id,
            student_id: rc.student_id,
            student_name: rc.student_name || 'Unknown',
            student_display_name: studentData[rc.student_id]?.display_name || rc.student_display_name || rc.student_name,
            student_vin: rc.student_vin || 'N/A',
            student_admission_number: studentData[rc.student_id]?.admission_number || rc.student_admission_number || '',
            student_photo_url: studentData[rc.student_id]?.photo_url || rc.student_photo_url || '',
            class: rc.class,
            term: rc.term,
            academic_year: rc.academic_year,
            subjects_data: uniqueSubjects,
            teacher_comments: rc.teacher_comments || 'No comment recorded.',
            principal_comments: rc.principal_comments || 'No comment recorded.',
            class_teacher: rc.class_teacher || 'Unknown',
            average_score: computedAvg,
            total_score: totalFromSubjects || rc.total_score || 0,
            status: rc.status || 'pending',
            submitted_at: rc.submitted_at || rc.generated_at || new Date().toISOString(),
            school_name: rc.school_name || '',
            student_email: studentData[rc.student_id]?.email || '',
            student_phone: rc.student_phone || '',
            next_term_date: rc.next_term_date || nextTermDate || '',
            published_at: rc.published_at || null,
          }
        })
      const filtered = searchQuery
        ? cards.filter(c => {
            const q = searchQuery.toLowerCase()
            return (
              c.student_display_name?.toLowerCase().includes(q) ||
              c.student_name?.toLowerCase().includes(q) ||
              c.student_vin?.toLowerCase().includes(q) ||
              c.student_admission_number?.toLowerCase().includes(q)
            )
          })
        : cards
      setReportCards(filtered)
      setStats({
        total: cards.length,
        generated: cards.filter(c => c.status === 'generated').length,
        pending: cards.filter(c => c.status === 'pending').length,
        approved: cards.filter(c => c.status === 'approved').length,
        published: cards.filter(c => c.status === 'published').length,
        rejected: cards.filter(c => c.status === 'rejected').length,
      })
    } catch (e) {
      console.error(e)
      toast.error('Failed to load report cards')
    } finally {
      setLoading(false)
    }
  }, [selectedTerm, selectedYear, selectedClass, selectedStatus, searchQuery, nextTermDate])

  useEffect(() => { 
    if (!isLoadingTerm && selectedTerm && selectedYear) {
      loadReportCards() 
    }
  }, [loadReportCards, isLoadingTerm, selectedTerm, selectedYear])

  // ── Actions ────────────────────────────────────────────────────────────────
  const handleSaveTeacherComment = async () => {
    if (!selectedCard) return
    setProcessingAction(true)
    try {
      const { error } = await supabase.from('report_cards').update({ teacher_comments: teacherComment }).eq('id', selectedCard.id)
      if (error) throw error
      setEditingTeacher(false)
      setSelectedCard({ ...selectedCard, teacher_comments: teacherComment })
      toast.success('Teacher comment saved')
      loadReportCards()
      onRefresh?.()
    } catch {
      toast.error('Failed to update teacher comment')
    } finally {
      setProcessingAction(false)
    }
  }

  const handleSavePrincipalComment = async () => {
    if (!selectedCard) return
    setProcessingAction(true)
    try {
      const { error } = await supabase.from('report_cards').update({ principal_comments: principalComment }).eq('id', selectedCard.id)
      if (error) throw error
      setEditingPrincipal(false)
      setSelectedCard({ ...selectedCard, principal_comments: principalComment })
      toast.success('Principal comment saved')
      loadReportCards()
      onRefresh?.()
    } catch {
      toast.error('Failed to update principal comment')
    } finally {
      setProcessingAction(false)
    }
  }

  const handleApproveCard = async () => {
    if (!selectedCard) return
    setProcessingAction(true)
    try {
      const { error } = await supabase.from('report_cards').update({
        status: 'approved',
        principal_comments: principalComment,
        teacher_comments: teacherComment,
        approved_by: profile?.id,
        approved_at: new Date().toISOString(),
      }).eq('id', selectedCard.id)
      if (error) throw error
      toast.success('Report card approved and ready for publication')
      setShowReviewDialog(false)
      loadReportCards()
      onRefresh?.()
    } catch {
      toast.error('Failed to approve report card')
    } finally {
      setProcessingAction(false)
    }
  }

  const handlePublishCard = async () => {
    if (!selectedCard) return
    setProcessingAction(true)
    try {
      const { error } = await supabase.from('report_cards').update({
        status: 'published',
        principal_comments: principalComment,
        teacher_comments: teacherComment,
        published_by: profile?.id,
        published_at: new Date().toISOString(),
      }).eq('id', selectedCard.id)
      if (error) throw error
      if (selectedCard.student_id) {
        await supabase.from('notifications').insert({
          user_id: selectedCard.student_id,
          title: '📄 Report Card Available',
          message: `Your ${getTermLabel(selectedCard.term)} report card for ${selectedCard.academic_year} has been published.`,
          type: 'report_card_published',
          link: '/student/report-card',
          metadata: { report_card_id: selectedCard.id, term: selectedCard.term, year: selectedCard.academic_year },
        })
      }
      toast.success('Report card published successfully')
      setShowReviewDialog(false)
      loadReportCards()
      onRefresh?.()
    } catch {
      toast.error('Failed to publish report card')
    } finally {
      setProcessingAction(false)
    }
  }

  const handleUnpublishCard = async () => {
    if (!selectedCard) return
    setProcessingAction(true)
    try {
      const { error } = await supabase.from('report_cards').update({
        status: 'generated',
        published_at: null,
      }).eq('id', selectedCard.id)
      if (error) throw error
      toast.success('Report card unpublished')
      setShowUnpublishDialog(false)
      setShowReviewDialog(false)
      loadReportCards()
      onRefresh?.()
    } catch {
      toast.error('Failed to unpublish report card')
    } finally {
      setProcessingAction(false)
    }
  }

  const handleRejectCard = async () => {
    if (!selectedCard || !rejectReason.trim()) {
      toast.error('Please specify a rejection reason')
      return
    }
    setProcessingAction(true)
    try {
      const { error } = await supabase.from('report_cards').update({
        status: 'rejected',
        rejected_reason: rejectReason,
        rejected_by: profile?.id,
        rejected_at: new Date().toISOString(),
      }).eq('id', selectedCard.id)
      if (error) throw error
      if (selectedCard.student_id) {
        await supabase.from('notifications').insert({
          user_id: selectedCard.student_id,
          title: 'Report Card Requires Revision',
          message: `Your report card has been returned for review: ${rejectReason}`,
          type: 'report_card_rejected',
          link: '/student/report-card',
          metadata: { report_card_id: selectedCard.id, reason: rejectReason },
        })
      }
      toast.success('Report card returned for revision')
      setShowRejectDialog(false)
      setShowReviewDialog(false)
      setRejectReason('')
      loadReportCards()
      onRefresh?.()
    } catch {
      toast.error('Failed to reject report card')
    } finally {
      setProcessingAction(false)
    }
  }

  const handleBulkApprove = async () => {
    const targetCards = reportCards.filter(c => c.status === 'generated')
    if (!targetCards.length) {
      toast.error('No generated report cards to approve')
      return
    }
    if (!confirm(`Approve ${targetCards.length} report cards?\nThey will not be visible to students until published.`)) return
    setProcessingAction(true)
    try {
      const ids = targetCards.map(c => c.id)
      const { error } = await supabase
        .from('report_cards')
        .update({
          status: 'approved',
          approved_by: profile?.id,
          approved_at: new Date().toISOString(),
        })
        .in('id', ids)
      if (error) throw error
      toast.success(`Successfully approved ${targetCards.length} report cards`)
      loadReportCards()
      onRefresh?.()
    } catch (e) {
      console.error(e)
      toast.error('An error occurred during bulk approval')
    } finally {
      setProcessingAction(false)
    }
  }

  const handleBulkPublish = async () => {
    const targetCards = reportCards.filter(c => c.status === 'approved')
    if (!targetCards.length) {
      toast.error('No approved report cards ready for publication')
      return
    }
    if (!confirm(`Publish ${targetCards.length} approved report cards?\nStudents will instantly have access.`)) return
    setProcessingAction(true)
    try {
      const ids = targetCards.map(c => c.id)
      const now = new Date().toISOString()
      
      const { error } = await supabase
        .from('report_cards')
        .update({
          status: 'published',
          published_by: profile?.id,
          published_at: now,
        })
        .in('id', ids)
      if (error) throw error
      const notifications = targetCards
        .filter(c => Boolean(c.student_id))
        .map(c => ({
          user_id: c.student_id,
          title: '📄 Report Card Available',
          message: `Your ${getTermLabel(c.term)} report card for ${c.academic_year} has been published.`,
          type: 'report_card_published',
          link: '/student/report-card',
          metadata: { report_card_id: c.id, term: c.term, year: c.academic_year },
        }))
      if (notifications.length > 0) {
        await supabase.from('notifications').insert(notifications)
      }
      toast.success(`Published ${targetCards.length} report cards successfully`)
      loadReportCards()
      onRefresh?.()
    } catch (e) {
      console.error(e)
      toast.error('An error occurred during bulk publishing')
    } finally {
      setProcessingAction(false)
    }
  }

  const handleBulkPublishAll = async () => {
    const targetCards = reportCards.filter(c => c.status === 'generated' || c.status === 'approved')
    if (!targetCards.length) {
      toast.error('No pending cards available to publish')
      return
    }
    if (!confirm(`Publish all ${targetCards.length} eligible report cards directly to students?`)) return
    setProcessingAction(true)
    try {
      const ids = targetCards.map(c => c.id)
      const now = new Date().toISOString()
      
      const { error } = await supabase
        .from('report_cards')
        .update({
          status: 'published',
          published_by: profile?.id,
          published_at: now,
        })
        .in('id', ids)
      if (error) throw error
      const notifications = targetCards
        .filter(c => Boolean(c.student_id))
        .map(c => ({
          user_id: c.student_id,
          title: '📄 Report Card Available',
          message: `Your ${getTermLabel(c.term)} report card for ${c.academic_year} has been published.`,
          type: 'report_card_published',
          link: '/student/report-card',
          metadata: { report_card_id: c.id, term: c.term, year: c.academic_year },
        }))
      if (notifications.length > 0) {
        await supabase.from('notifications').insert(notifications)
      }
      toast.success(`Published ${targetCards.length} report cards!`)
      loadReportCards()
      onRefresh?.()
    } catch (e) {
      console.error(e)
      toast.error('An error occurred during bulk publish all')
    } finally {
      setProcessingAction(false)
    }
  }

  const handleViewCard = (card: ReportCard) => {
    setSelectedCard(card)
    setPrincipalComment(card.principal_comments || 'No comment recorded.')
    setTeacherComment(card.teacher_comments || 'No comment recorded.')
    setEditingPrincipal(false)
    setEditingTeacher(false)
    setShowReviewDialog(true)
  }

  const unpublishedCount = stats.generated + stats.approved

  if (isLoadingTerm || loading) {
    return (
      <div className="min-h-[50vh] flex flex-col items-center justify-center gap-3 bg-slate-50 dark:bg-slate-950 transition-colors duration-200">
        <div className="w-12 h-12 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-blue-600 dark:text-blue-400" />
        </div>
        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
          {isLoadingTerm ? 'Loading academic settings…' : 'Loading report cards…'}
        </p>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 transition-colors duration-200">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-4 sm:space-y-6">
        
        {/* Navigation & Header */}
        {!hideBackButton && (
          <button
            type="button"
            onClick={() => router.push('/admin/broad-sheet')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Broad Sheet
          </button>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">Report Card Approvals</h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              Review, modify remarks, and publish student performance records.
              {currentTerm && (
                <span className="ml-2 font-semibold text-blue-600 dark:text-blue-400">
                  (Current Session: {currentSession} • {getTermLabel(currentTerm)})
                </span>
              )}
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {stats.generated > 0 && (
              <Button 
                onClick={handleBulkApprove} 
                disabled={processingAction} 
                size="sm"
                className="bg-violet-600 hover:bg-violet-700 text-white shadow-sm h-8 text-xs font-semibold"
              >
                {processingAction ? <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> : <CheckCircle className="h-3.5 w-3.5 mr-1.5" />}
                Approve All ({stats.generated})
              </Button>
            )}
            {stats.approved > 0 && (
              <Button 
                onClick={handleBulkPublish} 
                disabled={processingAction} 
                size="sm"
                className="bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm h-8 text-xs font-semibold"
              >
                {processingAction ? <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> : <Send className="h-3.5 w-3.5 mr-1.5" />}
                Publish Approved ({stats.approved})
              </Button>
            )}
            {unpublishedCount > 0 && (
              <Button 
                onClick={handleBulkPublishAll} 
                disabled={processingAction} 
                size="sm"
                className="bg-slate-900 hover:bg-slate-800 dark:bg-slate-700 dark:hover:bg-slate-600 text-white shadow-sm h-8 text-xs font-semibold"
              >
                {processingAction ? <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> : <Send className="h-3.5 w-3.5 mr-1.5" />}
                Publish All Ready ({unpublishedCount})
              </Button>
            )}
            <Button 
              variant="outline" 
              onClick={loadReportCards} 
              size="sm"
              className="border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 h-8 text-xs font-semibold"
            >
              <RefreshCw className="h-3.5 w-3.5 mr-1.5" />Refresh
            </Button>
          </div>
        </div>

        {/* Informational Banner */}
        <div className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 text-amber-800 dark:text-amber-300 text-xs font-medium">
          <Shield className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <span>Restricted Visibility: Only report cards with status <strong>Published</strong> are accessible on student portals.</span>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-3">
          <StatCard 
            label="Total" 
            value={stats.total} 
            icon={FileText}
            iconClass="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
            onClick={() => setSelectedStatus('all')} 
            active={selectedStatus === 'all'} 
          />
          <StatCard 
            label="Generated" 
            value={stats.generated} 
            icon={FileText}
            iconClass="bg-violet-100 dark:bg-violet-950/50 text-violet-600 dark:text-violet-400" 
            valueClass="text-violet-700 dark:text-violet-400"
            onClick={() => setSelectedStatus('generated')} 
            active={selectedStatus === 'generated'} 
          />
          <StatCard 
            label="Pending" 
            value={stats.pending} 
            icon={Clock}
            iconClass="bg-amber-100 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400" 
            valueClass="text-amber-700 dark:text-amber-400"
            onClick={() => setSelectedStatus('pending')} 
            active={selectedStatus === 'pending'} 
          />
          <StatCard 
            label="Approved" 
            value={stats.approved} 
            icon={CheckCircle}
            iconClass="bg-blue-100 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400" 
            valueClass="text-blue-700 dark:text-blue-400"
            onClick={() => setSelectedStatus('approved')} 
            active={selectedStatus === 'approved'} 
          />
          <StatCard 
            label="Published" 
            value={stats.published} 
            icon={CheckCircle2}
            iconClass="bg-emerald-100 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400" 
            valueClass="text-emerald-700 dark:text-emerald-400"
            onClick={() => setSelectedStatus('published')} 
            active={selectedStatus === 'published'} 
          />
          <StatCard 
            label="Rejected" 
            value={stats.rejected} 
            icon={XCircle}
            iconClass="bg-rose-100 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400" 
            valueClass="text-rose-700 dark:text-rose-400"
            onClick={() => setSelectedStatus('rejected')} 
            active={selectedStatus === 'rejected'} 
          />
        </div>

        {/* Filter Controls */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs p-3 sm:p-4">
          <div className="flex flex-wrap gap-2.5 items-center">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-500 dark:text-slate-400 mr-1 uppercase tracking-wider">
              <Filter className="h-3.5 w-3.5" /> Filters:
            </div>
            
            <Select value={selectedTerm} onValueChange={setSelectedTerm}>
              <SelectTrigger className="h-8 text-xs border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 w-[140px]">
                <SelectValue placeholder="Term" />
              </SelectTrigger>
              <SelectContent className="bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700">
                {TERMS.map(t => (
                  <SelectItem key={t} value={t} className="text-xs">
                    {t} {getTermValue(t) === currentTerm && "• Current"}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={selectedYear} onValueChange={setSelectedYear}>
              <SelectTrigger className="h-8 text-xs border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 w-[120px]">
                <SelectValue placeholder="Session" />
              </SelectTrigger>
              <SelectContent className="bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700">
                {ACADEMIC_YEARS.map(y => (
                  <SelectItem key={y} value={y} className="text-xs">
                    {y} {y === currentSession && "• Current"}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={selectedClass} onValueChange={setSelectedClass}>
              <SelectTrigger className="h-8 text-xs border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 w-[115px]">
                <SelectValue placeholder="Class" />
              </SelectTrigger>
              <SelectContent className="bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700">
                {CLASSES.map(c => (
                  <SelectItem key={c} value={c} className="text-xs">
                    {c === 'all' ? 'All Classes' : c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={selectedStatus} onValueChange={setSelectedStatus}>
              <SelectTrigger className="h-8 text-xs border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 w-[125px]">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent className="bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700">
                {['all', 'generated', 'pending', 'approved', 'published', 'rejected'].map(s => (
                  <SelectItem key={s} value={s} className="text-xs capitalize">
                    {s === 'all' ? 'All Status' : s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
              <Input 
                placeholder="Search by student name or VIN…" 
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="pl-8 h-8 text-xs border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white" 
              />
            </div>
          </div>
        </div>

        {/* Data Table */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs overflow-hidden">
          <div className="px-4 sm:px-5 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="h-8 w-8 rounded-lg bg-blue-50 dark:bg-blue-950/60 flex items-center justify-center">
                <Users className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  {selectedClass === 'all' ? 'All Classes' : selectedClass} Records
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {reportCards.length} report card{reportCards.length !== 1 ? 's' : ''} found
                </p>
              </div>
            </div>
            {stats.total > 0 && (
              <div className="hidden sm:flex items-center gap-2">
                <div className="h-1.5 w-24 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all"
                    style={{ width: `${Math.round((stats.published / stats.total) * 100)}%` }}
                  />
                </div>
                <span className="text-xs text-slate-500 dark:text-slate-400 font-bold font-mono">
                  {Math.round((stats.published / stats.total) * 100)}% published
                </span>
              </div>
            )}
          </div>

          {reportCards.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-14 px-4 text-center">
              <div className="w-12 h-12 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center mb-3">
                <FileCheck className="h-6 w-6 text-slate-400 dark:text-slate-500" />
              </div>
              <p className="text-sm font-bold text-slate-700 dark:text-slate-300">No report cards match your filters</p>
              <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">Try resetting the search query or class selector</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-50/75 dark:bg-slate-800/40 hover:bg-slate-50/75 dark:hover:bg-slate-800/40 border-slate-200 dark:border-slate-800">
                    <TableHead className="text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider pl-4 sm:pl-5">Student</TableHead>
                    <TableHead className="text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider hidden sm:table-cell">VIN</TableHead>
                    <TableHead className="text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider">Class</TableHead>
                    <TableHead className="text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider text-center">Average</TableHead>
                    <TableHead className="text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider text-center hidden sm:table-cell">Grade</TableHead>
                    <TableHead className="text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider">Status</TableHead>
                    <TableHead className="text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider text-center hidden md:table-cell">Portal Access</TableHead>
                    <TableHead className="text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider hidden lg:table-cell">Teacher</TableHead>
                    <TableHead className="text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider text-right pr-4 sm:pr-5">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {reportCards.map(card => {
                    const grade = getOverallGrade(card.average_score)
                    const visible = isPublishedToStudent(card.status)
                    const formattedAverage = formatScore(card.average_score)
                    return (
                      <TableRow key={card.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50 border-b border-slate-100 dark:border-slate-800 last:border-0">
                        <TableCell className="pl-4 sm:pl-5 py-3">
                          <div className="flex items-center gap-2.5">
                            <div className="h-8 w-8 rounded-full bg-blue-100 dark:bg-blue-950/70 flex items-center justify-center shrink-0 text-blue-700 dark:text-blue-300 font-bold text-xs">
                              {getDisplayName(card).charAt(0).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 truncate">{getDisplayName(card)}</p>
                              {card.student_admission_number && (
                                <p className="text-[10px] text-slate-500 dark:text-slate-400 font-mono truncate">Adm: {card.student_admission_number}</p>
                              )}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="font-mono text-xs text-slate-600 dark:text-slate-400 hidden sm:table-cell">{card.student_vin}</TableCell>
                        <TableCell>
                          <span className="text-xs font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                            {card.class}
                          </span>
                        </TableCell>
                        <TableCell className="text-center font-mono">
                          <span className={cn('text-xs sm:text-sm font-black', card.average_score >= 50 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400')}>
                            {formattedAverage}%
                          </span>
                        </TableCell>
                        <TableCell className="text-center hidden sm:table-cell">
                          <span className={cn('inline-flex items-center justify-center w-7 h-7 rounded text-xs font-bold border', getOverallGradeColor(grade))}>
                            {grade}
                          </span>
                        </TableCell>
                        <TableCell><StatusPill status={card.status} /></TableCell>
                        <TableCell className="text-center hidden md:table-cell">
                          {visible ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                              <Eye className="h-3.5 w-3.5" /> Visible
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400 dark:text-slate-500">
                              <EyeOff className="h-3.5 w-3.5" /> Hidden
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="text-xs text-slate-600 dark:text-slate-400 hidden lg:table-cell font-medium">{card.class_teacher}</TableCell>
                        <TableCell className="text-right pr-4 sm:pr-5">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleViewCard(card)}
                              className="h-7 px-2.5 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold flex items-center gap-1 transition-colors"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              <span>Review</span>
                            </button>
                            {card.status === 'generated' && (
                              <button
                                type="button"
                                className="h-7 px-2.5 rounded bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold hidden sm:flex items-center gap-1 transition-colors"
                                onClick={async () => {
                                  await supabase.from('report_cards').update({
                                    status: 'approved',
                                    approved_by: profile?.id,
                                    approved_at: new Date().toISOString(),
                                  }).eq('id', card.id)
                                  toast.success('Approved!')
                                  loadReportCards()
                                }}
                                disabled={processingAction}
                              >
                                <CheckCircle className="h-3.5 w-3.5" />Approve
                              </button>
                            )}
                            {card.status === 'approved' && (
                              <button
                                type="button"
                                className="h-7 px-2.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold hidden sm:flex items-center gap-1 transition-colors"
                                onClick={async () => {
                                  await supabase.from('report_cards').update({
                                    status: 'published',
                                    published_by: profile?.id,
                                    published_at: new Date().toISOString(),
                                  }).eq('id', card.id)
                                  if (card.student_id) {
                                    await supabase.from('notifications').insert({
                                      user_id: card.student_id,
                                      title: '📄 Report Card Available',
                                      message: `Your ${getTermLabel(card.term)} report card for ${card.academic_year} has been published.`,
                                      type: 'report_card_published',
                                      link: '/student/report-card',
                                      metadata: { report_card_id: card.id },
                                    })
                                  }
                                  toast.success('Published!')
                                  loadReportCards()
                                }}
                                disabled={processingAction}
                              >
                                <Send className="h-3.5 w-3.5" />Publish
                              </button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          )}

          {reportCards.length > 0 && (
            <div className="px-4 sm:px-5 py-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/60 dark:bg-slate-800/30">
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                {stats.published} of {stats.total} report cards currently accessible to students
              </p>
              <div className="flex items-center gap-3">
                <div className="hidden sm:flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400 font-semibold">
                  <div className="w-2 h-2 rounded-full bg-emerald-500" />
                  <span>{stats.published} published</span>
                </div>
                <div className="hidden sm:flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400 font-semibold">
                  <div className="w-2 h-2 rounded-full bg-amber-400" />
                  <span>{stats.generated + stats.approved} pending release</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Certificate Review Dialog */}
        <Dialog open={showReviewDialog} onOpenChange={setShowReviewDialog}>
          <DialogContent className="w-[95vw] max-w-5xl max-h-[92vh] overflow-y-auto p-0 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800">
            {selectedCard && (
              <div className="p-4 sm:p-6 space-y-4">
                
                <DialogHeader className="space-y-1">
                  <DialogTitle className="flex items-center gap-2 text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                    <div className="h-8 w-8 rounded-lg bg-blue-100 dark:bg-blue-950/70 flex items-center justify-center shrink-0">
                      <User className="h-4 w-4 text-blue-700 dark:text-blue-400" />
                    </div>
                    <span className="truncate">{getDisplayName(selectedCard)} — {selectedCard.class}</span>
                  </DialogTitle>
                  <DialogDescription className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                    <span>{getTermLabel(selectedCard.term)} • {selectedCard.academic_year}</span>
                    <span className="text-slate-300 dark:text-slate-600">·</span>
                    <span className="font-mono">VIN: {selectedCard.student_vin}</span>
                    <span className="text-slate-300 dark:text-slate-600 hidden sm:inline">·</span>
                    <span className="hidden sm:inline">Teacher: {selectedCard.class_teacher}</span>
                  </DialogDescription>
                </DialogHeader>

                <div className="flex flex-wrap items-center justify-between gap-2.5 p-2.5 bg-slate-50 dark:bg-slate-800/60 rounded-lg border border-slate-200 dark:border-slate-700">
                  <div className="flex items-center gap-2 flex-wrap">
                    <StatusPill status={selectedCard.status} />
                    {isPublishedToStudent(selectedCard.status) ? (
                      <span className="text-xs text-emerald-700 dark:text-emerald-400 flex items-center gap-1 font-bold">
                        <Eye className="h-3.5 w-3.5" /> Visible to student
                      </span>
                    ) : (
                      <span className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1 font-medium">
                        <EyeOff className="h-3.5 w-3.5" /> Hidden from student
                      </span>
                    )}
                  </div>
                  <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={() => handleDownloadPDF()}
                    className="h-8 text-xs border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-800 font-semibold"
                  >
                    <Download className="h-3.5 w-3.5 mr-1.5" />Print / Download PDF
                  </Button>
                </div>

                {/* Document Canvas Container */}
                <div className="bg-slate-200/80 dark:bg-slate-950/80 p-3 sm:p-6 rounded-xl border border-slate-300 dark:border-slate-800 flex justify-center overflow-x-auto">
                  <div ref={reportRef} className="w-full max-w-4xl">
                    <ReportCardPreview
                      card={selectedCard}
                      schoolSettings={schoolSettings}
                      nextTermDate={nextTermDate}
                      teacherComment={teacherComment}
                      principalComment={principalComment}
                      editingTeacher={editingTeacher}
                      editingPrincipal={editingPrincipal}
                      processingAction={processingAction}
                      onEditTeacher={() => setEditingTeacher(true)}
                      onSaveTeacher={handleSaveTeacherComment}
                      onEditPrincipal={() => setEditingPrincipal(true)}
                      onSavePrincipal={handleSavePrincipalComment}
                      onTeacherChange={setTeacherComment}
                      onPrincipalChange={setPrincipalComment}
                    />
                  </div>
                </div>

                <DialogFooter className="flex flex-col sm:flex-row gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                  <div className="flex gap-2 flex-1">
                    {(selectedCard.status === 'generated' || selectedCard.status === 'pending') && (
                      <Button 
                        variant="outline"
                        className="border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-xs h-8 sm:h-9 bg-white dark:bg-slate-900 font-semibold"
                        onClick={() => { setShowReviewDialog(false); setShowRejectDialog(true) }}
                      >
                        <XCircle className="h-3.5 w-3.5 mr-1.5" />Reject
                      </Button>
                    )}
                    {selectedCard.status === 'published' && (
                      <Button 
                        variant="outline"
                        className="border-amber-200 dark:border-amber-900/60 text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/30 text-xs h-8 sm:h-9 bg-white dark:bg-slate-900 font-semibold"
                        onClick={() => setShowUnpublishDialog(true)} 
                        disabled={processingAction}
                      >
                        <EyeOff className="h-3.5 w-3.5 mr-1.5" />Unpublish
                      </Button>
                    )}
                  </div>
                  <div className="flex gap-2 justify-end flex-wrap">
                    <Button 
                      variant="outline" 
                      onClick={() => setShowReviewDialog(false)} 
                      className="text-xs h-8 sm:h-9 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 font-semibold"
                    >
                      Close
                    </Button>
                    {(selectedCard.status === 'generated' || selectedCard.status === 'pending') && (
                      <Button 
                        onClick={handleApproveCard} 
                        disabled={processingAction}
                        className="bg-violet-600 hover:bg-violet-700 text-white text-xs h-8 sm:h-9 shadow-sm font-semibold"
                      >
                        {processingAction ? <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> : <CheckCircle className="h-3.5 w-3.5 mr-1.5" />}
                        Approve
                      </Button>
                    )}
                    {selectedCard.status !== 'published' && selectedCard.status !== 'rejected' && (
                      <Button 
                        onClick={handlePublishCard} 
                        disabled={processingAction}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs h-8 sm:h-9 shadow-sm font-semibold"
                      >
                        {processingAction ? <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> : <Send className="h-3.5 w-3.5 mr-1.5" />}
                        Publish to Student
                      </Button>
                    )}
                  </div>
                </DialogFooter>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Reject Dialog */}
        <AlertDialog open={showRejectDialog} onOpenChange={setShowRejectDialog}>
          <AlertDialogContent className="max-w-md mx-3 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800">
            <AlertDialogHeader>
              <AlertDialogTitle className="flex items-center gap-2 text-rose-600 dark:text-rose-400">
                <div className="h-8 w-8 rounded-lg bg-rose-100 dark:bg-rose-950/50 flex items-center justify-center">
                  <XCircle className="h-4 w-4 text-rose-600 dark:text-rose-400" />
                </div>
                Return Report Card for Review?
              </AlertDialogTitle>
              <AlertDialogDescription className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                Please provide specific feedback for the class teacher regarding what requires revision.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <div className="py-2">
              <Label className="text-xs font-bold text-slate-700 dark:text-slate-300">Reason for revision *</Label>
              <Textarea 
                placeholder="e.g. Discrepancy in Mathematics assessment, remark needs updating…"
                value={rejectReason} 
                onChange={e => setRejectReason(e.target.value)}
                rows={3} 
                className="mt-2 text-xs sm:text-sm bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white" 
              />
            </div>
            <AlertDialogFooter>
              <AlertDialogCancel className="text-xs border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800">
                Cancel
              </AlertDialogCancel>
              <AlertDialogAction 
                onClick={handleRejectCard} 
                disabled={processingAction || !rejectReason.trim()}
                className="bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
              >
                {processingAction && <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />}
                Confirm Return
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Unpublish Dialog */}
        <AlertDialog open={showUnpublishDialog} onOpenChange={setShowUnpublishDialog}>
          <AlertDialogContent className="max-w-md mx-3 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800">
            <AlertDialogHeader>
              <AlertDialogTitle className="flex items-center gap-2 text-amber-600 dark:text-amber-400">
                <div className="h-8 w-8 rounded-lg bg-amber-100 dark:bg-amber-950/50 flex items-center justify-center">
                  <EyeOff className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                </div>
                Unpublish Report Card?
              </AlertDialogTitle>
              <AlertDialogDescription className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                This will immediately revoke student portal access for this report card. You will need to re-publish it after making changes.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel className="text-xs border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800">
                Cancel
              </AlertDialogCancel>
              <AlertDialogAction 
                onClick={handleUnpublishCard} 
                disabled={processingAction}
                className="bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold"
              >
                {processingAction && <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />}
                Confirm Unpublish
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

      </div>
    </div>
  )
}