/* eslint-disable react/no-unescaped-entities */
/* eslint-disable @typescript-eslint/no-explicit-any */
'use client'

import React, { useState, useEffect, useCallback, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { toast } from 'sonner'
import { useReactToPrint } from 'react-to-print'
import {
  Loader2, Printer, Download, ArrowLeft, Calendar, Award, TrendingUp, TrendingDown,
  School, User, Sparkles, LayoutDashboard, FileX, Lock, RefreshCw,
  ShieldCheck, Check, Mail, Phone,
} from 'lucide-react'
import { cn } from '@/lib/utils'

// ── Subject Name Mapping ──────────────────────────────────────────────────────
const SUBJECT_NAME_MAP: Record<string, string> = {
  'Physical Education': 'PHE',
  'P.H.E.': 'PHE',
  'P H E': 'PHE',
  'Physical and Health Education': 'PHE',
  'Security Edu': 'Security Education',
  'Computer Studies': 'Information Technology',
  'ICT': 'Information Technology',
  'Comp Sci': 'Information Technology',
  'Computer Science': 'Information Technology',
  'C.R.S.': 'CRS',
  'C.R.K': 'CRS',
  'CRK': 'CRS',
  'Christian Religious Studies': 'CRS',
  'Christian Religious Knowledge': 'CRS',
  'C.C.A.': 'CCA',
  'Cultural and Creative Arts': 'CCA',
  'Creative Arts': 'CCA',
  'Creative Art': 'CCA',
  'Art': 'CCA',
  'Agric Science': 'Agricultural Science',
  'Agric': 'Agricultural Science',
  'Agriculture': 'Agricultural Science',
  'Basic Sci': 'Basic Science',
  'Basic Tech': 'Basic Technology',
  'Tech': 'Basic Technology',
  'Bus Studies': 'Business Studies',
  'Bus Stud': 'Business Studies',
  'Business': 'Business Studies',
  'Civic Edu': 'Civic Education',
  'Civic': 'Civic Education',
  'Social Std': 'Social Studies',
  'Social': 'Social Studies',
  'Soc Stud': 'Social Studies',
  'Home Econ': 'Home Economics',
  'H. Econ': 'Home Economics',
  'Further Maths': 'Further Mathematics',
  'F. Maths': 'Further Mathematics',
  'Lit in English': 'Literature in English',
  'Lit': 'Literature in English',
  'Literature': 'Literature in English',
  'English': 'English Studies',
  'Eng': 'English Studies',
  'English Language': 'English Studies',
  'Math': 'Mathematics',
  'Maths': 'Mathematics',
  'Bio': 'Biology',
  'Chem': 'Chemistry',
  'Phy': 'Physics',
  'Govt': 'Government',
  'Acc': 'Financial Accounting',
  'Accounting': 'Financial Accounting',
  'Data Proc': 'Data Processing',
  'Data': 'Data Processing',
  'Yor': 'Yoruba',
  'Sec Ed': 'Security Education',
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

// ── Types ─────────────────────────────────────────────────────────────────────
interface SubjectScore {
  subject: string
  ca: number
  exam_obj: number
  exam_theory: number
  total: number
  grade: string
  remark: string
}

interface SchoolSettings {
  name: string
  address: string
  phone: string
  email: string
  logo_url?: string
  motto?: string
}

interface TermOption {
  value: string
  label: string
}

// ── Default School Fallback ──────────────────────────────────────────────────
const DEFAULT_SCHOOL: SchoolSettings = {
  name: 'VINCOLLINS COLLEGE',
  address: '7/9 Lawani Street, off Ishaga Rd, Surulere, Lagos',
  phone: '+234 912 1155 554',
  email: 'vincollinscollege@gmail.com',
  motto: 'Geared Towards Excellence',
}

export default function StudentReportCardPage() {
  const router = useRouter()
  const printRef = useRef<HTMLDivElement>(null)

  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [school, setSchool] = useState<SchoolSettings>(DEFAULT_SCHOOL)

  const [availableTerms, setAvailableTerms] = useState<TermOption[]>([])
  const [availableYears, setAvailableYears] = useState<string[]>([])
  const [selectedTerm, setSelectedTerm] = useState('')
  const [selectedYear, setSelectedYear] = useState('')

  const [nextTermDate, setNextTermDate] = useState('')
  const [student, setStudent] = useState<any>(null)
  const [reportCardClass, setReportCardClass] = useState('')
  const [reportCardAdmissionNo, setReportCardAdmissionNo] = useState('')
  const [subjects, setSubjects] = useState<SubjectScore[]>([])
  const [hasReport, setHasReport] = useState(false)
  const [reportNotPublished, setReportNotPublished] = useState(false)
  const [totalScore, setTotalScore] = useState(0)
  const [averageScore, setAverageScore] = useState(0)
  const [overallGrade, setOverallGrade] = useState('')
  const [teacherComment, setTeacherComment] = useState('')
  const [principalComment, setPrincipalComment] = useState('')
  const [classTeacher, setClassTeacher] = useState('')

  // Adaptive threshold: >=11 subjects uses ultra-compact layout; <=10 subjects uses dynamic stretching
  const subjectCount = subjects.length
  const isCompact = subjectCount >= 11

  // ── Print Handler (Strict Single-Page A4 + High-Fidelity Colors) ───────────
  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: `Report_${student?.display_name || student?.full_name || 'Student'}_${selectedTerm}_${selectedYear}`,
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

        /* ── Certificate Outer & Inner Borders ── */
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

        /* Dynamic Adaptive Fill for <= 10 subjects */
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

        /* ── Table Header Colors ── */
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

        /* ── Tinted Comment & Rating Card Backgrounds ── */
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

        /* ── Overall Grade Pill Colors ── */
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

        /* Neutralize any dark-mode text colors */
        .print-card-outer * {
          color-scheme: light !important;
        }
      }
    `,
  })

  // ── Grade Calculation & Colors ─────────────────────────────────────────────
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

  // ── Database Fetching ──────────────────────────────────────────────────────
  const loadTermsAndYears = useCallback(async () => {
    try {
      const { data: termsData, error: termsError } = await supabase
        .from('terms')
        .select('term_code, term_name, session_year')
        .order('session_year', { ascending: false })
        .order('term_code', { ascending: true })

      if (!termsError && termsData && termsData.length > 0) {
        const termMap = new Map<string, string>()
        termsData.forEach((t: any) => {
          if (!termMap.has(t.term_code)) {
            termMap.set(t.term_code, t.term_name)
          }
        })

        const terms: TermOption[] = Array.from(termMap.entries()).map(([value, label]) => ({
          value,
          label,
        }))
        setAvailableTerms(terms)

        const years = [...new Set(termsData.map((t: any) => t.session_year))].sort((a, b) => b.localeCompare(a))
        setAvailableYears(years)

        const { data: settings } = await supabase
          .from('school_settings')
          .select('current_term, current_session')
          .maybeSingle()

        const defaultTerm = settings?.current_term || (terms.length > 0 ? terms[0].value : '')
        const defaultYear = settings?.current_session || (years.length > 0 ? years[0] : '')

        setSelectedTerm(defaultTerm)
        setSelectedYear(defaultYear)
      }
    } catch (error) {
      console.error('Error loading terms:', error)
    }
  }, [])

  const loadSchoolSettings = async () => {
    const { data } = await supabase.from('school_settings').select('*').maybeSingle()
    if (data) {
      setSchool({
        name: data.school_name || DEFAULT_SCHOOL.name,
        address: data.school_address || DEFAULT_SCHOOL.address,
        phone: data.school_phone || DEFAULT_SCHOOL.phone,
        email: data.school_email || DEFAULT_SCHOOL.email,
        logo_url: data.logo_path || '',
        motto: data.school_motto || DEFAULT_SCHOOL.motto,
      })
    }
  }

  const loadNextTermDate = async () => {
    try {
      const { data } = await supabase
        .from('system_settings')
        .select('value')
        .eq('key', 'next_term_date')
        .maybeSingle()
      if (data?.value) setNextTermDate(data.value)
    } catch (e) {
      console.error(e)
    }
  }

  const loadScores = useCallback(async () => {
    setLoading(true)
    setHasReport(false)
    setReportNotPublished(false)
    setSubjects([])
    setTeacherComment('')
    setPrincipalComment('')
    setReportCardClass('')
    setReportCardAdmissionNo('')

    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { router.push('/portal'); return }

      const { data: sd } = await supabase.from('profiles').select('*').eq('id', user.id).single()
      if (!sd) throw new Error('Profile not found')
      setStudent(sd)

      const { data: td } = await supabase
        .from('profiles')
        .select('display_name, full_name')
        .eq('role', 'teacher')
        .limit(1)
      setClassTeacher(td?.[0]?.display_name || td?.[0]?.full_name || 'Class Teacher')

      const { data: reportCard } = await supabase
        .from('report_cards')
        .select('status, class, student_admission_number, subjects_data, teacher_comments, principal_comments, average_score, total_score')
        .eq('student_id', user.id)
        .eq('term', selectedTerm)
        .eq('academic_year', selectedYear)
        .maybeSingle()

      if (!reportCard) {
        setHasReport(false)
        setReportNotPublished(false)
        return
      }

      if (reportCard.class) setReportCardClass(reportCard.class)
      if (reportCard.student_admission_number) setReportCardAdmissionNo(reportCard.student_admission_number)

      if (reportCard.status !== 'published') {
        setHasReport(false)
        setReportNotPublished(true)
        return
      }

      const { data: scores } = await supabase
        .from('ca_scores')
        .select('*')
        .eq('student_id', user.id)
        .eq('term', selectedTerm)
        .eq('academic_year', selectedYear)
        .eq('status', 'approved')

      if (!scores || scores.length === 0) {
        setHasReport(false)
        return
      }

      let processed: SubjectScore[] = scores.map((s: any) => {
        const ca = (s.ca1_score || 0) + (s.ca2_score || 0)
        const exam = (s.exam_objective_score || 0) + (s.exam_theory_score || 0)
        const total = ca + exam
        const normalizedSubject = normalizeSubjectName(s.subject)
        const grade = getSubjectGrade(total)

        return {
          subject: normalizedSubject,
          ca,
          exam_obj: s.exam_objective_score || 0,
          exam_theory: s.exam_theory_score || 0,
          total,
          grade,
          remark: getSubjectGradeRemark(grade),
        }
      })

      const subjectMap = new Map<string, SubjectScore>()
      processed.forEach(s => {
        const existing = subjectMap.get(s.subject)
        if (!existing || s.total > existing.total) {
          subjectMap.set(s.subject, s)
        }
      })

      processed = Array.from(subjectMap.values()).sort((a, b) =>
        (SUBJECT_ORDER[a.subject] || 999) - (SUBJECT_ORDER[b.subject] || 999)
      )

      setSubjects(processed)
      setHasReport(true)

      const calculatedTotal = processed.reduce((sum, s) => sum + s.total, 0)
      const calculatedAvg = processed.length > 0 ? calculatedTotal / processed.length : 0

      setTotalScore(calculatedTotal)
      setAverageScore(calculatedAvg)
      setOverallGrade(getOverallGrade(calculatedAvg))

      if (reportCard.teacher_comments || reportCard.principal_comments) {
        setTeacherComment(reportCard.teacher_comments || 'No comment recorded.')
        setPrincipalComment(reportCard.principal_comments || 'No comment recorded.')
      } else {
        const { data: saved } = await supabase
          .from('report_comments')
          .select('teacher_comment, principal_comment')
          .eq('student_id', user.id)
          .eq('term', selectedTerm)
          .eq('academic_year', selectedYear)
          .maybeSingle()
        if (saved) {
          setTeacherComment(saved.teacher_comment || 'No comment recorded.')
          setPrincipalComment(saved.principal_comment || 'No comment recorded.')
        }
      }
    } catch (e) {
      console.error(e)
      toast.error('Failed to load report card')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [selectedTerm, selectedYear, router])

  useEffect(() => {
    const loadInitialData = async () => {
      await Promise.all([
        loadSchoolSettings(),
        loadNextTermDate(),
        loadTermsAndYears(),
      ])
    }
    loadInitialData()
  }, [loadTermsAndYears])

  useEffect(() => {
    if (selectedTerm && selectedYear) {
      loadScores()
    }
  }, [selectedTerm, selectedYear, loadScores])

  const handleRefresh = async () => {
    setRefreshing(true)
    await loadScores()
  }

  if (loading && !refreshing) {
    return (
      <div className="flex items-center justify-center min-h-[60vh] p-4 bg-slate-50 dark:bg-slate-950">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-blue-600 dark:text-blue-400" />
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Loading student report card…</p>
        </div>
      </div>
    )
  }

  if (!student) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 min-h-[60vh] p-4 bg-slate-50 dark:bg-slate-950">
        <p className="text-rose-600 dark:text-rose-400 font-medium text-sm text-center">Student profile not found.</p>
        <Button onClick={() => router.back()} size="sm" variant="outline">Go Back</Button>
      </div>
    )
  }

  const fullName = student.display_name || student.full_name || 'Student'
  const displayClass = reportCardClass || student.class || '—'
  const displayAdmissionNo = reportCardAdmissionNo || student.admission_number || student.vin_id || '—'
  const fmtNextTerm = nextTermDate
    ? new Date(nextTermDate).toLocaleDateString('en-NG', { day: 'numeric', month: 'long', year: 'numeric' })
    : 'To be announced'

  const bestSubject = subjects.length > 0 ? subjects.reduce((a, b) => (a.total > b.total ? a : b)) : null
  const worstSubject = subjects.length > 0 ? subjects.reduce((a, b) => (a.total < b.total ? a : b)) : null
  const showImprove = worstSubject && worstSubject.total < 50
  const fmtAvg = averageScore.toFixed(2)
  const termLabel = availableTerms.find(t => t.value === selectedTerm)?.label || selectedTerm

  return (
    <div className="w-full max-w-5xl mx-auto px-1.5 sm:px-4 md:px-6 py-2.5 sm:py-5 pb-32 sm:pb-12 space-y-3.5 print:p-0 print:max-w-none print:space-y-0 bg-slate-50 dark:bg-slate-950 min-h-screen transition-colors duration-300 overflow-x-hidden min-w-0">

      {/* ══ TOP CONTROLS BAR ═════════════════════════════════════════════════ */}
      <div className="no-print bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm p-3 sm:p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h1 className="text-base sm:text-xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5 truncate">
              <span>📄</span>
              <span>My Report Card</span>
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
              Official Verified Record &bull; {isCompact ? `Junior Secondary (${subjectCount} Subjects)` : `Senior Secondary (${subjectCount} Subjects)`}
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <Button
              variant="outline"
              size="sm"
              onClick={() => router.push('/student/dashboard')}
              className="h-8 text-xs px-2.5 sm:px-3 gap-1 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold"
            >
              <LayoutDashboard className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">Dashboard</span>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => router.back()}
              className="h-8 text-xs px-2.5 sm:px-3 gap-1 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold"
            >
              <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">Back</span>
            </Button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2.5 pt-2.5 border-t border-slate-100 dark:border-slate-800">
          <div className="grid grid-cols-2 sm:flex sm:items-end gap-2.5">
            <div className="space-y-1 min-w-[120px] max-w-full sm:max-w-[160px]">
              <label className="text-[10px] sm:text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">Term</label>
              <Select value={selectedTerm} onValueChange={setSelectedTerm}>
                <SelectTrigger className="h-8 text-xs w-full bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200">
                  <SelectValue placeholder="Select term" />
                </SelectTrigger>
                <SelectContent className="bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800">
                  {availableTerms.map(t => (
                    <SelectItem key={t.value} value={t.value} className="text-xs text-slate-800 dark:text-slate-200">
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1 min-w-[110px] max-w-full sm:max-w-[140px]">
              <label className="text-[10px] sm:text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">Session</label>
              <Select value={selectedYear} onValueChange={setSelectedYear}>
                <SelectTrigger className="h-8 text-xs w-full bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200">
                  <SelectValue placeholder="Select session" />
                </SelectTrigger>
                <SelectContent className="bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800">
                  {availableYears.map(y => (
                    <SelectItem key={y} value={y} className="text-xs text-slate-800 dark:text-slate-200">
                      {y}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={handleRefresh}
              disabled={refreshing}
              className="h-8 text-xs px-2.5 gap-1 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 col-span-2 sm:col-span-1 font-semibold"
            >
              <RefreshCw className={cn("h-3.5 w-3.5 shrink-0", refreshing && "animate-spin")} />
              <span>Refresh</span>
            </Button>
          </div>

          {hasReport && (
            <div className="flex items-center gap-2 pt-1 sm:pt-0">
              <Button
                onClick={handlePrint}
                className="flex-1 sm:flex-initial h-8 bg-blue-600 hover:bg-blue-700 text-white text-xs px-3 sm:px-4 gap-1.5 shadow-sm font-semibold"
              >
                <Printer className="h-3.5 w-3.5 shrink-0" />
                <span>Print Single-Page A4</span>
              </Button>
              <Button
                variant="outline"
                onClick={handlePrint}
                className="flex-1 sm:flex-initial h-8 text-xs px-3 gap-1.5 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold"
              >
                <Download className="h-3.5 w-3.5 shrink-0" />
                <span>Download PDF</span>
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* ══ EMPTY / UNPUBLISHED STATES ════════════════════════════════════════ */}
      {!hasReport && reportNotPublished && (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-amber-200 dark:border-amber-900/50 shadow-sm py-12 px-4 text-center">
          <div className="w-16 h-16 rounded-full bg-amber-50 dark:bg-amber-950/40 flex items-center justify-center mx-auto mb-4 border border-amber-200 dark:border-amber-800">
            <Lock className="h-8 w-8 text-amber-600 dark:text-amber-400" />
          </div>
          <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 mb-2">
            Report Card Not Yet Released
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 max-w-sm mx-auto leading-relaxed">
            Your report card for <span className="font-semibold text-slate-900 dark:text-slate-200">{termLabel}</span>,{' '}
            <span className="font-semibold text-blue-600 dark:text-blue-400">{selectedYear}</span> is currently being finalized and will be published shortly.
          </p>
        </div>
      )}

      {!hasReport && !reportNotPublished && (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm py-12 px-4 text-center">
          <div className="w-16 h-16 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center mx-auto mb-4 border border-slate-200 dark:border-slate-700">
            <FileX className="h-8 w-8 text-slate-400 dark:text-slate-500" />
          </div>
          <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 mb-2">
            No Report Card Available
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 max-w-sm mx-auto leading-relaxed">
            No approved report card was found for <span className="font-semibold text-slate-900 dark:text-slate-200">{fullName}</span> for{' '}
            <span className="font-semibold text-blue-600 dark:text-blue-400">{termLabel} {selectedYear}</span>.
          </p>
        </div>
      )}

      {/* ══ REPORT CARD CERTIFICATE DOCUMENT ══════════════════════════════════ */}
      {hasReport && (
        <div
          ref={printRef}
          className={cn(
            "print-card-outer bg-[#fdfbf7] dark:bg-slate-900 border-[3.5px] border-[#0f2444] dark:border-blue-950 p-2 sm:p-3 rounded-md shadow-md text-slate-900 dark:text-slate-100 select-text print:p-1.5 print:border-[2.5px] print:shadow-none print:m-0 print:mx-auto",
            !isCompact && "adaptive-fill"
          )}
        >
          {/* Inner Certificate Border Container */}
          <div className={cn(
            "print-card-inner border-[1.5px] border-[#b45309] bg-white dark:bg-slate-900 relative",
            isCompact ? "p-2 sm:p-3.5 print:p-3" : "p-3 sm:p-5 print:p-4"
          )}>

            {/* Certificate Gold Corner Accents */}
            <div className="absolute top-1 left-1 w-3.5 h-3.5 border-t-2 border-l-2 border-[#b45309] pointer-events-none" />
            <div className="absolute top-1 right-1 w-3.5 h-3.5 border-t-2 border-r-2 border-[#b45309] pointer-events-none" />
            <div className="absolute bottom-1 left-1 w-3.5 h-3.5 border-b-2 border-l-2 border-[#b45309] pointer-events-none" />
            <div className="absolute bottom-1 right-1 w-3.5 h-3.5 border-b-2 border-r-2 border-[#b45309] pointer-events-none" />

            {/* Header Section */}
            <div className={cn(
              "border-b-2 border-[#0f2444]",
              isCompact ? "pb-1.5 mb-1.5 sm:pb-2 sm:mb-2 print:pb-1.5 print:mb-1.5" : "pb-2.5 mb-2.5 sm:pb-3 sm:mb-3 print:pb-2 print:mb-2"
            )}>
              <div className="flex flex-row items-center justify-between gap-2.5 sm:gap-4 print:gap-3">
                
                {/* School Logo */}
                <div className="w-16 h-16 sm:w-20 sm:h-20 print:w-16 print:h-16 shrink-0 flex items-center justify-center border-2 border-[#0f2444] rounded bg-blue-50/70 p-1">
                  {school.logo_url ? (
                    <img src={school.logo_url} alt="School Logo" className="w-full h-full object-contain" />
                  ) : (
                    <School className="h-8 w-8 sm:h-10 sm:w-10 print:h-8 print:w-8 text-[#0f2444]" />
                  )}
                </div>

                {/* School Info */}
                <div className="flex-1 text-center min-w-0 px-1">
                  <h1 className="text-base sm:text-xl print:text-lg font-extrabold uppercase text-[#0f2444] dark:text-blue-300 tracking-wide leading-tight break-words">
                    {school.name}
                  </h1>
                  <p className="text-[10px] sm:text-xs print:text-[10px] text-slate-700 dark:text-slate-300 mt-0.5 leading-snug break-words font-medium">
                    {school.address}
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 mt-0.5 text-[9px] sm:text-[11px] print:text-[9.5px] text-slate-600 dark:text-slate-400 font-medium">
                    <span className="flex items-center gap-1">
                      <Mail className="h-3 w-3 print:h-2.5 print:w-2.5 shrink-0 text-slate-500" />
                      <span className="break-all">{school.email}</span>
                    </span>
                    <span className="text-slate-400 hidden sm:inline">•</span>
                    <span className="flex items-center gap-1">
                      <Phone className="h-3 w-3 print:h-2.5 print:w-2.5 shrink-0 text-slate-500" />
                      {school.phone}
                    </span>
                  </div>
                  <p className="text-[10px] sm:text-xs print:text-[9.5px] italic text-[#b45309] dark:text-amber-400 mt-0.5 font-bold">
                    &ldquo;{school.motto || 'Geared Towards Excellence'}&rdquo;
                  </p>

                  <div className="mt-1 pt-1 sm:mt-1.5 sm:pt-1.5 print:mt-1.5 print:pt-1 border-t border-blue-200 dark:border-blue-900/60">
                    <h2 className="font-extrabold text-xs sm:text-base print:text-sm text-[#0f2444] dark:text-blue-300 leading-tight tracking-wide uppercase">
                      Academic Performance Report
                    </h2>
                    <p className="text-[10px] sm:text-xs print:text-[9.5px] font-bold text-slate-700 dark:text-slate-300 mt-0.5">
                      Academic Session: {selectedYear} • {termLabel}
                    </p>
                  </div>
                </div>

                {/* Student Passport Photo with Circular Ink Watermark */}
                <div className="w-16 h-20 sm:w-20 sm:h-24 print:w-16 print:h-20 border-2 border-[#0f2444] rounded overflow-hidden shrink-0 bg-slate-50 relative shadow-sm flex items-center justify-center">
                  {student.photo_url ? (
                    <img src={student.photo_url} alt="Student passport" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center text-slate-400">
                      <User className="h-8 w-8 sm:h-10 sm:w-10 print:h-8 print:w-8" />
                      <span className="text-[6.5px] sm:text-[7.5px] uppercase tracking-wider font-bold mt-0.5">Photo</span>
                    </div>
                  )}

                  {/* Watermark Verified Seal over Passport Corner */}
                  <div className="absolute -bottom-1.5 -right-1.5 w-7 h-7 sm:w-9 sm:h-9 print:w-7 print:h-7 rounded-full border border-blue-900/80 dark:border-blue-400/90 flex flex-col items-center justify-center bg-blue-900/20 backdrop-blur-[0.5px] pointer-events-none rotate-[-22deg] select-none shadow-xs">
                    <div className="w-[88%] h-[88%] rounded-full border border-dashed border-blue-900/90 dark:border-blue-300/90 flex flex-col items-center justify-center p-0.5">
                      <span className="text-[3px] sm:text-[4px] print:text-[3px] font-black tracking-tight text-blue-950 dark:text-blue-100 uppercase leading-none">VERIFIED</span>
                      <ShieldCheck className="h-1.5 w-1.5 sm:h-2 sm:w-2 print:h-1.5 print:w-1.5 text-blue-900 dark:text-blue-200 mt-0.2" />
                    </div>
                  </div>
                </div>

              </div>
            </div>

            {/* Student Meta Details with Dotted Underlines */}
            <div className={cn(
              "grid grid-cols-1 sm:grid-cols-2 gap-x-6 text-[11px] sm:text-xs border-b border-slate-200 dark:border-slate-800 print:grid-cols-2 print:text-[10.5px]",
              isCompact ? "gap-y-1 mb-1.5 pb-1.5 print:mb-1.5 print:pb-1.5 print:gap-y-1" : "gap-y-1.5 sm:gap-y-2 mb-3 pb-2.5 print:mb-2.5 print:pb-2 print:gap-y-1.5"
            )}>
              <div className="flex items-baseline gap-1.5">
                <span className="font-bold text-slate-800 dark:text-slate-200 shrink-0">Student Name:</span>
                <span className="flex-1 font-semibold text-slate-900 dark:text-white border-b border-dotted border-slate-400 pb-0.5 truncate uppercase">
                  {fullName}
                </span>
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="font-bold text-slate-800 dark:text-slate-200 shrink-0">Admission No:</span>
                <span className="flex-1 font-semibold font-mono text-slate-900 dark:text-white border-b border-dotted border-slate-400 pb-0.5 truncate">
                  {displayAdmissionNo}
                </span>
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="font-bold text-slate-800 dark:text-slate-200 shrink-0">Class:</span>
                <span className="flex-1 font-semibold text-slate-900 dark:text-white border-b border-dotted border-slate-400 pb-0.5">
                  {displayClass}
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

            {/* Middle Section: Scores & Domains (Adaptive Zero-Void Layout) */}
            <div className={cn(
              "flex flex-col md:grid md:grid-cols-[2.2fr_1.1fr] print:grid print:grid-cols-[2.2fr_1.1fr]",
              isCompact ? "gap-2 mb-1.5 print:gap-2 print:mb-1.5" : "gap-3 sm:gap-3.5 mb-3 print:gap-3 print:mb-2.5 items-stretch"
            )}>
              
              {/* Left Column: Scores Table */}
              <div className={cn("min-w-0", !isCompact && "flex flex-col h-full justify-between")}>
                <div className={cn("border border-blue-900 rounded-sm overflow-hidden shadow-xs", !isCompact && "flex flex-col flex-1 h-full")}>
                  <div className={cn("overflow-x-auto", !isCompact && "flex flex-col flex-1 h-full")}>
                    <table
                      className={cn("w-full border-collapse text-[10px] sm:text-xs table-fixed min-w-[380px] print:min-w-0 print:text-[9.5px]", !isCompact && "flex-1 h-full")}
                      style={!isCompact ? { height: '100%' } : undefined}
                    >
                      <thead className="bg-[#1e40af] print-header-blue text-white font-bold tracking-wide">
                        <tr>
                          <th className={cn("border border-blue-700 px-2 text-left w-[32%]", isCompact ? "py-1 print:py-1" : "py-1.5 print:py-1.5")}>Subject</th>
                          <th className={cn("border border-blue-700 px-1 text-center w-[11%]", isCompact ? "py-1 print:py-1" : "py-1.5 print:py-1.5")}>CA (40)</th>
                          <th className={cn("border border-blue-700 px-1 text-center w-[11%]", isCompact ? "py-1 print:py-1" : "py-1.5 print:py-1.5")}>Exam (60)</th>
                          <th className={cn("border border-blue-700 px-1 text-center w-[13%]", isCompact ? "py-1 print:py-1" : "py-1.5 print:py-1.5")}>Total (100)</th>
                          <th className={cn("border border-blue-700 px-1 text-center w-[11%]", isCompact ? "py-1 print:py-1" : "py-1.5 print:py-1.5")}>Grade</th>
                          <th className={cn("border border-blue-700 px-2 text-left w-[22%]", isCompact ? "py-1 print:py-1" : "py-1.5 print:py-1.5")}>Remark</th>
                        </tr>
                      </thead>
                      <tbody
                        className={cn("divide-y divide-slate-200 dark:divide-slate-800", !isCompact && "h-full")}
                        style={!isCompact ? { height: '100%' } : undefined}
                      >
                        {subjects.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="text-center py-6 text-slate-500 font-medium">No recorded subject scores found.</td>
                          </tr>
                        ) : (
                          subjects.map((s, idx) => (
                            <tr
                              key={`${s.subject}-${idx}`}
                              className={cn(
                                idx % 2 === 0 ? 'bg-white dark:bg-slate-900' : 'bg-slate-50/90 dark:bg-slate-800/50',
                                !isCompact && "h-[1px]"
                              )}
                            >
                              <td className={cn(
                                "border border-slate-300 dark:border-slate-700 px-2 font-medium text-slate-800 dark:text-slate-200 break-words",
                                isCompact ? "py-1 print:py-[2.5px]" : "py-2 sm:py-2.5 print:py-2 align-middle"
                              )}>
                                {s.subject}
                              </td>
                              <td className={cn(
                                "border border-slate-300 dark:border-slate-700 text-center font-mono text-slate-700 dark:text-slate-300",
                                isCompact ? "py-1 print:py-[2.5px]" : "py-2 sm:py-2.5 print:py-2 align-middle"
                              )}>
                                {s.ca ?? 0}
                              </td>
                              <td className={cn(
                                "border border-slate-300 dark:border-slate-700 text-center font-mono text-slate-700 dark:text-slate-300",
                                isCompact ? "py-1 print:py-[2.5px]" : "py-2 sm:py-2.5 print:py-2 align-middle"
                              )}>
                                {s.exam_obj + s.exam_theory}
                              </td>
                              <td className={cn(
                                "border border-slate-300 dark:border-slate-700 text-center font-bold font-mono text-slate-900 dark:text-white",
                                isCompact ? "py-1 print:py-[2.5px]" : "py-2 sm:py-2.5 print:py-2 align-middle"
                              )}>
                                {s.total ?? 0}
                              </td>
                              <td className={cn(
                                "border border-slate-300 dark:border-slate-700 text-center",
                                isCompact ? "py-1 print:py-[2.5px]" : "py-2 sm:py-2.5 print:py-2 align-middle"
                              )}>
                                <span className={getSubjectGradeStyle(s.grade)}>{s.grade}</span>
                              </td>
                              <td className={cn(
                                "border border-slate-300 dark:border-slate-700 px-2 text-[9px] sm:text-[10px] print:text-[8.5px] text-slate-700 dark:text-slate-300 break-words font-medium",
                                isCompact ? "py-1 print:py-[2.5px]" : "py-2 sm:py-2.5 print:py-2 align-middle"
                              )}>
                                {s.remark}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                      <tfoot className="bg-blue-50/80 print-bg-blue-light dark:bg-slate-800 font-bold border-t-2 border-blue-900 text-slate-900 dark:text-white">
                        <tr>
                          <td colSpan={3} className={cn("border border-slate-300 dark:border-slate-700 px-2 text-right text-[10px] sm:text-xs print:text-[9px] uppercase tracking-wider text-slate-700 dark:text-slate-300", isCompact ? "py-1 print:py-1" : "py-1.5 sm:py-2 print:py-1.5")}>
                            Total / Average:
                          </td>
                          <td className={cn("border border-slate-300 dark:border-slate-700 text-center font-mono text-slate-950 dark:text-white font-extrabold", isCompact ? "py-1 print:py-1" : "py-1.5 sm:py-2 print:py-1.5")}>{totalScore}</td>
                          <td className={cn("border border-slate-300 dark:border-slate-700 text-center", isCompact ? "py-1 print:py-1" : "py-1.5 sm:py-2 print:py-1.5")}>
                            <span className={cn('px-2 py-0.5 rounded text-[10px] print:text-[8.5px] font-bold border', getOverallGradeColor(overallGrade))}>
                              {overallGrade}
                            </span>
                          </td>
                          <td className={cn("border border-slate-300 dark:border-slate-700 text-center font-mono text-slate-950 dark:text-white font-extrabold", isCompact ? "py-1 print:py-1" : "py-1.5 sm:py-2 print:py-1.5")}>{fmtAvg}%</td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>
              </div>

              {/* Right Column: Summaries & Domains */}
              <div className={cn("space-y-2 print:space-y-2", !isCompact && "flex flex-col justify-between h-full space-y-2.5 sm:space-y-3.5")}>
                
                {/* Performance Summary Card */}
                <div className="border border-blue-900 rounded-sm overflow-hidden bg-white dark:bg-slate-900 shadow-xs">
                  <div className="bg-[#1e40af] print-header-blue text-white text-[10px] sm:text-xs print:text-[10px] font-bold px-2.5 py-1 uppercase tracking-wider">
                    Performance Summary
                  </div>
                  <div className="p-2 sm:p-2.5 print:p-2 text-[11px] sm:text-xs print:text-[10px] space-y-1.5 print:space-y-1 text-slate-800 dark:text-slate-200">
                    <div className="flex justify-between items-center py-0.5">
                      <span className="font-medium text-slate-600 dark:text-slate-400">Total Score:</span>
                      <span className="font-mono font-bold text-slate-950 dark:text-white">{totalScore}</span>
                    </div>
                    <div className="flex justify-between items-center py-0.5 border-t border-slate-100 dark:border-slate-800">
                      <span className="font-medium text-slate-600 dark:text-slate-400">Average:</span>
                      <span className="font-mono font-extrabold text-slate-950 dark:text-white">{fmtAvg}%</span>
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
                          {bestSubject.subject} ({bestSubject.total})
                        </span>
                      </div>
                    )}
                    {showImprove && worstSubject && (
                      <div className="flex justify-between items-start text-rose-700 dark:text-rose-400 pt-1 border-t border-slate-100 dark:border-slate-800">
                        <span className="flex items-center gap-1 font-semibold text-[10px] print:text-[9px]"><TrendingDown className="h-3 w-3 shrink-0" /> Needs Focus:</span>
                        <span className="font-bold text-right text-[10px] print:text-[9px] break-words ml-2 font-mono">
                          {worstSubject.subject} ({worstSubject.total})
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
                              <td className={cn("px-1.5 font-medium text-slate-700 dark:text-slate-300", isCompact ? "py-0.5 print:py-[2px]" : "py-1 sm:py-1.5 print:py-1")}>{item.name}</td>
                              <td className={cn("text-center w-6 font-bold text-blue-800 dark:text-blue-400 font-mono", isCompact ? "py-0.5 print:py-[2px]" : "py-1 sm:py-1.5 print:py-1")}>{item.rating}</td>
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
                              <td className={cn("px-1.5 font-medium text-slate-700 dark:text-slate-300", isCompact ? "py-0.5 print:py-[2px]" : "py-1 sm:py-1.5 print:py-1")}>{item.name}</td>
                              <td className={cn("text-center w-6 font-bold text-emerald-800 dark:text-emerald-400 font-mono", isCompact ? "py-0.5 print:py-[2px]" : "py-1 sm:py-1.5 print:py-1")}>{item.rating}</td>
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

            {/* Bottom Section: Side-by-Side Endorsement Remarks */}
            <div className={cn(
              "grid grid-cols-1 md:grid-cols-2 print:grid-cols-2",
              isCompact ? "gap-2 mb-1.5 print:gap-2 print:mb-1.5" : "gap-2.5 sm:gap-3 mb-2.5 print:gap-2.5 print:mb-2"
            )}>
              
              {/* Class Teacher Remark */}
              <div className="border border-purple-300 dark:border-purple-900 rounded-sm overflow-hidden bg-white dark:bg-slate-900 flex flex-col justify-between">
                <div>
                  <div className="bg-[#7e22ce] print-header-purple text-white px-2.5 py-0.5 sm:py-1 print:py-1 text-[10px] sm:text-xs print:text-[10px] font-bold flex items-center justify-between gap-1">
                    <span className="flex items-center gap-1.5">
                      <Sparkles className="h-3.5 w-3.5 shrink-0" />
                      CLASS TEACHER&apos;S REMARK
                    </span>
                  </div>
                  <div className={cn(
                    "p-2 sm:p-2.5 print:p-2 text-[10px] sm:text-xs print:text-[10px] italic leading-relaxed bg-purple-50/40 print-bg-purple-light dark:bg-purple-950/20 text-slate-800 dark:text-slate-200 break-words font-medium",
                    isCompact ? "min-h-[44px] print:min-h-[38px]" : "min-h-[64px] print:min-h-[54px]"
                  )}>
                    {teacherComment || 'Satisfactory academic performance this term. Keep maintaining focus and excellence.'}
                  </div>
                </div>
                <div className="bg-slate-50 print-bg-slate-light dark:bg-slate-800/80 border-t border-purple-100 dark:border-purple-900/40 px-2.5 py-1 sm:py-1.5 print:py-1 text-[9px] sm:text-[10px] print:text-[9px] text-slate-600 dark:text-slate-400 font-medium flex items-center justify-between">
                  <span>Signed: <strong className="text-slate-800 dark:text-slate-200">{classTeacher}</strong></span>
                  <span className="inline-flex items-center gap-0.5 text-emerald-700 dark:text-emerald-400 font-semibold text-[8.5px]">
                    <Check className="h-2.5 w-2.5" /> Endorsed
                  </span>
                </div>
              </div>

              {/* Principal's Remark with Concentric Official Stamped Seal */}
              <div className="border border-blue-300 dark:border-blue-900 rounded-sm overflow-hidden bg-white dark:bg-slate-900 flex flex-col justify-between relative">
                <div>
                  <div className="bg-[#1e40af] print-header-blue text-white px-2.5 py-0.5 sm:py-1 print:py-1 text-[10px] sm:text-xs print:text-[10px] font-bold flex items-center justify-between gap-1">
                    <span className="flex items-center gap-1.5">
                      <Award className="h-3.5 w-3.5 shrink-0" />
                      PRINCIPAL&apos;S REMARK & ENDORSEMENT
                    </span>
                  </div>
                  <div className={cn(
                    "p-2 sm:p-2.5 print:p-2 text-[10px] sm:text-xs print:text-[10px] italic leading-relaxed bg-blue-50/40 print-bg-blue-light dark:bg-blue-950/20 text-slate-800 dark:text-slate-200 break-words font-medium pr-16 sm:pr-20",
                    isCompact ? "min-h-[44px] print:min-h-[38px]" : "min-h-[64px] print:min-h-[54px]"
                  )}>
                    {principalComment || 'Strong achievement! Keep up the commendable focus and academic discipline.'}
                  </div>
                </div>

                {/* Concentric Official Stamped Seal */}
                <div className="absolute right-1.5 bottom-1 pointer-events-none select-none rotate-[-10deg] opacity-95 print:opacity-100 z-10">
                  <div className={cn(
                    "rounded-full border-[1.5px] border-dashed border-[#1e40af] dark:border-blue-400 p-[2px] flex items-center justify-center bg-white/90 dark:bg-slate-900/90 shadow-xs",
                    isCompact ? "w-[52px] h-[52px] xs:w-[58px] xs:h-[58px] print:w-[52px] print:h-[52px]" : "w-[58px] h-[58px] sm:w-[68px] sm:h-[68px] print:w-[56px] print:h-[56px]"
                  )}>
                    <div className="w-full h-full rounded-full border-[1.2px] border-[#1e40af] dark:border-blue-400 flex flex-col items-center justify-center text-center p-0.5">
                      <ShieldCheck className={cn("text-[#1e40af] dark:text-blue-300 stroke-[2.2]", isCompact ? "h-2 w-2" : "h-2.5 w-2.5 sm:h-3 sm:w-3")} />
                      <span className="text-[4px] xs:text-[4.5px] sm:text-[5.2px] font-black tracking-wider text-[#0f2444] dark:text-blue-200 uppercase leading-none mt-0.5">
                        VINCOLLINS
                      </span>
                      <span className="text-[3.5px] xs:text-[4px] sm:text-[4.8px] font-black tracking-wider text-[#0f2444] dark:text-blue-200 uppercase leading-tight">
                        COLLEGE
                      </span>
                      <span className="text-[3px] xs:text-[3.5px] sm:text-[4px] font-extrabold text-[#d97706] dark:text-amber-400 tracking-tight leading-none my-0.2">
                        ★ VERIFIED ★
                      </span>
                      <span className="text-[2.8px] xs:text-[3.2px] sm:text-[3.8px] font-bold text-[#1e40af] dark:text-blue-300 tracking-widest uppercase leading-none">
                        OFFICIAL SEAL
                      </span>
                    </div>
                  </div>
                </div>

                <div className="bg-slate-50 print-bg-slate-light dark:bg-slate-800/80 border-t border-blue-100 dark:border-blue-900/40 px-2.5 py-1 sm:py-1.5 print:py-1 text-[9px] sm:text-[10px] print:text-[9px] flex items-center justify-between text-slate-600 dark:text-slate-400 font-medium">
                  <span>Signed: <strong className="text-slate-800 dark:text-slate-200">School Administrator</strong></span>
                  <span className="text-[#1e40af] dark:text-blue-300 font-extrabold uppercase tracking-wider pr-14 sm:pr-18">
                    APPROVED RECORD
                  </span>
                </div>
              </div>

            </div>

            {/* Grading Key */}
            <div className={cn("border border-slate-300 dark:border-slate-800 rounded-sm overflow-hidden bg-white dark:bg-slate-900", isCompact ? "mb-1.5 print:mb-1.5" : "mb-2 print:mb-2")}>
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
            <div className="border-t border-slate-300 dark:border-slate-800 pt-1.5 text-center text-[8px] sm:text-[9.5px] print:text-[8px] text-slate-500 dark:text-slate-400 font-semibold uppercase tracking-wider">
              OFFICIAL VERIFIED RECORD • VC-{displayAdmissionNo || 'STU'}-{selectedYear.replace('/', '-')}-{selectedTerm.toUpperCase()} • {school.motto || 'Geared Towards Excellence'}
            </div>

          </div>
        </div>
      )}
    </div>
  )
}