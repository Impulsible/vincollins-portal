/* eslint-disable react/no-unescaped-entities */
/* eslint-disable @typescript-eslint/no-explicit-any */
'use client'

import React from 'react'
import { useState, useEffect, useCallback, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { toast } from 'sonner'
import { useReactToPrint } from 'react-to-print'
import {
  Loader2, Printer, ArrowLeft, Calendar, Award, TrendingUp, TrendingDown,
  School, Mail, Phone, User, Sparkles, LayoutDashboard, FileX, Lock,
} from 'lucide-react'
import { cn } from '@/lib/utils'

// ── Subject name mapping ──────────────────────────────────────────────────────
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

// ── Default school (only fallback) ──────────────────────────────────────────
const DEFAULT_SCHOOL: SchoolSettings = {
  name: 'VINCOLLINS COLLEGE',
  address: '7/9 Lawani Street, off Ishaga Rd, Surulere, Lagos',
  phone: '+234 912 1155 554',
  email: 'vincollinscollege@gmail.com',
  motto: 'Geared Towards Excellence',
}

// ── Fallback grade scales ──────────────────────────────────────────────────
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

// ═════════════════════════════════════════════════════════════════════════════
// MAIN PAGE
// ═════════════════════════════════════════════════════════════════════════════
export default function StudentReportCardPage() {
  const router = useRouter()
  const printRef = useRef<HTMLDivElement>(null)

  const [loading, setLoading] = useState(true)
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

  // ── Print handler ─────────────────────────────────────────────────────────
  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: `Report_${student?.display_name || 'Student'}_${selectedTerm}_${selectedYear}`,
    pageStyle: `
      @page { size: A4 portrait; margin: 0.3cm; }
      @media print {
        * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
        html, body { height: auto !important; overflow: visible !important; background: white !important; }
        body { background: white !important; margin: 0 !important; padding: 0 !important; font-size: 10px !important; }
        .no-print { display: none !important; }
        .print-card { page-break-inside: avoid !important; break-inside: avoid !important; background: white !important; color: black !important; }
        table { table-layout: fixed !important; width: 100% !important; border-collapse: collapse !important; font-size: 9px !important; }
        th, td { padding: 2px 3px !important; border-color: #000 !important; border-width: 1px !important; color: black !important; }
        th { font-weight: 700 !important; background-color: #1e40af !important; color: white !important; }
        .bg-blue-700 { background-color: #1d4ed8 !important; color: white !important; }
        .bg-purple-600 { background-color: #9333ea !important; color: white !important; }
        .bg-blue-600 { background-color: #2563eb !important; color: white !important; }
        .bg-emerald-600 { background-color: #059669 !important; color: white !important; }
        .bg-cyan-600 { background-color: #0891b2 !important; color: white !important; }
        .bg-amber-600 { background-color: #d97706 !important; color: white !important; }
        .bg-red-600 { background-color: #dc2626 !important; color: white !important; }
        .print-text-black { color: black !important; }
      }
    `,
  })

  // ── Load terms from database ──────────────────────────────────────────────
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
          const key = t.term_code
          if (!termMap.has(key)) {
            termMap.set(key, t.term_name)
          }
        })
        
        const terms: TermOption[] = Array.from(termMap.entries()).map(([value, label]) => ({
          value,
          label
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

  // ── Load grade scales from database (with fallback) ───────────────────────
  const loadGradeScales = useCallback(async () => {
    try {
      const { data: overall, error: overallError } = await supabase
        .from('grade_system')
        .select('grade, min_score, max_score')
        .order('min_score', { ascending: false })

      const { data: waec, error: waecError } = await supabase
        .from('grade_system_waec')
        .select('grade, min_score, max_score')
        .order('min_score', { ascending: false })

      if (!overallError && overall && overall.length > 0) {
        setGradeScale(overall)
      }

      if (!waecError && waec && waec.length > 0) {
        setWaecGradeScale(waec)
      }
    } catch (e) { 
      console.error('Error loading grade scales, using fallback:', e)
      setGradeScale(FALLBACK_OVERALL_GRADES)
      setWaecGradeScale(FALLBACK_WAEC_GRADES)
    }
  }, [])

  // ── Data loading ──────────────────────────────────────────────────────────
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
  }, [selectedTerm, selectedYear])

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
        .from('system_settings').select('value').eq('key', 'next_term_date').maybeSingle()
      if (data?.value) setNextTermDate(data.value)
    } catch (e) { console.error(e) }
  }

  // ── Direct grade calculation (no DB calls) ──────────────────────────────
  const getWAECGradeDirect = (score: number): { grade: string; color: string } => {
    if (score >= 75) return { grade: 'A1', color: 'bg-emerald-600' }
    if (score >= 70) return { grade: 'B2', color: 'bg-blue-600' }
    if (score >= 65) return { grade: 'B3', color: 'bg-blue-600' }
    if (score >= 60) return { grade: 'C4', color: 'bg-cyan-600' }
    if (score >= 55) return { grade: 'C5', color: 'bg-cyan-600' }
    if (score >= 50) return { grade: 'C6', color: 'bg-cyan-600' }
    if (score >= 45) return { grade: 'D7', color: 'bg-amber-600' }
    if (score >= 40) return { grade: 'E8', color: 'bg-amber-600' }
    return { grade: 'F9', color: 'bg-red-600' }
  }

  const getOverallGradeDirect = (percentage: number): { grade: string; color: string } => {
    if (percentage >= 80) return { grade: 'A', color: 'bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400' }
    if (percentage >= 70) return { grade: 'B', color: 'bg-blue-100 dark:bg-blue-950/40 text-blue-700 dark:text-blue-400' }
    if (percentage >= 60) return { grade: 'C', color: 'bg-cyan-100 dark:bg-cyan-950/40 text-cyan-700 dark:text-cyan-400' }
    if (percentage >= 50) return { grade: 'P', color: 'bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400' }
    return { grade: 'F', color: 'bg-red-100 dark:bg-red-950/40 text-red-700 dark:text-red-400' }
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
        .from('profiles').select('display_name, full_name').eq('role', 'teacher').limit(1)
      setClassTeacher(td?.[0]?.display_name || td?.[0]?.full_name || 'Class Teacher')

      // Gate 1: Check if report card exists (include 'class' and 'student_admission_number')
      const { data: reportCard } = await supabase
        .from('report_cards')
        .select('status, class, student_admission_number, subjects_data, teacher_comments, principal_comments, average_score, total_score')
        .eq('student_id', user.id)
        .eq('term', selectedTerm)
        .eq('academic_year', selectedYear)
        .maybeSingle()

      if (!reportCard) { setHasReport(false); setReportNotPublished(false); return }

      // Set historical class and admission number from the report card record
      if (reportCard.class) {
        setReportCardClass(reportCard.class)
      }
      if (reportCard.student_admission_number) {
        setReportCardAdmissionNo(reportCard.student_admission_number)
      }

      // Gate 2: only show if published
      if (reportCard.status !== 'published') {
        setHasReport(false); setReportNotPublished(true); return
      }

      // Load scores
      const { data: scores } = await supabase
        .from('ca_scores').select('*')
        .eq('student_id', user.id).eq('term', selectedTerm)
        .eq('academic_year', selectedYear).eq('status', 'approved')

      if (!scores || scores.length === 0) { setHasReport(false); return }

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

      const total = processed.reduce((sum, s) => sum + s.total, 0)
      const avg = processed.length > 0 ? total / processed.length : 0
      setTotalScore(total)
      setAverageScore(avg)
      
      const gradeResult = getOverallGradeDirect(avg)
      setOverallGrade(gradeResult.grade)

      if (reportCard.teacher_comments || reportCard.principal_comments) {
        setTeacherComment(reportCard.teacher_comments || '')
        setPrincipalComment(reportCard.principal_comments || '')
      } else {
        const { data: saved } = await supabase
          .from('report_comments')
          .select('teacher_comment, principal_comment')
          .eq('student_id', user.id).eq('term', selectedTerm)
          .eq('academic_year', selectedYear).maybeSingle()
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
    }
  }, [selectedTerm, selectedYear, router])

  const generateRatings = useCallback(() => {
    const r = (base: number) => {
      if (averageScore >= 90) return Math.min(5, base + 1)
      if (averageScore >= 80) return base
      if (averageScore >= 70) return Math.max(3, base)
      if (averageScore >= 60) return Math.max(2, base - 1)
      return Math.max(1, base - 2)
    }
    return {
      behavior: [
        { name: 'Honesty', rating: r(4) }, { name: 'Neatness', rating: r(4) },
        { name: 'Obedience', rating: r(4) }, { name: 'Orderliness', rating: r(3) },
        { name: 'Diligence', rating: r(4) }, { name: 'Punctuality', rating: r(4) },
        { name: 'Leadership', rating: r(3) }, { name: 'Politeness', rating: r(4) },
      ],
      skills: [
        { name: 'Handwriting', rating: r(4) }, { name: 'Verbal Fluency', rating: r(4) },
        { name: 'Sports', rating: r(3) }, { name: 'Handling Tools', rating: r(3) },
        { name: 'Club Activities', rating: r(4) },
      ],
    }
  }, [averageScore])

  const getSubjectGradeRemark = (grade: string): string =>
    ({
      'A1': 'Excellent', 'B2': 'Very Good', 'B3': 'Good',
      'C4': 'Credit', 'C5': 'Credit', 'C6': 'Credit',
      'D7': 'Pass', 'E8': 'Pass', 'F9': 'Fail',
    }[grade] || '')

  const getSubjectGradeStyle = (grade: string): string => {
    const base = 'text-white font-bold px-1.5 py-0.5 rounded text-[9px] inline-block'
    switch (grade) {
      case 'A1': return `bg-emerald-600 ${base}`
      case 'B2': case 'B3': return `bg-blue-600 ${base}`
      case 'C4': case 'C5': case 'C6': return `bg-cyan-600 ${base}`
      case 'D7': case 'E8': return `bg-amber-600 ${base}`
      case 'F9': return `bg-red-600 ${base}`
      default: return `bg-gray-500 ${base}`
    }
  }

  const getOverallGradeColor = (grade: string): string => {
    switch (grade) {
      case 'A': return 'bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400'
      case 'B': return 'bg-blue-100 dark:bg-blue-950/40 text-blue-700 dark:text-blue-400'
      case 'C': return 'bg-cyan-100 dark:bg-cyan-950/40 text-cyan-700 dark:text-cyan-400'
      case 'P': return 'bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400'
      case 'F': return 'bg-red-100 dark:bg-red-950/40 text-red-700 dark:text-red-400'
      default: return 'bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-slate-400'
    }
  }

  const getOverallGradeTextColor = (grade: string): string => {
    switch (grade) {
      case 'A': return 'text-emerald-700 dark:text-emerald-400 font-bold'
      case 'B': return 'text-blue-700 dark:text-blue-400 font-bold'
      case 'C': return 'text-cyan-700 dark:text-cyan-400 font-bold'
      case 'P': return 'text-amber-700 dark:text-amber-400 font-bold'
      case 'F': return 'text-red-700 dark:text-red-400 font-bold'
      default: return 'text-gray-700 dark:text-slate-300'
    }
  }

  const getOverallGradeRemark = (grade: string): string =>
    ({ 'A': 'Excellent', 'B': 'Very Good', 'C': 'Good', 'P': 'Pass', 'F': 'Fail' }[grade] || '')

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh] p-4 bg-slate-50 dark:bg-slate-950">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-blue-600 dark:text-blue-400" />
          <p className="text-sm text-gray-500 dark:text-slate-400">Loading report card…</p>
        </div>
      </div>
    )
  }

  if (!student) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 min-h-[60vh] p-4 bg-slate-50 dark:bg-slate-950">
        <p className="text-red-600 dark:text-red-400 font-medium text-sm text-center">Student profile not found.</p>
        <Button onClick={() => router.back()} size="sm">Go Back</Button>
      </div>
    )
  }

  const fullName = student.display_name || student.full_name || 'Student'
  const displayClass = reportCardClass || student.class || '—'
  const displayAdmissionNo = reportCardAdmissionNo || student.admission_number || student.vin_id || '—'
  const ratings = generateRatings()
  const fmtNextTerm = nextTermDate
    ? new Date(nextTermDate).toLocaleDateString('en-NG', {
        day: 'numeric', month: 'long', year: 'numeric',
      })
    : 'To be announced'
  const bestSubject = subjects.length > 0
    ? subjects.reduce((a, b) => a.total > b.total ? a : b)
    : null
  const worstSubject = subjects.length > 0
    ? subjects.reduce((a, b) => a.total < b.total ? a : b)
    : null
  const showImprove = worstSubject && worstSubject.total < 50
  const fmtAvg = averageScore.toFixed(2)
  const termLabel = availableTerms.find(t => t.value === selectedTerm)?.label || selectedTerm

  const GradeScale = () => (
    <div>
      <div className="bg-blue-700 dark:bg-blue-900 text-white text-[9px] px-2 py-1 font-bold rounded-t-sm">
        Grade Scale
      </div>
      <div className="border-2 border-blue-900 dark:border-blue-800 p-2 rounded-b-sm bg-white dark:bg-slate-900">
        <div className="grid grid-cols-3 gap-1 text-[8px]">
          {waecGradeScale.map((g) => (
            <div key={g.grade} className="flex items-center gap-1">
              <span className={getSubjectGradeStyle(g.grade)}>{g.grade}</span>
              <span className="text-gray-600 dark:text-slate-400 print-text-black">{g.min_score}-{g.max_score}</span>
            </div>
          ))}
        </div>
        <div className="mt-1.5 pt-1.5 border-t border-blue-300 dark:border-blue-800 grid grid-cols-5 gap-0.5 text-[7px]">
          {gradeScale.map((g) => (
            <div key={g.grade} className="flex items-center gap-0.5">
              <span className={cn('px-1 py-0.5 rounded font-bold text-[7px]', getOverallGradeColor(g.grade))}>{g.grade}</span>
              <span className="text-gray-600 dark:text-slate-400 print-text-black">{g.min_score}-{g.max_score}</span>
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
      py-3 sm:py-4 md:py-6
      pb-24 sm:pb-6
      space-y-3 sm:space-y-4
      print:p-0 print:max-w-none print:space-y-0
      bg-slate-50 dark:bg-slate-950 min-h-screen transition-colors duration-300
    ">

      {/* ══ CONTROLS BAR ══════════════════════════════════════════════════════ */}
      <div className="
        no-print
        bg-white dark:bg-slate-900 rounded-xl border border-gray-200 dark:border-slate-800 shadow-sm
        p-3 sm:p-4
        space-y-3
      ">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h1 className="text-base sm:text-lg md:text-xl font-bold text-gray-800 dark:text-slate-100 flex items-center gap-1.5">
              📄 <span>My Report Card</span>
            </h1>
            <p className="text-[10px] sm:text-xs text-gray-500 dark:text-slate-400 mt-0.5">
              View &amp; print your performance report
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <Button
              variant="outline" size="sm"
              onClick={() => router.push('/student/dashboard')}
              className="h-8 text-xs px-2 sm:px-3 gap-1 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <LayoutDashboard className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">Dashboard</span>
            </Button>
            <Button
              variant="ghost" size="sm"
              onClick={() => router.back()}
              className="h-8 text-xs px-2 sm:px-3 gap-1 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">Back</span>
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-2">
          <div className="space-y-0.5 flex-1 min-w-[100px] max-w-[160px]">
            <label className="text-[10px] sm:text-xs font-medium text-gray-500 dark:text-slate-400 block">Term</label>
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

          <div className="space-y-0.5 flex-1 min-w-[90px] max-w-[140px]">
            <label className="text-[10px] sm:text-xs font-medium text-gray-500 dark:text-slate-400 block">Session</label>
            <Select value={selectedYear} onValueChange={setSelectedYear}>
              <SelectTrigger className="h-8 sm:h-9 text-xs sm:text-sm w-full bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200">
                <SelectValue placeholder="Select year" />
              </SelectTrigger>
              <SelectContent className="bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800">
                {availableYears.map(y => (
                  <SelectItem key={y} value={y} className="text-xs sm:text-sm text-slate-800 dark:text-slate-200">{y}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {hasReport && (
            <Button
              onClick={handlePrint}
              className="h-8 sm:h-9 bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm px-3 gap-1.5 ml-auto shrink-0 shadow-sm"
            >
              <Printer className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden xs:inline">Print / </span>Download
            </Button>
          )}
        </div>
      </div>

      {/* ══ EMPTY STATES ══════════════════════════════════════════════════════ */}
      {!hasReport && reportNotPublished && (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-amber-200 dark:border-amber-900/50 shadow-sm py-12 sm:py-16 px-4 sm:px-6 text-center transition-colors">
          <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-amber-100 dark:bg-amber-950/40 flex items-center justify-center mx-auto mb-4 border border-amber-200 dark:border-amber-800">
            <Lock className="h-8 w-8 sm:h-10 sm:w-10 text-amber-500 dark:text-amber-400" />
          </div>
          <h2 className="text-base sm:text-lg font-bold text-gray-800 dark:text-slate-100 mb-2">
            Report Card Not Yet Released
          </h2>
          <p className="text-xs sm:text-sm text-gray-500 dark:text-slate-400 leading-relaxed max-w-xs sm:max-w-sm mx-auto">
            Your report card for{' '}
            <span className="font-semibold text-gray-700 dark:text-slate-300">{termLabel}</span>,{' '}
            <span className="font-semibold text-blue-700 dark:text-blue-400">{selectedYear}</span>{' '}
            has been prepared but not yet released by the school.
          </p>
          <p className="text-[10px] sm:text-xs text-gray-400 dark:text-slate-500 mt-3">
            Please check back later or contact your school.
          </p>
        </div>
      )}

      {!hasReport && !reportNotPublished && (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-gray-200 dark:border-slate-800 shadow-sm py-12 sm:py-16 px-4 sm:px-6 text-center transition-colors">
          <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-gray-100 dark:bg-slate-800 flex items-center justify-center mx-auto mb-4 border border-gray-200 dark:border-slate-700">
            <FileX className="h-8 w-8 sm:h-10 sm:w-10 text-gray-400 dark:text-slate-500" />
          </div>
          <h2 className="text-base sm:text-lg font-bold text-gray-800 dark:text-slate-100 mb-2">
            No Report Card Available
          </h2>
          <p className="text-xs sm:text-sm text-gray-500 dark:text-slate-400 leading-relaxed max-w-xs sm:max-w-sm mx-auto">
            No approved report card found for{' '}
            <span className="font-semibold text-gray-700 dark:text-slate-300">{fullName}</span>{' '}
            for{' '}
            <span className="font-semibold text-blue-700 dark:text-blue-400">{termLabel}</span>,{' '}
            <span className="font-semibold text-blue-700 dark:text-blue-400">{selectedYear}</span>.
          </p>
          <p className="text-[10px] sm:text-xs text-gray-400 dark:text-slate-500 mt-3">
            Try a different term / session, or contact your school.
          </p>
        </div>
      )}

      {/* ══ REPORT CARD ═══════════════════════════════════════════════════════ */}
      {hasReport && (
        <div ref={printRef} className="print-card bg-white dark:bg-slate-900 transition-colors">
          <div className="
            w-full
            border border-gray-200 dark:border-slate-800
            sm:border-2 sm:border-blue-900 dark:sm:border-blue-800
            rounded-lg sm:rounded-none
            p-2.5 sm:p-4 md:p-5
            print:p-2.5 print:border-2 print:border-blue-900 print:rounded-none print:bg-white
          ">

            {/* ── SCHOOL HEADER ── */}
            <div className="border-b-2 border-blue-900 dark:border-blue-800 pb-2 mb-3 print:pb-1.5 print:mb-2 print:border-blue-900">
              <div className="flex flex-col sm:flex-row items-center sm:items-start gap-2 sm:gap-3 print:flex-row print:gap-3">

                <div className="
                  w-14 h-14 sm:w-18 sm:h-18 shrink-0
                  flex items-center justify-center
                  border-2 border-blue-900 dark:border-blue-800 rounded bg-blue-50 dark:bg-blue-950/30
                  print:border-blue-900 print:bg-blue-50
                ">
                  {school.logo_url ? (
                    <img
                      src={school.logo_url} alt="School logo"
                      className="w-10 h-10 sm:w-14 sm:h-14 object-contain"
                    />
                  ) : (
                    <School className="h-6 w-6 sm:h-10 sm:w-10 text-blue-900 dark:text-blue-400 print-text-black" />
                  )}
                </div>

                <div className="flex-1 text-center w-full min-w-0">
                  <h1 className="
                    text-xs sm:text-base md:text-lg lg:text-xl
                    font-bold uppercase text-blue-900 dark:text-blue-400 tracking-wide leading-tight
                    print-text-black
                  ">
                    {school.name}
                  </h1>
                  <p className="text-[9px] sm:text-[10px] md:text-xs text-gray-700 dark:text-slate-300 mt-0.5 leading-snug px-1 print-text-black">
                    {school.address}
                  </p>

                  <div className="flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-2 mt-0.5">
                    <span className="text-[9px] sm:text-[10px] text-gray-600 dark:text-slate-400 flex items-center gap-0.5 print-text-black">
                      <Mail className="h-2.5 w-2.5 shrink-0" />
                      <span className="break-all">{school.email}</span>
                    </span>
                    <span className="hidden sm:inline text-gray-400 dark:text-slate-600 text-[9px]">|</span>
                    <span className="text-[9px] sm:text-[10px] text-gray-600 dark:text-slate-400 flex items-center gap-0.5 print-text-black">
                      <Phone className="h-2.5 w-2.5 shrink-0" />
                      {school.phone}
                    </span>
                  </div>

                  <p className="text-[9px] sm:text-[10px] italic text-amber-700 dark:text-amber-500 mt-0.5 font-medium print-text-black">
                    "{school.motto}"
                  </p>

                  <div className="mt-1 pt-1 border-t border-blue-200 dark:border-blue-900/50 print:border-blue-200">
                    <h2 className="font-bold text-[10px] sm:text-xs md:text-sm text-blue-900 dark:text-blue-400 leading-tight print-text-black">
                      {termLabel} Student's Performance Report
                    </h2>
                    <p className="text-[9px] sm:text-[10px] font-semibold text-gray-700 dark:text-slate-300 mt-0.5 print-text-black">
                      Academic Session: {selectedYear}
                    </p>
                  </div>
                </div>

                <div className="
                  hidden sm:block
                  w-20 h-24 sm:w-20 sm:h-24 md:w-24 md:h-28
                  border-2 border-blue-900 dark:border-blue-800 rounded overflow-hidden
                  shrink-0 bg-gray-50 dark:bg-slate-800
                  print:border-blue-900 print:bg-gray-50
                ">
                  {student.photo_url ? (
                    <img src={student.photo_url} alt="Student" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-gray-400 dark:text-slate-500">
                      <User className="h-8 w-8 sm:h-10 sm:w-10" />
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* ── STUDENT INFO GRID (USES HISTORICAL REPORT CARD CLASS) ── */}
            <div className="
              grid grid-cols-1 sm:grid-cols-2
              gap-x-4 gap-y-0
              text-[9px] sm:text-[11px] md:text-xs
              mb-3 print:mb-2
              print:grid-cols-2
            ">
              {([
                ['Name', fullName],
                ['Admission No', displayAdmissionNo],
                ['Class', displayClass],
                ['Term', termLabel],
                ['Session', selectedYear],
              ] as [string, string][]).map(([label, value]) => (
                <div key={label} className="flex items-baseline gap-1 py-0.5 border-b border-gray-100 dark:border-slate-800 sm:border-0 print:border-b print:border-gray-100">
                  <span className="font-bold text-gray-600 dark:text-slate-400 shrink-0 w-20 sm:w-28 md:w-32 print-text-black">{label}:</span>
                  <span className="font-medium text-gray-900 dark:text-slate-100 break-words print-text-black">{value}</span>
                </div>
              ))}
              <div className="flex items-baseline gap-1 py-0.5 border-b border-gray-100 dark:border-slate-800 sm:border-0 print:border-b print:border-gray-100">
                <span className="font-bold text-gray-600 dark:text-slate-400 shrink-0 w-20 sm:w-28 md:w-32 print-text-black">Next Term:</span>
                <span className="flex items-center gap-1 font-medium text-gray-900 dark:text-slate-100 print-text-black">
                  <Calendar className="h-2.5 w-2.5 sm:h-3 sm:w-3 text-blue-600 dark:text-blue-400 shrink-0 print-text-black" />
                  <span className="break-words text-[9px] sm:text-[11px]">{fmtNextTerm}</span>
                </span>
              </div>
            </div>

            {/* ── MAIN BODY ── */}
            <div className="
              flex flex-col
              md:grid md:grid-cols-[2.2fr_1.2fr]
              gap-2 sm:gap-3
              print:grid print:grid-cols-[2.2fr_1.2fr] print:gap-2
            ">

              {/* ── LEFT COLUMN ── */}
              <div className="min-w-0 space-y-2 sm:space-y-3 print:space-y-2">

                {/* Scores table */}
                <div className="border-2 border-blue-900 dark:border-blue-800 rounded-sm overflow-hidden print:border-blue-900">
                  <div className="overflow-x-auto -webkit-overflow-scrolling-touch">
                    <table className="
                      w-full border-collapse
                      text-[8px] sm:text-[10px] md:text-[11px]
                      table-fixed
                      min-w-[320px] sm:min-w-[420px]
                      print:min-w-0 print:text-[9px]
                    ">
                      <thead className="bg-blue-700 dark:bg-blue-900 text-white print:bg-blue-700">
                        <tr>
                          <th className="border border-blue-500 dark:border-blue-700 px-1 sm:px-1.5 py-1 text-left w-[32%] print-text-black">
                            Subject
                          </th>
                          <th className="border border-blue-500 dark:border-blue-700 px-0.5 sm:px-1 py-1 text-center w-[10%] print-text-black">
                            CA
                          </th>
                          <th className="border border-blue-500 dark:border-blue-700 px-0.5 sm:px-1 py-1 text-center w-[11%] print-text-black">
                            Exam
                          </th>
                          <th className="border border-blue-500 dark:border-blue-700 px-0.5 sm:px-1 py-1 text-center w-[11%] print-text-black">
                            Total
                          </th>
                          <th className="border border-blue-500 dark:border-blue-700 px-0.5 sm:px-1 py-1 text-center w-[12%] print-text-black">
                            Grade
                          </th>
                          <th className="border border-blue-500 dark:border-blue-700 px-1 sm:px-1.5 py-1 text-left w-[24%] print-text-black">
                            Remark
                          </th>
                        </tr>
                      </thead>
                      <tbody className="bg-white dark:bg-slate-900">
                        {subjects.map((s, i) => (
                          <tr key={s.subject} className={i % 2 === 0 ? 'bg-white dark:bg-slate-900' : 'bg-gray-50 dark:bg-slate-800/50 print:bg-gray-50'}>
                            <td className="border border-gray-300 dark:border-slate-700 px-1 sm:px-1.5 py-0.5 font-medium break-words leading-tight text-slate-800 dark:text-slate-200 print-text-black">
                              {s.subject}
                            </td>
                            <td className="border border-gray-300 dark:border-slate-700 text-center font-mono py-0.5 text-slate-800 dark:text-slate-200 print-text-black">{s.ca}</td>
                            <td className="border border-gray-300 dark:border-slate-700 text-center font-mono py-0.5 text-slate-800 dark:text-slate-200 print-text-black">
                              {s.exam_obj + s.exam_theory}
                            </td>
                            <td className="border border-gray-300 dark:border-slate-700 text-center font-bold font-mono py-0.5 text-slate-900 dark:text-white print-text-black">
                              {s.total}
                            </td>
                            <td className="border border-gray-300 dark:border-slate-700 text-center py-0.5">
                              <span className={getSubjectGradeStyle(s.grade)}>{s.grade}</span>
                            </td>
                            <td className="border border-gray-300 dark:border-slate-700 px-1 sm:px-1.5 py-0.5 text-[7px] sm:text-[9px] leading-tight text-slate-600 dark:text-slate-300 print-text-black">
                              {s.remark}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot className="bg-blue-50 dark:bg-blue-950/30 font-bold print:bg-blue-50">
                        <tr>
                          <td
                            colSpan={3}
                            className="border border-gray-300 dark:border-slate-700 px-1 sm:px-1.5 py-1 text-right text-[8px] sm:text-[10px] text-slate-800 dark:text-slate-200 print-text-black"
                          >
                            TOTAL / AVERAGE:
                          </td>
                          <td className="border border-gray-300 dark:border-slate-700 text-center py-1 text-[8px] sm:text-[10px] text-slate-900 dark:text-white print-text-black">
                            {totalScore}
                          </td>
                          <td className="border border-gray-300 dark:border-slate-700 text-center py-1">
                            <span className={cn(
                              'px-1 py-0.5 rounded text-[8px] sm:text-[9px] font-bold',
                              getOverallGradeColor(overallGrade)
                            )}>
                              {overallGrade}
                            </span>
                          </td>
                          <td className="border border-gray-300 dark:border-slate-700 text-center py-1 text-[8px] sm:text-[10px] text-slate-900 dark:text-white print-text-black">
                            {fmtAvg}%
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>

                {/* Teacher remark */}
                <div className="border border-gray-300 dark:border-slate-700 rounded-sm overflow-hidden bg-white dark:bg-slate-900 print:border-gray-300">
                  <div className="bg-purple-600 dark:bg-purple-800 text-white px-2 py-1 text-[9px] sm:text-[10px] font-bold flex items-center gap-1 print:bg-purple-600 print-text-black">
                    <Sparkles className="h-3 w-3 shrink-0" />
                    CLASS TEACHER'S REMARK
                  </div>
                  <div className="p-2 sm:p-2.5 text-[9px] sm:text-[10px] italic leading-relaxed bg-purple-50 dark:bg-purple-950/20 text-slate-800 dark:text-slate-200 break-words print:bg-purple-50 print-text-black">
                    {teacherComment || '—'}
                  </div>
                  <div className="px-2 pb-1 pt-0.5 text-[8px] sm:text-[9px] text-gray-500 dark:text-slate-400 border-t border-purple-200 dark:border-purple-900/50 print:border-purple-200 print-text-black">
                    Signed: {classTeacher}
                  </div>
                </div>

                {/* Principal remark */}
                <div className="border border-gray-300 dark:border-slate-700 rounded-sm overflow-hidden bg-white dark:bg-slate-900 print:border-gray-300">
                  <div className="bg-blue-600 dark:bg-blue-800 text-white px-2 py-1 text-[9px] sm:text-[10px] font-bold flex items-center gap-1 print:bg-blue-600 print-text-black">
                    <Award className="h-3 w-3 shrink-0" />
                    PRINCIPAL'S REMARK
                  </div>
                  <div className="p-2 sm:p-2.5 text-[9px] sm:text-[10px] italic leading-relaxed text-slate-800 dark:text-slate-200 break-words print-text-black">
                    {principalComment || '—'}
                  </div>
                </div>

                {/* Grade scale */}
                <div className="hidden md:block print:block">
                  <GradeScale />
                </div>
              </div>

              {/* ── RIGHT COLUMN ── */}
              <div className="space-y-2 sm:space-y-3 print:space-y-2">

                {/* Performance summary */}
                <div className="border-2 border-blue-900 dark:border-blue-800 rounded-sm overflow-hidden bg-white dark:bg-slate-900 print:border-blue-900">
                  <div className="bg-blue-700 dark:bg-blue-900 text-white text-[9px] sm:text-[10px] font-bold px-2 py-1 uppercase print:bg-blue-700 print-text-black">
                    Performance Summary
                  </div>
                  <div className="p-2 sm:p-2.5 text-[9px] sm:text-[10px] space-y-1 print:p-1.5 text-slate-800 dark:text-slate-200">
                    <div className="flex justify-between">
                      <span className="text-gray-600 dark:text-slate-400 print-text-black">Total Score</span>
                      <span className="font-bold print-text-black">{totalScore}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600 dark:text-slate-400 print-text-black">Average</span>
                      <span className="font-bold print-text-black">{fmtAvg}%</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600 dark:text-slate-400 print-text-black">Grade</span>
                      <span className={cn(getOverallGradeTextColor(overallGrade), "print-text-black")}>
                        {overallGrade} – {getOverallGradeRemark(overallGrade)}
                      </span>
                    </div>
                    {bestSubject && (
                      <div className="flex justify-between text-emerald-700 dark:text-emerald-400 pt-1 border-t border-gray-200 dark:border-slate-800 print:border-gray-200 print-text-black">
                        <span className="flex items-center gap-1 font-medium print-text-black">
                          <TrendingUp className="h-3 w-3 shrink-0 print-text-black" /> Best
                        </span>
                        <span className="font-bold text-right text-[8px] sm:text-[9px] break-words ml-1 max-w-[120px] print-text-black">
                          {bestSubject.subject} ({bestSubject.total})
                        </span>
                      </div>
                    )}
                    {showImprove && worstSubject && (
                      <div className="flex justify-between text-red-600 dark:text-red-400 print-text-black">
                        <span className="flex items-center gap-1 font-medium print-text-black">
                          <TrendingDown className="h-3 w-3 shrink-0 print-text-black" /> Improve
                        </span>
                        <span className="font-bold text-right text-[8px] sm:text-[9px] break-words ml-1 max-w-[120px] print-text-black">
                          {worstSubject.subject} ({worstSubject.total})
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Affective + Psychomotor */}
                <div className="grid grid-cols-2 md:grid-cols-1 gap-2 print:grid-cols-1 print:gap-1.5">

                  {/* Affective domain */}
                  <div className="border-2 border-blue-900 dark:border-blue-800 rounded-sm overflow-hidden bg-white dark:bg-slate-900 print:border-blue-900">
                    <div className="bg-blue-700 dark:bg-blue-900 text-white text-[8px] sm:text-[9px] font-bold px-2 py-1 uppercase print:bg-blue-700 print-text-black">
                      Affective Domain
                    </div>
                    <div className="p-1 sm:p-1.5 print:p-1">
                      <table className="w-full border-collapse text-[7px] sm:text-[9px]">
                        <tbody>
                          {ratings.behavior.map(item => (
                            <tr key={item.name} className="border-b border-gray-100 dark:border-slate-800 last:border-0 print:border-gray-100">
                              <td className="py-0.5 pr-1 font-medium text-gray-700 dark:text-slate-300 print-text-black">{item.name}</td>
                              <td className="py-0.5 text-right font-bold text-blue-700 dark:text-blue-400 w-5 print-text-black">{item.rating}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Psychomotor */}
                  <div className="border-2 border-blue-900 dark:border-blue-800 rounded-sm overflow-hidden bg-white dark:bg-slate-900 print:border-blue-900">
                    <div className="bg-blue-700 dark:bg-blue-900 text-white text-[8px] sm:text-[9px] font-bold px-2 py-1 uppercase print:bg-blue-700 print-text-black">
                      Psychomotor
                    </div>
                    <div className="p-1 sm:p-1.5 print:p-1">
                      <table className="w-full border-collapse text-[7px] sm:text-[9px]">
                        <tbody>
                          {ratings.skills.map(item => (
                            <tr key={item.name} className="border-b border-gray-100 dark:border-slate-800 last:border-0 print:border-gray-100">
                              <td className="py-0.5 pr-1 font-medium text-gray-700 dark:text-slate-300 print-text-black">{item.name}</td>
                              <td className="py-0.5 text-right font-bold text-green-700 dark:text-emerald-400 w-5 print-text-black">{item.rating}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>

                {/* Rating key */}
                <div className="border-2 border-blue-900 dark:border-blue-800 rounded-sm overflow-hidden bg-white dark:bg-slate-900 print:border-blue-900">
                  <div className="bg-blue-700 dark:bg-blue-900 text-white text-[8px] sm:text-[9px] font-bold px-2 py-1 uppercase print:bg-blue-700 print-text-black">
                    Key To Ratings
                  </div>
                  <div className="p-2 text-[8px] sm:text-[9px] grid grid-cols-2 sm:grid-cols-3 md:grid-cols-1 gap-0.5 text-gray-700 dark:text-slate-300 print:grid-cols-1 print:p-1.5 print-text-black">
                    {['5 – Excellent', '4 – Very Good', '3 – Good', '2 – Fair', '1 – Poor'].map(r => (
                      <div key={r} className="font-medium">{r}</div>
                    ))}
                  </div>
                </div>

                {/* Grade scale */}
                <div className="block md:hidden print:hidden">
                  <GradeScale />
                </div>
              </div>
            </div>

            {/* ── FOOTER ── */}
            <div className="
              border-t-2 border-blue-900 dark:border-blue-800
              mt-3 sm:mt-4 pt-1 sm:pt-1.5
              text-center
              text-[7px] sm:text-[9px] text-gray-500 dark:text-slate-500
              print:border-blue-900 print:mt-2 print:pt-1 print-text-black
            ">
              Powered by Vincollins Portal | {school.motto}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}