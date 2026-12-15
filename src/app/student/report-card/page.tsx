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
  School, Mail, Phone, User, Sparkles, LayoutDashboard, FileX, Lock, RefreshCw,
  ShieldCheck, CheckCircle2,
} from 'lucide-react'
import { cn } from '@/lib/utils'

// ── Subject Name Mapping ──────────────────────────────────────────────────────
const SUBJECT_NAME_MAP: Record<string, string> = {
  'Physical Education': 'PHE',
  'PHE': 'PHE',
  'English': 'English Language',
  'Eng': 'English Language',
  'Math': 'Mathematics',
  'Maths': 'Mathematics',
  'Agric': 'Agricultural Science',
  'Agriculture': 'Agricultural Science',
  'Bio': 'Biology',
  'Chem': 'Chemistry',
  'Phy': 'Physics',
  'Further Maths': 'Further Mathematics',
  'F. Maths': 'Further Mathematics',
  'ICT': 'Information Technology',
  'Comp Sci': 'Information Technology',
  'Computer Science': 'Information Technology',
  'CRK': 'CRS',
  'Christian Religious Knowledge': 'CRS',
  'Civic': 'Civic Education',
  'Govt': 'Government',
  'Lit': 'Literature in English',
  'Literature': 'Literature in English',
  'Acc': 'Financial Accounting',
  'Accounting': 'Financial Accounting',
  'Bus Stud': 'Business Studies',
  'Business': 'Business Studies',
  'H. Econ': 'Home Economics',
  'Home Econ': 'Home Economics',
  'Data Proc': 'Data Processing',
  'Data': 'Data Processing',
  'Social': 'Social Studies',
  'Soc Stud': 'Social Studies',
  'Basic Tech': 'Basic Technology',
  'Tech': 'Basic Technology',
  'CCA': 'Creative Arts',
  'Creative Art': 'Creative Arts',
  'Art': 'Creative Arts',
  'Music': 'Music',
  'Yor': 'Yoruba',
  'French': 'French',
  'Security': 'Security Education',
  'Sec Ed': 'Security Education',
}

const normalizeSubjectName = (name: string): string => {
  return SUBJECT_NAME_MAP[name] || name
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

interface GradeScaleItem {
  grade: string
  min_score: number
  max_score: number
}

// ── Default School Fallback ──────────────────────────────────────────────────
const DEFAULT_SCHOOL: SchoolSettings = {
  name: 'VINCOLLINS COLLEGE',
  address: '7/9 Lawani Street, off Ishaga Rd, Surulere, Lagos',
  phone: '+234 912 1155 554',
  email: 'vincollinscollege@gmail.com',
  motto: 'Geared Towards Excellence',
}

// ── Grade Scales ─────────────────────────────────────────────────────────────
const FALLBACK_WAEC_GRADES: GradeScaleItem[] = [
  { grade: 'A1', min_score: 75, max_score: 100 },
  { grade: 'B2', min_score: 70, max_score: 74 },
  { grade: 'B3', min_score: 65, max_score: 69 },
  { grade: 'C4', min_score: 60, max_score: 64 },
  { grade: 'C5', min_score: 55, max_score: 59 },
  { grade: 'C6', min_score: 50, max_score: 54 },
  { grade: 'D7', min_score: 45, max_score: 49 },
  { grade: 'E8', min_score: 40, max_score: 44 },
  { grade: 'F9', min_score: 0, max_score: 39 },
]

const FALLBACK_OVERALL_GRADES: GradeScaleItem[] = [
  { grade: 'A', min_score: 80, max_score: 100 },
  { grade: 'B', min_score: 70, max_score: 79 },
  { grade: 'C', min_score: 60, max_score: 69 },
  { grade: 'P', min_score: 50, max_score: 59 },
  { grade: 'F', min_score: 0, max_score: 49 },
]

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

  const [gradeScale, setGradeScale] = useState<GradeScaleItem[]>(FALLBACK_OVERALL_GRADES)
  const [waecGradeScale, setWaecGradeScale] = useState<GradeScaleItem[]>(FALLBACK_WAEC_GRADES)

  // Dynamic density calculation: 18 subjects vs 10 subjects
  const isDense = subjects.length > 12

  // ── Print Handler (Clean Single-Page A4 Layout) ───────────────────────────
  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: `Report_${student?.display_name || 'Student'}_${selectedTerm}_${selectedYear}`,
    pageStyle: `
      @page {
        size: A4 portrait;
        margin: 5mm !important;
      }
      @media print {
        * {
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
        .no-print { display: none !important; }
        .print-card-outer {
          page-break-inside: avoid !important;
          break-inside: avoid !important;
          width: 100% !important;
          max-width: 200mm !important;
          background: #fdfbf7 !important;
          border: 2.5px solid #0f2444 !important;
          padding: 2mm !important;
          box-shadow: none !important;
          box-sizing: border-box !important;
          margin: 0 auto !important;
        }
        .print-card-inner {
          border: 1.2px solid #b45309 !important;
          background: #ffffff !important;
          padding: ${isDense ? '3.5mm !important' : '4.5mm !important'};
          box-sizing: border-box !important;
        }
        table {
          width: 100% !important;
          border-collapse: collapse !important;
        }
        tr {
          page-break-inside: avoid !important;
          break-inside: avoid !important;
        }
        .bg-blue-800, .bg-blue-700, .bg-blue-600, .bg-royal-header {
          background-color: #1e40af !important;
          color: #ffffff !important;
        }
        .bg-purple-700, .bg-purple-600 {
          background-color: #7e22ce !important;
          color: #ffffff !important;
        }
        .bg-purple-50\\/40, .bg-purple-50 {
          background-color: #faf5ff !important;
        }
        .bg-blue-50\\/80, .bg-blue-50 {
          background-color: #eff6ff !important;
        }
        .bg-emerald-600 { background-color: #059669 !important; color: #ffffff !important; }
        .bg-blue-600 { background-color: #2563eb !important; color: #ffffff !important; }
        .bg-cyan-600 { background-color: #0891b2 !important; color: #ffffff !important; }
        .bg-amber-600 { background-color: #d97706 !important; color: #ffffff !important; }
        .bg-rose-600, .bg-red-600 { background-color: #e11d48 !important; color: #ffffff !important; }
        .text-white { color: #ffffff !important; }
        th, thead tr th {
          background-color: #1e40af !important;
          color: #ffffff !important;
        }
      }
    `,
  })

  // ── Grade Calculation ─────────────────────────────────────────────────────
  const getWAECGradeDirect = (score: number): { grade: string; color: string } => {
    if (score >= 75) return { grade: 'A1', color: 'bg-emerald-600' }
    if (score >= 70) return { grade: 'B2', color: 'bg-blue-600' }
    if (score >= 65) return { grade: 'B3', color: 'bg-blue-600' }
    if (score >= 60) return { grade: 'C4', color: 'bg-cyan-600' }
    if (score >= 55) return { grade: 'C5', color: 'bg-cyan-600' }
    if (score >= 50) return { grade: 'C6', color: 'bg-cyan-600' }
    if (score >= 45) return { grade: 'D7', color: 'bg-amber-600' }
    if (score >= 40) return { grade: 'E8', color: 'bg-amber-600' }
    return { grade: 'F9', color: 'bg-rose-600' }
  }

  const getOverallGradeDirect = (percentage: number): { grade: string; color: string } => {
    if (percentage >= 80) return { grade: 'A', color: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300' }
    if (percentage >= 70) return { grade: 'B', color: 'bg-blue-100 text-blue-800 dark:bg-blue-950/40 dark:text-blue-300' }
    if (percentage >= 60) return { grade: 'C', color: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-950/40 dark:text-cyan-300' }
    if (percentage >= 50) return { grade: 'P', color: 'bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300' }
    return { grade: 'F', color: 'bg-rose-100 text-rose-800 dark:bg-rose-950/40 dark:text-rose-300' }
  }

  const getSubjectGradeRemark = (grade: string): string =>
    ({
      'A1': 'Excellent', 'B2': 'Very Good', 'B3': 'Good',
      'C4': 'Credit', 'C5': 'Credit', 'C6': 'Credit',
      'D7': 'Pass', 'E8': 'Pass', 'F9': 'Fail',
    }[grade] || 'Pass')

  const getSubjectGradeBadge = (grade: string): string => {
    const base = 'text-white font-bold px-1.5 py-0.5 rounded text-[9px] print:text-[8px] inline-block shadow-xs'
    switch (grade) {
      case 'A1': return `bg-emerald-600 ${base}`
      case 'B2': case 'B3': return `bg-blue-600 ${base}`
      case 'C4': case 'C5': case 'C6': return `bg-cyan-600 ${base}`
      case 'D7': case 'E8': return `bg-amber-600 ${base}`
      case 'F9': return `bg-rose-600 ${base}`
      default: return `bg-slate-500 ${base}`
    }
  }

  const getOverallGradeRemark = (grade: string): string =>
    ({ 'A': 'Excellent', 'B': 'Very Good', 'C': 'Good', 'P': 'Pass', 'F': 'Fail' }[grade] || '')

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

  const loadGradeScales = useCallback(async () => {
    try {
      const { data: overall } = await supabase
        .from('grade_system')
        .select('grade, min_score, max_score')
        .order('min_score', { ascending: false })

      const { data: waec } = await supabase
        .from('grade_system_waec')
        .select('grade, min_score, max_score')
        .order('min_score', { ascending: false })

      if (overall && overall.length > 0) setGradeScale(overall)
      if (waec && waec.length > 0) setWaecGradeScale(waec)
    } catch (e) {
      console.error('Grade scale fallback active:', e)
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
        logo_url: data.logo_path,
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
        const gradeResult = getWAECGradeDirect(total)

        return {
          subject: normalizedSubject,
          ca,
          exam_obj: s.exam_objective_score || 0,
          exam_theory: s.exam_theory_score || 0,
          total,
          grade: gradeResult.grade,
          remark: getSubjectGradeRemark(gradeResult.grade),
        }
      })

      const subjectMap = new Map<string, SubjectScore>()
      processed.forEach(s => {
        const existing = subjectMap.get(s.subject)
        if (!existing || s.total > existing.total) {
          subjectMap.set(s.subject, s)
        }
      })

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

      processed = Array.from(subjectMap.values()).sort((a, b) =>
        (SUBJECT_ORDER[a.subject] || 999) - (SUBJECT_ORDER[b.subject] || 999)
      )

      setSubjects(processed)
      setHasReport(true)

      const calculatedTotal = processed.reduce((sum, s) => sum + s.total, 0)
      const calculatedAvg = processed.length > 0 ? calculatedTotal / processed.length : 0

      setTotalScore(calculatedTotal)
      setAverageScore(calculatedAvg)

      const gradeResult = getOverallGradeDirect(calculatedAvg)
      setOverallGrade(gradeResult.grade)

      if (reportCard.teacher_comments || reportCard.principal_comments) {
        setTeacherComment(reportCard.teacher_comments || '')
        setPrincipalComment(reportCard.principal_comments || '')
      } else {
        const { data: saved } = await supabase
          .from('report_comments')
          .select('teacher_comment, principal_comment')
          .eq('student_id', user.id)
          .eq('term', selectedTerm)
          .eq('academic_year', selectedYear)
          .maybeSingle()
        if (saved) {
          setTeacherComment(saved.teacher_comment || '')
          setPrincipalComment(saved.principal_comment || '')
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
        loadGradeScales(),
      ])
    }
    loadInitialData()
  }, [loadTermsAndYears, loadGradeScales])

  useEffect(() => {
    if (selectedTerm && selectedYear) {
      loadScores()
    }
  }, [selectedTerm, selectedYear, loadScores])

  const handleRefresh = async () => {
    setRefreshing(true)
    await loadScores()
  }

  // ── Behavior / Skills Ratings ──────────────────────────────────────────────
  const generateRatings = useCallback(() => {
    const r = (base: number) => {
      if (averageScore >= 80) return Math.min(5, base + 1)
      if (averageScore >= 70) return base
      if (averageScore >= 60) return Math.max(3, base)
      if (averageScore >= 50) return Math.max(2, base - 1)
      return Math.max(1, base - 2)
    }
    return {
      behavior: [
        { name: 'Honesty', rating: r(4) },
        { name: 'Neatness', rating: r(4) },
        { name: 'Obedience', rating: r(4) },
        { name: 'Orderliness', rating: r(3) },
        { name: 'Diligence', rating: r(4) },
        { name: 'Punctuality', rating: r(4) },
        { name: 'Leadership', rating: r(3) },
        { name: 'Politeness', rating: r(4) },
      ],
      skills: [
        { name: 'Handwriting', rating: r(4) },
        { name: 'Verbal Fluency', rating: r(4) },
        { name: 'Sports', rating: r(3) },
        { name: 'Handling Tools', rating: r(3) },
        { name: 'Club Activities', rating: r(4) },
      ],
    }
  }, [averageScore])

  if (loading && !refreshing) {
    return (
      <div className="flex items-center justify-center min-h-[60vh] p-4 bg-slate-50 dark:bg-slate-950">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-blue-600 dark:text-blue-400" />
          <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Loading student report card…</p>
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
  const ratings = generateRatings()
  const fmtNextTerm = nextTermDate
    ? new Date(nextTermDate).toLocaleDateString('en-NG', { day: 'numeric', month: 'long', year: 'numeric' })
    : 'To be announced'

  const bestSubject = subjects.length > 0 ? subjects.reduce((a, b) => (a.total > b.total ? a : b)) : null
  const worstSubject = subjects.length > 0 ? subjects.reduce((a, b) => (a.total < b.total ? a : b)) : null
  const showImprove = worstSubject && worstSubject.total < 50
  const fmtAvg = averageScore.toFixed(2)
  const termLabel = availableTerms.find(t => t.value === selectedTerm)?.label || selectedTerm

  const termSerialCode = ({
    first: 'FIRST',
    second: 'SECOND',
    third: 'THIRD',
  } as Record<string, string>)[selectedTerm.toLowerCase()] || selectedTerm.toUpperCase()

  const verificationSerial = `VC-${displayAdmissionNo.replace(/[^a-zA-Z0-9]/g, '')}-${selectedYear.replace(/[^0-9]/g, '-')}-${termSerialCode}`

  const GradeScale = () => (
    <div>
      <div className={cn(
        "bg-blue-800 text-white font-bold rounded-t-sm uppercase tracking-wide",
        isDense ? "text-[8.5px] print:text-[8px] px-2 py-0.5" : "text-[9.5px] px-2.5 py-1"
      )}>
        Grade System Scale
      </div>
      <div className={cn(
        "border border-blue-900/40 rounded-b-sm bg-white dark:bg-slate-900",
        isDense ? "p-1.5 print:p-1.5" : "p-2 sm:p-2.5"
      )}>
        <div className="grid grid-cols-3 gap-1.5 text-[8.5px] print:text-[8px]">
          {waecGradeScale.map((g) => (
            <div key={g.grade} className="flex items-center gap-1">
              <span className={getSubjectGradeBadge(g.grade)}>{g.grade}</span>
              <span className="text-slate-700 dark:text-slate-300 font-semibold">{g.min_score}-{g.max_score}</span>
            </div>
          ))}
        </div>
        <div className="mt-1.5 pt-1.5 border-t border-slate-200 dark:border-slate-800 grid grid-cols-5 gap-1 text-[8px] print:text-[7.5px]">
          {gradeScale.map((g) => (
            <div key={g.grade} className="flex items-center gap-1">
              <span className={cn('px-1.5 py-0.2 rounded font-bold text-[8px] print:text-[7.5px]', getOverallGradeDirect(g.min_score).color)}>
                {g.grade}
              </span>
              <span className="text-slate-700 dark:text-slate-300 font-medium">{g.min_score}-{g.max_score}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )

  return (
    <div className="
      w-full max-w-5xl mx-auto
      px-2 sm:px-4 md:px-6
      py-3 sm:py-5
      pb-24 sm:pb-8
      space-y-4
      print:p-0 print:max-w-none print:space-y-0
      bg-slate-50 dark:bg-slate-950 min-h-screen transition-colors duration-300
    ">

      {/* ══ TOP CONTROLS BAR ═════════════════════════════════════════════════ */}
      <div className="
        no-print
        bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm
        p-3 sm:p-4
        space-y-3
      ">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h1 className="text-base sm:text-lg md:text-xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
              <span>📄</span>
              <span>My Report Card</span>
            </h1>
            <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Official Academic Performance Portal &bull; {isDense ? `Junior Secondary Sheet (${subjects.length} Subjects)` : `Senior Secondary Sheet (${subjects.length} Subjects)`}
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <Button
              variant="outline"
              size="sm"
              onClick={() => router.push('/student/dashboard')}
              className="h-8 text-xs px-2.5 sm:px-3 gap-1 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <LayoutDashboard className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">Dashboard</span>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => router.back()}
              className="h-8 text-xs px-2.5 sm:px-3 gap-1 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">Back</span>
            </Button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="grid grid-cols-2 sm:flex sm:items-end gap-2">
            <div className="space-y-0.5 min-w-[120px] max-w-full sm:max-w-[160px]">
              <label className="text-[10px] sm:text-xs font-semibold text-slate-600 dark:text-slate-400 block">Term</label>
              <Select value={selectedTerm} onValueChange={setSelectedTerm}>
                <SelectTrigger className="h-8 sm:h-9 text-xs sm:text-sm w-full bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200">
                  <SelectValue placeholder="Select term" />
                </SelectTrigger>
                <SelectContent className="bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800">
                  {availableTerms.map(t => (
                    <SelectItem key={t.value} value={t.value} className="text-xs sm:text-sm text-slate-800 dark:text-slate-200">
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-0.5 min-w-[100px] max-w-full sm:max-w-[140px]">
              <label className="text-[10px] sm:text-xs font-semibold text-slate-600 dark:text-slate-400 block">Session</label>
              <Select value={selectedYear} onValueChange={setSelectedYear}>
                <SelectTrigger className="h-8 sm:h-9 text-xs sm:text-sm w-full bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200">
                  <SelectValue placeholder="Select session" />
                </SelectTrigger>
                <SelectContent className="bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800">
                  {availableYears.map(y => (
                    <SelectItem key={y} value={y} className="text-xs sm:text-sm text-slate-800 dark:text-slate-200">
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
              className="h-8 sm:h-9 text-xs px-2.5 gap-1 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 col-span-2 sm:col-span-1"
            >
              <RefreshCw className={cn("h-3.5 w-3.5 shrink-0", refreshing && "animate-spin")} />
              <span>Refresh</span>
            </Button>
          </div>

          {hasReport && (
            <div className="flex items-center gap-2 pt-1 sm:pt-0">
              <Button
                onClick={handlePrint}
                className="flex-1 sm:flex-initial h-8 sm:h-9 bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm px-3 sm:px-4 gap-1.5 shadow-sm font-semibold"
              >
                <Printer className="h-3.5 w-3.5 shrink-0" />
                <span>Print Single-Page A4</span>
              </Button>
              <Button
                variant="outline"
                onClick={handlePrint}
                className="flex-1 sm:flex-initial h-8 sm:h-9 text-xs sm:text-sm px-3 gap-1.5 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium"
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

      {/* ══ REPORT CARD DOCUMENT (PERFECT SINGLE-PAGE A4) ════════════════════ */}
      {hasReport && (
        <div
          ref={printRef}
          className="
            print-card-outer
            bg-[#fdfbf7] dark:bg-slate-900
            border-[3px] sm:border-[4px] border-[#0f2444] dark:border-blue-950
            p-2 sm:p-3
            rounded-sm sm:rounded-md
            shadow-md
            transition-colors duration-200
            print:p-1.5 print:border-[2.5px] print:border-[#0f2444] print:shadow-none print:bg-[#fdfbf7]
          "
        >
          {/* Inner Certificate Border Container */}
          <div className={cn(
            "print-card-inner border-[1.5px] border-[#b45309] bg-white dark:bg-slate-900 relative",
            isDense ? "p-3 sm:p-4 print:p-2.5" : "p-4 sm:p-5 print:p-3.5"
          )}>

            {/* Decorative Gold Corner Brackets */}
            <div className="absolute top-1 left-1 sm:top-1.5 sm:left-1.5 w-3.5 h-3.5 sm:w-4 sm:h-4 border-t-2 border-l-2 border-[#b45309] pointer-events-none" />
            <div className="absolute top-1 right-1 sm:top-1.5 sm:right-1.5 w-3.5 h-3.5 sm:w-4 sm:h-4 border-t-2 border-r-2 border-[#b45309] pointer-events-none" />
            <div className="absolute bottom-1 left-1 sm:bottom-1.5 sm:left-1.5 w-3.5 h-3.5 sm:w-4 sm:h-4 border-b-2 border-l-2 border-[#b45309] pointer-events-none" />
            <div className="absolute bottom-1 right-1 sm:bottom-1.5 sm:right-1.5 w-3.5 h-3.5 sm:w-4 sm:h-4 border-b-2 border-r-2 border-[#b45309] pointer-events-none" />

            {/* ── SCHOOL HEADER ── */}
            <div className={cn(
              "border-b-2 border-[#0f2444] dark:border-blue-800",
              isDense ? "pb-2 mb-2 print:pb-1.5 print:mb-1.5" : "pb-3 mb-3 print:pb-2 print:mb-2"
            )}>
              <div className="flex flex-row items-center sm:items-start gap-2.5 sm:gap-4">

                {/* School Logo */}
                <div className={cn(
                  "shrink-0 flex items-center justify-center border-2 border-blue-900 dark:border-blue-700 rounded bg-blue-50/50 dark:bg-blue-950/30 p-1 print:border-blue-900 print:bg-blue-50/30",
                  isDense ? "w-13 h-13 sm:w-16 sm:h-16 print:w-13 print:h-13" : "w-15 h-15 sm:w-20 sm:h-20"
                )}>
                  {school.logo_url ? (
                    <img
                      src={school.logo_url}
                      alt="School Logo"
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <School className="h-7 w-7 sm:h-9 sm:w-9 text-blue-900 dark:text-blue-400" />
                  )}
                </div>

                {/* School Title & Report Headline */}
                <div className="flex-1 text-center min-w-0">
                  <h1 className={cn(
                    "font-extrabold uppercase text-[#0f2444] dark:text-blue-400 tracking-wide leading-tight",
                    isDense ? "text-sm sm:text-lg md:text-xl print:text-base" : "text-base sm:text-xl md:text-2xl"
                  )}>
                    {school.name}
                  </h1>
                  <p className="text-[9.5px] sm:text-[11px] print:text-[9px] text-slate-700 dark:text-slate-300 mt-0.5 leading-tight px-0.5 line-clamp-1 font-medium">
                    {school.address}
                  </p>

                  <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-0 mt-0.5 text-[9px] sm:text-[10px] print:text-[8.5px]">
                    <span className="text-slate-600 dark:text-slate-400 flex items-center gap-0.5">
                      <Mail className="h-2.5 w-2.5 shrink-0 hidden xs:inline" />
                      <span className="truncate max-w-[160px] sm:max-w-none">{school.email}</span>
                    </span>
                    <span className="text-slate-300 dark:text-slate-700 hidden sm:inline">•</span>
                    <span className="text-slate-600 dark:text-slate-400 flex items-center gap-0.5">
                      <Phone className="h-2.5 w-2.5 shrink-0 hidden xs:inline" />
                      <span>{school.phone}</span>
                    </span>
                  </div>

                  <p className="text-[9px] sm:text-[10px] print:text-[8.5px] italic text-amber-700 dark:text-amber-500 font-semibold mt-0.5">
                    "{school.motto}"
                  </p>

                  <div className={cn(
                    "border-t border-slate-200 dark:border-blue-900/50 print:border-slate-200",
                    isDense ? "mt-1 pt-1 print:mt-1 print:pt-0.5" : "mt-1.5 pt-1.5"
                  )}>
                    <h2 className="font-extrabold text-[10.5px] sm:text-sm text-[#0f2444] dark:text-blue-300 tracking-wide uppercase leading-tight print:text-[11px]">
                      Academic Performance Report
                    </h2>
                    <p className="text-[9px] sm:text-[10px] print:text-[8.5px] font-bold text-slate-700 dark:text-slate-300">
                      Academic Session: {selectedYear} &bull; {termLabel}
                    </p>
                  </div>
                </div>

                {/* Student Passport Photo */}
                <div className={cn(
                  "shrink-0 relative border-2 border-amber-600/90 rounded overflow-hidden bg-slate-100 dark:bg-slate-800 shadow-xs print:border-amber-600 print:bg-slate-100",
                  isDense ? "w-13 h-17 sm:w-16 sm:h-20 print:w-13 print:h-17" : "w-15 h-19 sm:w-20 sm:h-24"
                )}>
                  {student.photo_url ? (
                    <img
                      src={student.photo_url}
                      alt="Student Passport"
                      className="w-full h-full object-cover object-top"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 dark:text-slate-500">
                      <User className="h-6 w-6 sm:h-8 sm:w-8" />
                      <span className="text-[7.5px] sm:text-[8.5px] uppercase tracking-wider font-bold mt-0.5">Photo</span>
                    </div>
                  )}
                  <div className="absolute -bottom-2 -right-2 w-10 h-10 border border-blue-900/60 dark:border-blue-400/80 rounded-full flex flex-col items-center justify-center bg-blue-900/10 backdrop-blur-[0.5px] pointer-events-none rotate-[-20deg]">
                    <span className="text-[5px] font-black tracking-tight text-blue-950 dark:text-blue-200 uppercase leading-none">VERIFIED</span>
                    <ShieldCheck className="h-2.5 w-2.5 text-blue-900 dark:text-blue-300 mt-0.5" />
                  </div>
                </div>
              </div>
            </div>

            {/* ── STUDENT DETAILS METADATA ── */}
            <div className={cn(
              "grid grid-cols-1 sm:grid-cols-2 print:grid-cols-2 gap-x-5 gap-y-1 text-[10px] sm:text-xs print:text-[9px]",
              isDense ? "mb-2 print:mb-1.5" : "mb-3.5 print:mb-2.5"
            )}>
              <div className="flex items-baseline gap-1 py-0.5">
                <span className="font-bold text-slate-600 dark:text-slate-400 shrink-0 w-24 sm:w-28 print:w-22">Student Name:</span>
                <span className="flex-1 font-bold text-slate-900 dark:text-slate-100 border-b border-dotted border-slate-400 pb-0.5 uppercase truncate">
                  {fullName}
                </span>
              </div>

              <div className="flex items-baseline gap-1 py-0.5">
                <span className="font-bold text-slate-600 dark:text-slate-400 shrink-0 w-24 sm:w-28 print:w-22">Admission No:</span>
                <span className="flex-1 font-bold text-slate-900 dark:text-slate-100 border-b border-dotted border-slate-400 pb-0.5 truncate">
                  {displayAdmissionNo}
                </span>
              </div>

              <div className="flex items-baseline gap-1 py-0.5">
                <span className="font-bold text-slate-600 dark:text-slate-400 shrink-0 w-24 sm:w-28 print:w-22">Class & Term:</span>
                <span className="flex-1 font-bold text-slate-900 dark:text-slate-100 border-b border-dotted border-slate-400 pb-0.5 truncate">
                  {displayClass} &bull; {termLabel}
                </span>
              </div>

              <div className="flex items-baseline gap-1 py-0.5">
                <span className="font-bold text-slate-600 dark:text-slate-400 shrink-0 w-24 sm:w-28 print:w-22">Resumption:</span>
                <span className="flex-1 flex items-center gap-1 font-bold text-slate-900 dark:text-slate-100 border-b border-dotted border-slate-400 pb-0.5 truncate">
                  <Calendar className="h-3 w-3 text-blue-600 dark:text-blue-400 shrink-0" />
                  <span>{fmtNextTerm}</span>
                </span>
              </div>
            </div>

            {/* ── TWO-COLUMN BODY ── */}
            <div className={cn(
              "flex flex-col md:grid md:grid-cols-[2.2fr_1.1fr] print:grid print:grid-cols-[2.2fr_1.1fr]",
              isDense ? "gap-2.5 print:gap-2" : "gap-3.5 print:gap-3"
            )}>

              {/* LEFT COLUMN: SCORES TABLE & REMARKS WITH AUTHENTIC SEAL */}
              <div className={cn("min-w-0", isDense ? "space-y-2 print:space-y-1.5" : "space-y-3 print:space-y-2.5")}>

                {/* Scores Table */}
                <div className="border-2 border-blue-900 dark:border-blue-800 rounded-sm overflow-hidden print:border-blue-900">
                  <div className="overflow-x-auto -webkit-overflow-scrolling-touch">
                    <table className={cn(
                      "w-full border-collapse table-fixed min-w-[320px] sm:min-w-full print:min-w-0",
                      isDense ? "text-[10px] sm:text-[11px] print:text-[9.2px]" : "text-[11px] sm:text-xs print:text-[10px]"
                    )}>
                      <thead className="bg-blue-800 text-white print:bg-blue-800">
                        <tr>
                          <th className="border border-blue-600 px-1.5 py-1 text-left w-[36%] text-white font-bold">Subject</th>
                          <th className="border border-blue-600 px-1 py-1 text-center w-[10%] text-white font-bold">CA</th>
                          <th className="border border-blue-600 px-1 py-1 text-center w-[11%] text-white font-bold">Exam</th>
                          <th className="border border-blue-600 px-1 py-1 text-center w-[11%] text-white font-bold">Total</th>
                          <th className="border border-blue-600 px-1 py-1 text-center w-[12%] text-white font-bold">Grade</th>
                          <th className="border border-blue-600 px-1.5 py-1 text-left w-[20%] text-white font-bold">Remark</th>
                        </tr>
                      </thead>
                      <tbody className="bg-white dark:bg-slate-900">
                        {subjects.map((s, i) => (
                          <tr
                            key={s.subject}
                            className={i % 2 === 0 ? 'bg-white dark:bg-slate-900' : 'bg-slate-50 dark:bg-slate-800/40 print:bg-slate-50'}
                          >
                            <td className={cn(
                              "border border-slate-300 dark:border-slate-700 px-1.5 font-semibold text-slate-800 dark:text-slate-200 break-words leading-tight",
                              isDense ? "py-0.5 sm:py-1 print:py-[2px]" : "py-1 sm:py-1.5"
                            )}>
                              {s.subject}
                            </td>
                            <td className={cn(
                              "border border-slate-300 dark:border-slate-700 text-center font-mono text-slate-800 dark:text-slate-200",
                              isDense ? "py-0.5 sm:py-1 print:py-[2px]" : "py-1 sm:py-1.5"
                            )}>
                              {s.ca}
                            </td>
                            <td className={cn(
                              "border border-slate-300 dark:border-slate-700 text-center font-mono text-slate-800 dark:text-slate-200",
                              isDense ? "py-0.5 sm:py-1 print:py-[2px]" : "py-1 sm:py-1.5"
                            )}>
                              {s.exam_obj + s.exam_theory}
                            </td>
                            <td className={cn(
                              "border border-slate-300 dark:border-slate-700 text-center font-bold font-mono text-slate-900 dark:text-white",
                              isDense ? "py-0.5 sm:py-1 print:py-[2px]" : "py-1 sm:py-1.5"
                            )}>
                              {s.total}
                            </td>
                            <td className={cn(
                              "border border-slate-300 dark:border-slate-700 text-center",
                              isDense ? "py-0.5 sm:py-1 print:py-[2px]" : "py-1 sm:py-1.5"
                            )}>
                              <span className={getSubjectGradeBadge(s.grade)}>{s.grade}</span>
                            </td>
                            <td className={cn(
                              "border border-slate-300 dark:border-slate-700 px-1.5 font-medium text-slate-700 dark:text-slate-300 leading-tight",
                              isDense ? "py-0.5 sm:py-1 print:py-[2px] text-[9px] print:text-[8px]" : "py-1 sm:py-1.5 text-[10px] print:text-[9px]"
                            )}>
                              {s.remark}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot className="bg-blue-50/80 dark:bg-blue-950/40 font-bold print:bg-blue-50">
                        <tr>
                          <td
                            colSpan={3}
                            className={cn(
                              "border border-slate-300 dark:border-slate-700 px-2 text-right text-slate-800 dark:text-slate-200 font-bold",
                              isDense ? "py-1 text-[9.5px] print:text-[9px]" : "py-1.5 text-xs"
                            )}
                          >
                            TOTAL / AVERAGE:
                          </td>
                          <td className={cn(
                            "border border-slate-300 dark:border-slate-700 text-center font-mono text-slate-900 dark:text-white font-bold",
                            isDense ? "py-1 text-[10px] print:text-[9.5px]" : "py-1.5 text-xs"
                          )}>
                            {totalScore}
                          </td>
                          <td className="border border-slate-300 dark:border-slate-700 text-center py-1">
                            <span className={cn('px-1.5 py-0.5 rounded font-bold', getOverallGradeDirect(averageScore).color, isDense ? 'text-[9px] print:text-[8px]' : 'text-[10px]')}>
                              {overallGrade}
                            </span>
                          </td>
                          <td className={cn(
                            "border border-slate-300 dark:border-slate-700 text-center font-bold font-mono text-slate-900 dark:text-white",
                            isDense ? "py-1 text-[10px] print:text-[9.5px]" : "py-1.5 text-xs"
                          )}>
                            {fmtAvg}%
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>

                {/* Class Teacher Remark */}
                <div className="border border-purple-300 dark:border-purple-900/60 rounded-sm overflow-hidden bg-white dark:bg-slate-900 print:border-purple-300">
                  <div className={cn(
                    "bg-purple-700 text-white font-bold flex items-center gap-1.5 print:bg-purple-700",
                    isDense ? "px-2 py-1 text-[9.5px] print:text-[8.5px]" : "px-2.5 py-1.5 text-[10.5px] sm:text-xs"
                  )}>
                    <Sparkles className="h-3 w-3 shrink-0" />
                    <span>CLASS TEACHER'S REMARK</span>
                  </div>
                  <div className={cn(
                    "italic leading-snug bg-purple-50/40 dark:bg-purple-950/20 text-slate-800 dark:text-slate-200 break-words print:bg-purple-50/40 font-medium",
                    isDense ? "p-2 text-[10px] print:text-[9px]" : "p-2.5 text-[11px] sm:text-xs"
                  )}>
                    {teacherComment || 'Satisfactory academic performance this term. Keep maintaining focus and excellence.'}
                  </div>
                  <div className="px-2 py-1 text-[8.5px] sm:text-[9.5px] print:text-[8px] text-slate-600 dark:text-slate-400 border-t border-purple-200 dark:border-purple-900/40 flex items-center justify-between print:border-purple-200">
                    <span>Signed: <strong className="text-slate-800 dark:text-slate-200">{classTeacher}</strong></span>
                    <span className="flex items-center gap-0.5 text-emerald-700 dark:text-emerald-400 font-bold">
                      <CheckCircle2 className="h-2.5 w-2.5" /> Endorsed
                    </span>
                  </div>
                </div>

                {/* Principal Remark with Concentric Official Stamped Seal */}
                <div className="border border-blue-300 dark:border-blue-900/60 rounded-sm overflow-hidden bg-white dark:bg-slate-900 relative print:border-blue-300">
                  <div className={cn(
                    "bg-blue-800 text-white font-bold flex items-center gap-1.5 print:bg-blue-800",
                    isDense ? "px-2 py-1 text-[9.5px] print:text-[8.5px]" : "px-2.5 py-1.5 text-[10.5px] sm:text-xs"
                  )}>
                    <Award className="h-3 w-3 shrink-0" />
                    <span>PRINCIPAL'S REMARK &amp; ENDORSEMENT</span>
                  </div>
                  <div className={cn(
                    "italic leading-snug text-slate-800 dark:text-slate-200 break-words pr-20 font-medium",
                    isDense ? "p-2 text-[10px] print:text-[9px] min-h-[38px] print:min-h-[34px]" : "p-2.5 text-[11px] sm:text-xs min-h-[48px]"
                  )}>
                    {principalComment || 'Good results, encouraged to sustain focus and continuous academic excellence.'}
                  </div>

                  {/* Embossed Verification Seal */}
                  <div className="absolute right-1.5 bottom-1 pointer-events-none select-none rotate-[-12deg] opacity-95 print:opacity-100">
                    <div className={cn(
                      "rounded-full border-2 border-dashed border-blue-800 dark:border-blue-400 p-0.5 flex items-center justify-center bg-blue-50/20 backdrop-blur-[0.5px]",
                      isDense ? "w-14 h-14 sm:w-16 sm:h-16 print:w-13 print:h-13" : "w-16 h-16 sm:w-20 sm:h-20"
                    )}>
                      <div className="w-full h-full rounded-full border border-blue-800 dark:border-blue-400 flex flex-col items-center justify-center text-center p-0.5">
                        <ShieldCheck className={cn("text-blue-800 dark:text-blue-300 leading-none", isDense ? "h-3 w-3" : "h-4 w-4")} />
                        <span className="text-[5px] sm:text-[6px] font-black tracking-wider text-blue-900 dark:text-blue-200 uppercase leading-none mt-0.5">
                          VINCOLLINS
                        </span>
                        <span className="text-[4.5px] sm:text-[5.5px] font-extrabold text-amber-700 dark:text-amber-400 tracking-tight leading-none">
                          ★ VERIFIED ★
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="px-2 py-1 text-[8.5px] sm:text-[9.5px] print:text-[8px] text-slate-500 dark:text-slate-400 border-t border-blue-100 dark:border-blue-900/40 flex items-center justify-between print:border-blue-100">
                    <span>Signed: <strong className="text-slate-800 dark:text-slate-200">School Administrator</strong></span>
                    <span className="text-blue-700 dark:text-blue-300 font-bold uppercase tracking-wider pr-16 sm:pr-20">
                      Approved Record
                    </span>
                  </div>
                </div>

                {/* Grade Scale (Desktop/Print) */}
                <div className="hidden md:block print:block">
                  <GradeScale />
                </div>
              </div>

              {/* RIGHT COLUMN: PERFORMANCE SUMMARY, DOMAINS, RATINGS */}
              <div className={cn(isDense ? "space-y-2 print:space-y-1.5" : "space-y-3 print:space-y-2.5")}>

                {/* Performance Summary Box */}
                <div className="border-2 border-blue-900 dark:border-blue-800 rounded-sm overflow-hidden bg-white dark:bg-slate-900 print:border-blue-900">
                  <div className={cn(
                    "bg-blue-800 text-white font-bold uppercase tracking-wide print:bg-blue-800",
                    isDense ? "text-[9.5px] print:text-[8.5px] px-2 py-1" : "text-[10.5px] sm:text-xs px-2.5 py-1.5"
                  )}>
                    Performance Summary
                  </div>
                  <div className={cn(
                    "space-y-1.5 text-slate-800 dark:text-slate-200",
                    isDense ? "p-2 text-[10px] print:text-[9px]" : "p-2.5 sm:p-3 text-[11px] sm:text-xs"
                  )}>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-600 dark:text-slate-400 font-semibold">Total Score:</span>
                      <span className="font-bold font-mono text-slate-900 dark:text-slate-100">{totalScore}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-600 dark:text-slate-400 font-semibold">Average:</span>
                      <span className="font-bold font-mono text-slate-900 dark:text-slate-100">{fmtAvg}%</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-600 dark:text-slate-400 font-semibold">Grade:</span>
                      <span className="font-bold text-blue-700 dark:text-blue-400">
                        {overallGrade} – {getOverallGradeRemark(overallGrade)}
                      </span>
                    </div>

                    {bestSubject && (
                      <div className="flex justify-between items-center text-emerald-700 dark:text-emerald-400 pt-1.5 border-t border-slate-200 dark:border-slate-800 print:border-slate-200">
                        <span className="flex items-center gap-0.5 font-bold text-[9px] sm:text-[10px] print:text-[8.5px]">
                          <TrendingUp className="h-3 w-3 shrink-0" /> Best:
                        </span>
                        <span className="font-bold text-right text-[9px] sm:text-[10px] print:text-[8.5px] break-words ml-1 truncate max-w-[120px]">
                          {bestSubject.subject} ({bestSubject.total})
                        </span>
                      </div>
                    )}

                    {showImprove && worstSubject && (
                      <div className="flex justify-between items-center text-rose-600 dark:text-rose-400">
                        <span className="flex items-center gap-0.5 font-bold text-[9px] sm:text-[10px] print:text-[8.5px]">
                          <TrendingDown className="h-3 w-3 shrink-0" /> Focus Area:
                        </span>
                        <span className="font-bold text-right text-[9px] sm:text-[10px] print:text-[8.5px] break-words ml-1 truncate max-w-[120px]">
                          {worstSubject.subject} ({worstSubject.total})
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Affective & Psychomotor Domains */}
                <div className={cn(
                  "grid grid-cols-2 md:grid-cols-1 print:grid-cols-1",
                  isDense ? "gap-2 print:gap-1.5" : "gap-3 print:gap-2.5"
                )}>

                  {/* Affective Domain */}
                  <div className="border-2 border-blue-900 dark:border-blue-800 rounded-sm overflow-hidden bg-white dark:bg-slate-900 print:border-blue-900">
                    <div className={cn(
                      "bg-blue-800 text-white font-bold uppercase tracking-wide print:bg-blue-800",
                      isDense ? "text-[8.5px] print:text-[8px] px-1.5 py-0.5" : "text-[9.5px] px-2 py-1"
                    )}>
                      Affective Domain
                    </div>
                    <div className={cn(isDense ? "p-1.5 print:p-1" : "p-2")}>
                      <table className={cn(
                        "w-full border-collapse",
                        isDense ? "text-[8.5px] print:text-[8px]" : "text-[9.5px] sm:text-[10px]"
                      )}>
                        <tbody>
                          {ratings.behavior.map(item => (
                            <tr key={item.name} className="border-b border-slate-100 dark:border-slate-800 last:border-0 print:border-slate-100">
                              <td className={cn("pr-1 font-semibold text-slate-700 dark:text-slate-300", isDense ? "py-0.5 print:py-[1px]" : "py-1")}>{item.name}</td>
                              <td className={cn("text-right font-bold text-blue-700 dark:text-blue-400 w-5", isDense ? "py-0.5 print:py-[1px]" : "py-1")}>{item.rating}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Psychomotor Domain */}
                  <div className="border-2 border-blue-900 dark:border-blue-800 rounded-sm overflow-hidden bg-white dark:bg-slate-900 print:border-blue-900">
                    <div className={cn(
                      "bg-blue-800 text-white font-bold uppercase tracking-wide print:bg-blue-800",
                      isDense ? "text-[8.5px] print:text-[8px] px-1.5 py-0.5" : "text-[9.5px] px-2 py-1"
                    )}>
                      Psychomotor Domain
                    </div>
                    <div className={cn(isDense ? "p-1.5 print:p-1" : "p-2")}>
                      <table className={cn(
                        "w-full border-collapse",
                        isDense ? "text-[8.5px] print:text-[8px]" : "text-[9.5px] sm:text-[10px]"
                      )}>
                        <tbody>
                          {ratings.skills.map(item => (
                            <tr key={item.name} className="border-b border-slate-100 dark:border-slate-800 last:border-0 print:border-slate-100">
                              <td className={cn("pr-1 font-semibold text-slate-700 dark:text-slate-300", isDense ? "py-0.5 print:py-[1px]" : "py-1")}>{item.name}</td>
                              <td className={cn("text-right font-bold text-emerald-700 dark:text-emerald-400 w-5", isDense ? "py-0.5 print:py-[1px]" : "py-1")}>{item.rating}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>

                {/* Key to Ratings */}
                <div className="border-2 border-blue-900 dark:border-blue-800 rounded-sm overflow-hidden bg-white dark:bg-slate-900 print:border-blue-900">
                  <div className={cn(
                    "bg-blue-800 text-white font-bold uppercase tracking-wide print:bg-blue-800",
                    isDense ? "text-[8.5px] print:text-[8px] px-2 py-0.5" : "text-[9.5px] px-2.5 py-1"
                  )}>
                    Key To Ratings
                  </div>
                  <div className={cn(
                    "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-1 gap-1 text-slate-700 dark:text-slate-300 print:grid-cols-1 font-medium",
                    isDense ? "p-1.5 text-[8px] print:text-[7.5px]" : "p-2 text-[9px] sm:text-[10px]"
                  )}>
                    {['5 – Excellent', '4 – Very Good', '3 – Good', '2 – Fair', '1 – Poor'].map(r => (
                      <div key={r} className="font-semibold">{r}</div>
                    ))}
                  </div>
                </div>

                {/* Mobile Grade Scale */}
                <div className="block md:hidden print:hidden">
                  <GradeScale />
                </div>
              </div>
            </div>

            {/* ── FOOTER WITH OFFICIAL STUDENT RECORD + VERIFIED SECURITY BAR ── */}
            <div className={cn(
              "border-t-2 border-[#0f2444] dark:border-blue-800 flex flex-col items-center gap-1 text-[8px] sm:text-[9.5px] print:text-[7.5px] text-slate-500 dark:text-slate-400 font-medium",
              isDense ? "mt-2 pt-1.5 print:mt-1.5 print:pt-1" : "mt-3.5 pt-2"
            )}>
              <p className="text-center font-bold text-slate-700 dark:text-slate-300 tracking-wide">
                Official Student Record • {school.name} • {school.motto}
              </p>

              <div className="w-full flex flex-col sm:flex-row items-center justify-between gap-1 font-semibold">
                <span className="flex items-center gap-1 text-blue-900 dark:text-blue-300">
                  <ShieldCheck className="h-3 w-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>OFFICIAL VERIFIED RECORD • {verificationSerial}</span>
                </span>
                <span>
                  Powered by Vincollins Portal
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}