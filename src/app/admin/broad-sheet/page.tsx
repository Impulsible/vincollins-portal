// app/admin/broad-sheet/page.tsx - COMPLETE WITH SS1/SS2/SS3 STREAM ISOLATION, SENIOR CRS FIX & DARK MODE
'use client'

import { useState, useEffect, useMemo, useCallback, useRef } from 'react'
import { supabase } from '@/lib/supabase'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { toast } from 'sonner'
import { motion, AnimatePresence } from 'framer-motion'
import { useRouter } from 'next/navigation'
import {
  Loader2, RefreshCw, Printer, Search, X, FileSpreadsheet,
  Users, FileDown, Sparkles, FileText, CheckCircle2,
  AlertCircle, Eye, Shield, Bell, Zap,
  TrendingUp, ChevronLeft, Send,
  Settings2, BookOpen, AlertTriangle, CheckCircle,
} from 'lucide-react'
import { cn } from '@/lib/utils'

// ── Constants ─────────────────────────────────────────────────────────────────
const JSS_MIN_SUBJECTS = 16
const SS_MIN_SUBJECTS = 9

const SUBJECT_DISPLAY_NAMES: Record<string, string> = {
  'Cultural and Creative Arts': 'CCA',
  'Physical and Health Education': 'PHE',
  'English Studies': 'English',
  'English Language': 'English',
  'Basic Technology': 'Basic Tech',
  'Information Technology': 'Info Tech',
  'Agricultural Science': 'Agric',
  'Home Economics': 'Home Econ',
  'Security Education': 'Security',
  'Financial Accounting': 'Finance',
  'Literature in English': 'Literature',
  'Business Studies': 'Business',
  'Social Studies': 'Social',
  'Civic Education': 'Civic',
  'Christian Religious Studies': 'CRS',
  'Christian Religious Knowledge': 'CRS',
  'Christian Religion Studies': 'CRS',
  'CRK': 'CRS',
  'CRS': 'CRS',
}

const SUBJECT_ORDER: Record<string, number> = {
  'English Language': 1, 'English Studies': 1, 'Mathematics': 2,
  'Physics': 3, 'Chemistry': 4, 'Further Mathematics': 5, 'Basic Science': 6,
  'Biology': 7, 'Agricultural Science': 8, 'Basic Technology': 9,
  'Economics': 10, 'Geography': 11, 'Social Studies': 12, 'Civic Education': 13,
  'Government': 14, 'History': 15, 'Commerce': 16, 'Financial Accounting': 17,
  'Business Studies': 18, 'Literature in English': 19, 
  'Christian Religious Studies': 20, 'Christian Religious Knowledge': 20, 'CRS': 20, 'CRK': 20,
  'Cultural and Creative Arts': 21, 'Music': 22, 'Yoruba': 23, 'French': 24,
  'Data Processing': 25, 'Information Technology': 26, 'Home Economics': 27,
  'Physical and Health Education': 28, 'Security Education': 29,
}

// ── Normalization Helpers ─────────────────────────────────────────────────────
export const isEnglish = (s?: string | null): boolean => {
  if (!s) return false
  const l = s.trim().toLowerCase()
  if (l.includes('literature')) return false
  return l === 'english' || l === 'english language' || l === 'english studies' || l.startsWith('english')
}

export const isCRS = (s?: string | null): boolean => {
  if (!s) return false
  const l = s.trim().toLowerCase()
  if (l.includes('islam') || l.includes('irs') || l.includes('irk')) return false
  const clean = l.replace(/[^a-z]/g, '')
  return (
    clean === 'crs' ||
    clean === 'crk' ||
    clean === 'crsk' ||
    clean.includes('crs') ||
    clean.includes('crk') ||
    clean.includes('christian') ||
    clean.includes('religiousstud') ||
    clean.includes('religiousknow') ||
    l.includes('christian') ||
    l.includes('religious studies') ||
    l.includes('religious knowledge') ||
    l.includes('rel studies') ||
    l.includes('rel. studies') ||
    l === 'crs' ||
    l === 'crk' ||
    l === 'c.r.s' ||
    l === 'c.r.k' ||
    l === 'c.r.s.' ||
    l === 'c.r.k.'
  )
}

export const isLiterature = (s?: string | null): boolean => {
  if (!s) return false
  const l = s.trim().toLowerCase()
  return l.includes('literature') || l === 'lit in eng' || l === 'lit in english' || l === 'literature in english'
}

export const isPHE = (s?: string | null): boolean => {
  if (!s) return false
  const l = s.trim().toLowerCase()
  return l === 'phe' || l === 'physical and health education' || l === 'physical education'
}

export const isCCA = (s?: string | null): boolean => {
  if (!s) return false
  const l = s.trim().toLowerCase()
  return l === 'cca' || l === 'cultural and creative arts' || l === 'creative arts'
}

export const isAgric = (s?: string | null): boolean => {
  if (!s) return false
  const l = s.trim().toLowerCase()
  return l === 'agric' || l === 'agriculture' || l === 'agricultural science' || l === 'agric science'
}

export const isICT = (s?: string | null): boolean => {
  if (!s) return false
  const l = s.trim().toLowerCase()
  return l === 'ict' || l === 'information technology' || l === 'info tech' || l === 'computer studies' || l === 'data processing'
}

export const getScoreForSubject = (
  subjectMap: Record<string, SubjectScore>,
  targetSubject: string
): SubjectScore | undefined => {
  if (!subjectMap || !targetSubject) return undefined
  // 1. Direct match
  if (subjectMap[targetSubject]) return subjectMap[targetSubject]
  // 2. Case-insensitive / trimmed match
  const trimmedTarget = targetSubject.trim().toLowerCase()
  for (const [key, val] of Object.entries(subjectMap)) {
    if (key.trim().toLowerCase() === trimmedTarget) return val
  }
  // 3. CRS / CRK Equivalence (Senior Arts & Junior)
  if (isCRS(targetSubject)) {
    for (const [key, val] of Object.entries(subjectMap)) {
      if (isCRS(key)) return val
    }
  }
  // 4. English Equivalence (excluding Literature)
  if (isEnglish(targetSubject)) {
    for (const [key, val] of Object.entries(subjectMap)) {
      if (isEnglish(key)) return val
    }
  }
  // 5. Literature in English
  if (isLiterature(targetSubject)) {
    for (const [key, val] of Object.entries(subjectMap)) {
      if (isLiterature(key)) return val
    }
  }
  // 6. PHE Equivalence
  if (isPHE(targetSubject)) {
    for (const [key, val] of Object.entries(subjectMap)) {
      if (isPHE(key)) return val
    }
  }
  // 7. CCA Equivalence
  if (isCCA(targetSubject)) {
    for (const [key, val] of Object.entries(subjectMap)) {
      if (isCCA(key)) return val
    }
  }
  // 8. Agric Equivalence
  if (isAgric(targetSubject)) {
    for (const [key, val] of Object.entries(subjectMap)) {
      if (isAgric(key)) return val
    }
  }
  // 9. ICT Equivalence
  if (isICT(targetSubject)) {
    for (const [key, val] of Object.entries(subjectMap)) {
      if (isICT(key)) return val
    }
  }
  return undefined
}

const sortSubjectsByOrder = (subjects: string[]) =>
  [...subjects].sort((a, b) => (SUBJECT_ORDER[a] || 999) - (SUBJECT_ORDER[b] || 999))

// ── Year and Department Identification Helpers ────────────────────────────────
export const getYearLevel = (str?: string | null): 'ss1' | 'ss2' | 'ss3' | 'jss1' | 'jss2' | 'jss3' | null => {
  if (!str) return null
  const s = str.trim().toLowerCase()
  if (/\b(jss|js)\s*1\b/i.test(s) || /jss1|js1/i.test(s)) return 'jss1'
  if (/\b(jss|js)\s*2\b/i.test(s) || /jss2|js2/i.test(s)) return 'jss2'
  if (/\b(jss|js)\s*3\b/i.test(s) || /jss3|js3/i.test(s)) return 'jss3'
  if (/\b(sss|ss)\s*1\b/i.test(s) || /sss1|ss1/i.test(s)) return 'ss1'
  if (/\b(sss|ss)\s*2\b/i.test(s) || /sss2|ss2/i.test(s)) return 'ss2'
  if (/\b(sss|ss)\s*3\b/i.test(s) || /sss3|ss3/i.test(s)) return 'ss3'
  return null
}

export const getStudentDepartment = (
  cls?: string | null,
  dept?: string | null
): 'Arts' | 'Science' | 'Commercial' | null => {
  const combined = `${dept || ''} ${cls || ''}`.toLowerCase()
  if (combined.includes('art') || combined.includes('humanities')) return 'Arts'
  if (combined.includes('sci')) return 'Science'
  if (combined.includes('comm') || combined.includes('business')) return 'Commercial'
  return null
}

export const resolveStudentDept = (
  studentClass?: string | null,
  studentDept?: string | null,
  currentSelectedClass?: string
): string => {
  const d = getStudentDepartment(studentClass, studentDept)
  if (d) return d

  const selDept = getStudentDepartment(currentSelectedClass, '')
  if (selDept) return selDept

  const year = getYearLevel(studentClass || currentSelectedClass)
  if (year && (year === 'jss1' || year === 'jss2' || year === 'jss3')) return 'Junior'
  return 'General'
}

/**
 * Strict class matcher:
 * - When targetClass is "SS1", matches ALL SS1 students (Science, Arts, Commercial).
 * - When targetClass is "SS1 Science", matches ONLY SS1 Science students.
 * - When targetClass is "SS1 Arts", matches ONLY SS1 Arts students.
 * - When targetClass is "SS1 Commercial", matches ONLY SS1 Commercial students.
 * - Identical logic applies to SS2 and SS3 and JSS classes.
 */
export const studentMatchesClass = (
  student: { class?: string | null; department?: string | null },
  targetClass: string
): boolean => {
  if (!targetClass) return true
  const rawClass = (student.class || '').trim()
  const rawDept = (student.department || '').trim()

  const targetYear = getYearLevel(targetClass)
  const studentYear = getYearLevel(rawClass)

  if (targetYear) {
    if (studentYear && studentYear !== targetYear) {
      return false
    }
    if (!studentYear) {
      return false
    }

    const targetDept = getStudentDepartment(targetClass, '')
    if (targetDept) {
      const studentDept = getStudentDepartment(rawClass, rawDept)
      return studentDept === targetDept
    }

    return true
  }

  return rawClass.toLowerCase() === targetClass.toLowerCase()
}

const extractYear = (className: string): string => {
  if (!className) return ''
  const n = className.trim().toUpperCase()
  if (n.startsWith('JSS 1') || n === 'JSS1') return 'JSS 1'
  if (n.startsWith('JSS 2') || n === 'JSS2') return 'JSS 2'
  if (n.startsWith('JSS 3') || n === 'JSS3') return 'JSS 3'
  if (n.includes('SS1') || n.includes('SSS 1') || n.includes('SSS1') || n.startsWith('SS 1')) return 'SS1'
  if (n.includes('SS2') || n.includes('SSS 2') || n.includes('SSS2') || n.startsWith('SS 2')) return 'SS2'
  if (n.includes('SS3') || n.includes('SSS 3') || n.includes('SSS3') || n.startsWith('SS 3')) return 'SS3'
  return className
}

const getDisplaySubjectName = (subject: string): string => SUBJECT_DISPLAY_NAMES[subject] || subject

const JSS_SUBJECTS = [
  'English Studies', 'Mathematics', 'Basic Science', 'Basic Technology',
  'Social Studies', 'Civic Education', 'Business Studies', 'Information Technology',
  'Agricultural Science', 'Home Economics', 'Physical and Health Education', 'Christian Religious Studies',
  'French', 'Yoruba', 'Cultural and Creative Arts', 'Music', 'Security Education', 'History',
]

const SS_SUBJECTS_SCIENCE = [
  'English Language', 'Mathematics', 'Biology', 'Chemistry', 'Physics', 
  'Further Mathematics', 'Agricultural Science', 'Data Processing', 'Civic Education', 'Economics'
]

const SS_SUBJECTS_ARTS = [
  'English Language', 'Mathematics', 'Literature in English', 'Government', 
  'Christian Religious Studies', 'Economics', 'Data Processing', 'Agricultural Science', 
  'Civic Education', 'Biology'
]

const SS_SUBJECTS_COMMERCIAL = [
  'English Language', 'Mathematics', 'Economics', 'Commerce', 
  'Financial Accounting', 'Government', 'Civic Education', 'Data Processing', 
  'Geography', 'Literature in English', 'Christian Religious Studies'
]

const getSubjectsForStudent = (cls: string, dept?: string | null) => {
  if (!cls) return sortSubjectsByOrder(SS_SUBJECTS_SCIENCE)
  const year = extractYear(cls)
  if (year.startsWith('JSS')) return sortSubjectsByOrder(JSS_SUBJECTS)
  
  const combined = `${dept || ''} ${cls || ''}`.toLowerCase()
  if (combined.includes('art') || combined.includes('humanities')) return sortSubjectsByOrder(SS_SUBJECTS_ARTS)
  if (combined.includes('comm') || combined.includes('business')) return sortSubjectsByOrder(SS_SUBJECTS_COMMERCIAL)
  if (combined.includes('sci')) return sortSubjectsByOrder(SS_SUBJECTS_SCIENCE)
  
  return sortSubjectsByOrder(Array.from(new Set([...SS_SUBJECTS_SCIENCE, ...SS_SUBJECTS_ARTS, ...SS_SUBJECTS_COMMERCIAL])))
}

const getAllSubjectsForClass = (cls: string) => {
  if (!cls) return sortSubjectsByOrder(SS_SUBJECTS_SCIENCE)
  const year = extractYear(cls)
  if (year.startsWith('JSS')) return sortSubjectsByOrder(JSS_SUBJECTS)
  if (year.startsWith('SS')) {
    const c = cls.toLowerCase()
    if (c.includes('art') || c.includes('humanities')) return sortSubjectsByOrder(SS_SUBJECTS_ARTS)
    if (c.includes('comm') || c.includes('business')) return sortSubjectsByOrder(SS_SUBJECTS_COMMERCIAL)
    if (c.includes('sci')) return sortSubjectsByOrder(SS_SUBJECTS_SCIENCE)
    return sortSubjectsByOrder(Array.from(new Set([...SS_SUBJECTS_SCIENCE, ...SS_SUBJECTS_ARTS, ...SS_SUBJECTS_COMMERCIAL])))
  }
  return sortSubjectsByOrder(SS_SUBJECTS_SCIENCE)
}

// ── Grading ───────────────────────────────────────────────────────────────────
const getSubjectGrade = (s: number) => s >= 75 ? 'A1' : s >= 70 ? 'B2' : s >= 65 ? 'B3' : s >= 60 ? 'C4' : s >= 55 ? 'C5' : s >= 50 ? 'C6' : s >= 45 ? 'D7' : s >= 40 ? 'E8' : 'F9'
const getOverallGrade = (p: number) => p >= 80 ? 'A' : p >= 70 ? 'B' : p >= 60 ? 'C' : p >= 50 ? 'P' : 'F'
const getSubjectGradeRemark = (g: string) => ({ A1: 'Excellent', B2: 'Very Good', B3: 'Good', C4: 'Credit', C5: 'Credit', C6: 'Credit', D7: 'Pass', E8: 'Pass', F9: 'Fail' }[g] || '')

const gradeChipClass = (g: string) => ({
  A1: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400', 
  B2: 'bg-blue-100 text-blue-700 dark:bg-blue-950/40 dark:text-blue-400', 
  B3: 'bg-blue-100 text-blue-700 dark:bg-blue-950/40 dark:text-blue-400',
  C4: 'bg-cyan-100 text-cyan-700 dark:bg-cyan-950/40 dark:text-cyan-400', 
  C5: 'bg-cyan-100 text-cyan-700 dark:bg-cyan-950/40 dark:text-cyan-400', 
  C6: 'bg-cyan-100 text-cyan-700 dark:bg-cyan-950/40 dark:text-cyan-400',
  D7: 'bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400', 
  E8: 'bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400', 
  F9: 'bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-400',
}[g] || 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300')

const overallChipClass = (g: string) => ({
  A: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400', 
  B: 'bg-blue-100 text-blue-700 dark:bg-blue-950/40 dark:text-blue-400', 
  C: 'bg-cyan-100 text-cyan-700 dark:bg-cyan-950/40 dark:text-cyan-400', 
  P: 'bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400', 
  F: 'bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-400',
}[g] || 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300')

const extractFirstName = (name: string): string => {
  if (!name) return 'Student'
  const parts = name.trim().split(/\s+/)
  let firstName = parts[0] || 'Student'
  firstName = firstName.charAt(0).toUpperCase() + firstName.slice(1).toLowerCase()
  return firstName
}

// ── AI Comments ───────────────────────────────────────────────────────────────
const generateAIComments = async (firstName: string, avg: number, subjects: any[], cls: string, gender: string) => {
  try {
    const res = await fetch('/api/generate-comments', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ studentName: firstName, averageScore: avg, subjects: subjects.map(s => ({ name: s.name, score: s.total })), className: cls, gender }),
    })
    if (res.ok) return await res.json()
  } catch { }
  return null
}

const getFallbackTeacherComment = (firstName: string, avg: number, best: string, bestScore: number, worst: string, worstScore: number, gender: string) => {
  const he = gender === 'female' ? 'She' : 'He', his = gender === 'female' ? 'her' : 'his'
  if (avg >= 90) return `Outstanding performance, ${firstName}! Scoring ${bestScore}% in ${best} is remarkable.`
  if (avg >= 80) return `Excellent work, ${firstName}! ${his} performance in ${best} shows strong understanding.`
  if (avg >= 70) return `Good effort, ${firstName}! ${his} performance in ${best} (${bestScore}%) was solid.`
  if (avg >= 60) return `Fair performance, ${firstName}. ${he} did well in ${best} (${bestScore}%).`
  if (avg >= 50) return `${firstName}, this was a close one. ${his} performance in ${best} helped.`
  return `${firstName}, unfortunately ${he} struggled this term. Please see your teacher.`
}

const getFallbackPrincipalComment = (avg: number, firstName: string, gender: string) => {
  const he = gender === 'female' ? 'She' : 'He'
  if (avg >= 80) return `Excellent performance. ${he} is promoted with honors.`
  if (avg >= 70) return `Good performance. Promoted to next class.`
  if (avg >= 60) return `Satisfactory performance. Promoted.`
  if (avg >= 50) return `Passed. Work harder next term. Promoted conditionally.`
  return `Failed. Needs to repeat class.`
}

// ── Types ─────────────────────────────────────────────────────────────────────
interface SubjectScore { 
  subject: string; 
  ca1: number; 
  ca2: number; 
  exam_obj: number; 
  exam_theory: number; 
  total: number; 
  grade: string; 
  status: string; 
  teacher_name: string 
}

interface StudentRecord { 
  id: string; 
  name: string; 
  admission_number: string; 
  vin_id: string; 
  class: string; 
  department: string | null; 
  subjectMap: Record<string, SubjectScore>; 
  totalScore: number; 
  averageScore: number; 
  grade: string; 
  completedSubjects: number; 
  totalSubjects: number; 
  expectedSubjects: string[]; 
  hasAllSubjects: boolean; 
  meetsMinimum: boolean; 
  allSubmitted: boolean; 
  reportCardStatus?: string | null; 
  reportCardId?: string | null; 
  photo_url?: string | null 
}

const LOAD_TIMEOUT = 10000
const AUTO_REFRESH_INTERVAL = 30000

const TERMS = [
  { value: 'first', label: 'First Term' }, 
  { value: 'second', label: 'Second Term' }, 
  { value: 'third', label: 'Third Term' }
]

const DEPARTMENTS = [
  { value: 'all', label: 'All Departments' }, 
  { value: 'Arts', label: 'Arts' }, 
  { value: 'Science', label: 'Science' }, 
  { value: 'Commercial', label: 'Commercial' }
]

const ALL_CLASSES = [
  'JSS 1', 'JSS 2', 'JSS 3', 
  'SS1', 'SS1 Science', 'SS1 Arts', 'SS1 Commercial', 
  'SS2', 'SS2 Science', 'SS2 Arts', 'SS2 Commercial', 
  'SS3', 'SS3 Science', 'SS3 Arts', 'SS3 Commercial'
]

const getTermLabel = (t: string) => TERMS.find(x => x.value === t)?.label || 'Third Term'

// ── Stat Card Component ───────────────────────────────────────────────────────
function StatCard({ label, value, accent, icon: Icon, sub }: { label: string; value: string | number; accent: string; icon: React.ElementType; sub?: string }) {
  return (
    <Card className="relative overflow-hidden border border-slate-200 dark:border-slate-800 shadow-sm bg-white dark:bg-slate-900">
      <div className={cn('absolute inset-y-0 left-0 w-1 rounded-l-lg', accent)} />
      <CardContent className="p-4 pl-5">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wide">{label}</p>
            <p className="text-2xl font-bold text-slate-800 dark:text-white mt-0.5">{value}</p>
            {sub && <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">{sub}</p>}
          </div>
          <div className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800">
            <Icon className={cn('h-4 w-4', accent.replace('bg-', 'text-'))} />
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

function ReportStatusChip({ status }: { status?: string | null }) {
  if (status === 'published') return <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400 px-2 py-0.5 rounded-full"><CheckCircle2 className="h-2.5 w-2.5" />Published</span>
  if (status === 'generated') return <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400 px-2 py-0.5 rounded-full"><FileText className="h-2.5 w-2.5" />Generated</span>
  if (status === 'approved') return <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400 px-2 py-0.5 rounded-full"><CheckCircle className="h-2.5 w-2.5" />Approved</span>
  return <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400 px-2 py-0.5 rounded-full">None</span>
}

export default function BroadSheetPage() {
  const router = useRouter()
  const [isMounted, setIsMounted] = useState(false)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [publishing, setPublishing] = useState(false)
  const [regenerating, setRegenerating] = useState(false)
  const [students, setStudents] = useState<StudentRecord[]>([])
  const [expectedSubjects, setExpectedSubjects] = useState<string[]>(sortSubjectsByOrder(SS_SUBJECTS_SCIENCE))
  const [selectedClass, setSelectedClass] = useState('SS1')
  const [selectedTerm, setSelectedTerm] = useState('')
  const [selectedYear, setSelectedYear] = useState('')
  const [selectedDepartment, setSelectedDepartment] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [profile, setProfile] = useState<any>(null)
  const [genProgress, setGenProgress] = useState({ current: 0, total: 0 })
  const [newScoreAlert, setNewScoreAlert] = useState<string | null>(null)
  const [autoRefreshEnabled, setAutoRefreshEnabled] = useState(true)
  const [isLoadingTerm, setIsLoadingTerm] = useState(true)
  
  const [currentTerm, setCurrentTerm] = useState('')
  const [currentSession, setCurrentSession] = useState('')
  const autoRefreshTimerRef = useRef<NodeJS.Timeout>()
  const isRefreshingRef = useRef(false)

  useEffect(() => { setIsMounted(true) }, [])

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
        setCurrentSession('2024/2025')
        setIsLoadingTerm(false)
        return
      }
      if (settings) {
        const term = settings.current_term || 'third'
        const session = settings.current_session || '2024/2025'
        setCurrentTerm(term)
        setCurrentSession(session)
        if (!selectedTerm) setSelectedTerm(term)
        if (!selectedYear) setSelectedYear(session)
      }
    } catch {
      setCurrentTerm('third')
      setCurrentSession('2024/2025')
    } finally {
      setIsLoadingTerm(false)
    }
  }, [selectedTerm, selectedYear])

  useEffect(() => {
    fetchCurrentTerm()
  }, [fetchCurrentTerm])

  useEffect(() => {
    const init = async () => {
      try {
        const timeout = setTimeout(() => { setLoading(false); setLoadError(true) }, LOAD_TIMEOUT)
        const { data: { session } } = await supabase.auth.getSession()
        clearTimeout(timeout)
        if (!session) { setLoading(false); return }
        const { data: pd } = await supabase.from('profiles').select('*').eq('id', session.user.id).single()
        if (pd) setProfile(pd)
        
        if (ALL_CLASSES.length > 0 && !selectedClass) {
          setSelectedClass(ALL_CLASSES[0])
          setExpectedSubjects(getAllSubjectsForClass(ALL_CLASSES[0]))
        }
        setLoading(false)
      } catch { 
        setLoading(false)
        setLoadError(true)
      }
    }
    init()
  }, [])

  useEffect(() => {
    if (selectedClass) {
      setExpectedSubjects(getAllSubjectsForClass(selectedClass))
    }
  }, [selectedClass])

  // Synchronize department when class selection changes
  const handleClassChange = (newClass: string) => {
    setSelectedClass(newClass)
    const dept = getStudentDepartment(newClass, '')
    if (dept) {
      setSelectedDepartment(dept)
    } else {
      setSelectedDepartment('all')
    }
  }

  const loadBroadSheet = useCallback(async () => {
    if (!selectedClass || !selectedTerm || !selectedYear || isLoadingTerm) return
    setLoading(true)
    setLoadError(false)
    
    try {
      const targetYear = getYearLevel(selectedClass)
      
      let query = supabase.from('profiles')
        .select('id, full_name, display_name, admission_number, vin_id, class, department, gender, photo_url, first_name')
        .eq('role', 'student')
        .eq('is_active', true)
        .order('display_name')
        .limit(1000)
      
      // Query database with strict year boundary
      if (targetYear === 'ss1') {
        query = query.or('class.ilike.%SS1%,class.ilike.%SS 1%,class.ilike.%SSS1%,class.ilike.%SSS 1%')
      } else if (targetYear === 'ss2') {
        query = query.or('class.ilike.%SS2%,class.ilike.%SS 2%,class.ilike.%SSS2%,class.ilike.%SSS 2%')
      } else if (targetYear === 'ss3') {
        query = query.or('class.ilike.%SS3%,class.ilike.%SS 3%,class.ilike.%SSS3%,class.ilike.%SSS 3%')
      } else if (targetYear === 'jss1') {
        query = query.or('class.ilike.%JSS1%,class.ilike.%JSS 1%,class.ilike.%JS1%,class.ilike.%JS 1%')
      } else if (targetYear === 'jss2') {
        query = query.or('class.ilike.%JSS2%,class.ilike.%JSS 2%,class.ilike.%JS2%,class.ilike.%JS 2%')
      } else if (targetYear === 'jss3') {
        query = query.or('class.ilike.%JSS3%,class.ilike.%JSS 3%,class.ilike.%JS3%,class.ilike.%JS 3%')
      } else {
        query = query.eq('class', selectedClass)
      }
      
      const { data: rawStudents, error: studentError } = await query
      if (studentError) throw studentError
      
      // Strict client-side filter:
      // If "SS1", includes all SS1 students.
      // If "SS1 Science", includes ONLY SS1 Science students, and so on.
      const classStudents = (rawStudents || []).filter(student => 
        studentMatchesClass(student, selectedClass)
      )
      
      if (!classStudents || classStudents.length === 0) {
        setStudents([])
        setLoading(false)
        return
      }
      
      const studentIds = classStudents.map(s => s.id)
      
      // Fetch scores flexible by term and session
      const termVariants = [
        selectedTerm,
        selectedTerm.toLowerCase(),
        getTermLabel(selectedTerm),
        getTermLabel(selectedTerm).toLowerCase(),
        selectedTerm === 'first' ? 'First Term' : selectedTerm === 'second' ? 'Second Term' : 'Third Term',
      ]
      const sessionVariants = [
        selectedYear,
        selectedYear.replace('/', '-'),
        selectedYear.replace('-', '/'),
      ]
      
      const { data: allScores, error: scoreError } = await supabase
        .from('ca_scores')
        .select('*')
        .in('student_id', studentIds)
        .limit(5000)
      
      if (scoreError) console.error('Score fetch error:', scoreError)
      
      const filteredScores = (allScores || []).filter(s => {
        const t = (s.term || s.term_name || '').toString().toLowerCase().trim()
        const matchTerm = termVariants.some(tv => tv.toLowerCase().trim() === t || t.includes(tv.toLowerCase().trim()))
        
        const y = (s.academic_year || s.session || s.session_year || '').toString().trim()
        const matchYear = sessionVariants.some(sv => sv === y || y.includes(sv.split('/')[0]))
        
        return matchTerm && matchYear
      })

      const { data: existingReportCards } = await supabase
        .from('report_cards')
        .select('student_id, status, id')
        .in('student_id', studentIds)
      
      const reportCardStatusMap: Record<string, string> = {}
      const reportCardIdMap: Record<string, string> = {}
      ;(existingReportCards || []).forEach(rc => {
        reportCardStatusMap[rc.student_id] = rc.status
        reportCardIdMap[rc.student_id] = rc.id
      })

      const records: StudentRecord[] = classStudents.map(student => {
        const studentDept = resolveStudentDept(student.class, student.department, selectedClass)
        const subjects = getSubjectsForStudent(student.class || selectedClass, studentDept)
        const scores = filteredScores.filter(s => s.student_id === student.id)
        
        const subjectMap: Record<string, SubjectScore> = {}
        
        scores.forEach(score => {
          if (!score) return
          const rawSub = (score.subject || score.subject_name || score.subject_title || score.subjects?.name || '').trim()
          if (!rawSub) return
          const ca1 = Number(score.ca1_score ?? score.ca1 ?? score.first_test ?? 0)
          const ca2 = Number(score.ca2_score ?? score.ca2 ?? score.second_test ?? 0)
          let examTotal = Number(score.exam_score ?? 0)
          if (examTotal === 0) {
            const objScore = Number(score.exam_objective_score ?? 0)
            const theoryScore = Number(score.exam_theory_score ?? 0)
            examTotal = objScore + theoryScore
          }
          
          const total = (score.total_score !== undefined && score.total_score !== null && score.total_score !== 0)
            ? Number(score.total_score)
            : (ca1 + ca2 + examTotal)
          
          const scoreObj: SubjectScore = {
            subject: rawSub,
            ca1,
            ca2,
            exam_obj: Number(score.exam_objective_score ?? 0),
            exam_theory: Number(score.exam_theory_score ?? 0),
            total,
            grade: getSubjectGrade(Math.round(total)),
            status: score.status || 'approved',
            teacher_name: score.teacher_name || ''
          }
          
          // Direct indexing
          subjectMap[rawSub] = scoreObj
          subjectMap[rawSub.toLowerCase()] = scoreObj
          
          // Senior & Junior CRS / CRK aliasing
          if (isCRS(rawSub)) {
            subjectMap['Christian Religious Studies'] = scoreObj
            subjectMap['Christian Religious Knowledge'] = scoreObj
            subjectMap['Christian Religion Studies'] = scoreObj
            subjectMap['CRS'] = scoreObj
            subjectMap['CRK'] = scoreObj
            subjectMap['C.R.S'] = scoreObj
            subjectMap['C.R.K'] = scoreObj
            subjectMap['C.R.S.'] = scoreObj
            subjectMap['C.R.K.'] = scoreObj
          }
          // English
          if (isEnglish(rawSub)) {
            subjectMap['English Language'] = scoreObj
            subjectMap['English Studies'] = scoreObj
            subjectMap['English'] = scoreObj
          }
          // Literature in English
          if (isLiterature(rawSub)) {
            subjectMap['Literature in English'] = scoreObj
            subjectMap['Literature'] = scoreObj
          }
          // PHE
          if (isPHE(rawSub)) {
            subjectMap['Physical and Health Education'] = scoreObj
            subjectMap['PHE'] = scoreObj
          }
          // CCA
          if (isCCA(rawSub)) {
            subjectMap['Cultural and Creative Arts'] = scoreObj
            subjectMap['CCA'] = scoreObj
          }
          // Agric
          if (isAgric(rawSub)) {
            subjectMap['Agricultural Science'] = scoreObj
            subjectMap['Agric'] = scoreObj
          }
          // ICT
          if (isICT(rawSub)) {
            subjectMap['Information Technology'] = scoreObj
            subjectMap['Info Tech'] = scoreObj
            subjectMap['Data Processing'] = scoreObj
            subjectMap['Computer Studies'] = scoreObj
          }
        })
        
        const completedSubjects = subjects.filter(sub => getScoreForSubject(subjectMap, sub) !== undefined).length
        const totalScore = subjects.reduce((sum, sub) => {
          const sc = getScoreForSubject(subjectMap, sub)
          return sum + (sc ? sc.total : 0)
        }, 0)
        const averageScore = completedSubjects > 0 ? Math.round(totalScore / completedSubjects) : 0
        
        const hasAllSubjects = subjects.every(sub => getScoreForSubject(subjectMap, sub) !== undefined)
        const minRequired = extractYear(selectedClass).startsWith('JSS') ? JSS_MIN_SUBJECTS : SS_MIN_SUBJECTS
        const meetsMinimum = completedSubjects >= minRequired
        
        return {
          id: student.id,
          name: student.display_name || student.full_name || 'Student',
          admission_number: student.admission_number || '—',
          vin_id: student.vin_id || '—',
          class: student.class || selectedClass,
          department: studentDept,
          subjectMap,
          totalScore,
          averageScore,
          grade: completedSubjects > 0 ? getOverallGrade(averageScore) : '—',
          completedSubjects,
          totalSubjects: subjects.length,
          expectedSubjects: subjects,
          hasAllSubjects,
          meetsMinimum,
          allSubmitted: meetsMinimum,
          reportCardStatus: reportCardStatusMap[student.id] || null,
          reportCardId: reportCardIdMap[student.id] || null,
          photo_url: student.photo_url || null
        }
      })
      
      const filteredRecords = selectedDepartment !== 'all' && !getStudentDepartment(selectedClass, '')
        ? records.filter(s => (s.department || '').toLowerCase().includes(selectedDepartment.toLowerCase()))
        : records
        
      setStudents(filteredRecords)
    } catch (error) {
      console.error('Error loading broad sheet:', error)
      toast.error('Failed to load broad sheet')
      setLoadError(true)
    } finally {
      setLoading(false)
    }
  }, [selectedClass, selectedTerm, selectedYear, selectedDepartment, isLoadingTerm])

  useEffect(() => {
    if (isMounted && !isLoadingTerm && selectedClass && selectedTerm && selectedYear) {
      loadBroadSheet()
    }
  }, [selectedClass, selectedTerm, selectedYear, isMounted, isLoadingTerm, loadBroadSheet])

  useEffect(() => {
    if (!autoRefreshEnabled || loading || students.length === 0 || isLoadingTerm) return
    if (autoRefreshTimerRef.current) clearInterval(autoRefreshTimerRef.current)
    autoRefreshTimerRef.current = setInterval(async () => {
      if (isRefreshingRef.current) return
      isRefreshingRef.current = true
      try { await loadBroadSheet() } catch { } finally { isRefreshingRef.current = false }
    }, AUTO_REFRESH_INTERVAL)
    return () => { if (autoRefreshTimerRef.current) clearInterval(autoRefreshTimerRef.current) }
  }, [autoRefreshEnabled, selectedClass, selectedTerm, selectedYear, loading, students.length, isLoadingTerm, loadBroadSheet])

  useEffect(() => {
    if (!selectedClass || !selectedTerm || !selectedYear || isLoadingTerm) return
    const ch = supabase.channel('broadsheet-scores')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'ca_scores' },
        async (payload) => {
          if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
            const sub = payload.new?.subject || payload.new?.subject_name
            setNewScoreAlert(`${getDisplaySubjectName(sub || 'Subject')} scores have been updated`)
            toast.info(`${getDisplaySubjectName(sub || 'Subject')} scores updated`, { duration: 3000 })
            await loadBroadSheet()
          }
        }).subscribe()
    return () => { supabase.removeChannel(ch) }
  }, [selectedClass, selectedTerm, selectedYear, isLoadingTerm, loadBroadSheet])

  useEffect(() => {
    if (newScoreAlert) { const t = setTimeout(() => setNewScoreAlert(null), 5000); return () => clearTimeout(t) }
  }, [newScoreAlert])

  const handleGenerateReportCards = async () => {
    const ready = students.filter(s => s.meetsMinimum && s.allSubmitted)
    if (ready.length === 0) {
      toast.warning(`No students meet the minimum subject requirement.`)
      return
    }
    setGenerating(true)
    setGenProgress({ current: 0, total: ready.length })
    let successCount = 0
    let errorCount = 0
    try {
      for (const student of ready) {
        try {
          const formattedSubjects = student.expectedSubjects.map(sub => {
            const score = getScoreForSubject(student.subjectMap, sub)
            if (!score) return null
            return {
              name: sub,
              ca: score.ca1 + score.ca2,
              exam: score.exam_obj + score.exam_theory,
              total: score.total,
              grade: score.grade,
              remark: getSubjectGradeRemark(score.grade)
            }
          }).filter(Boolean)
          
          const allAverages = students.map(s => s.averageScore).filter(s => s > 0)
          const sortedAverages = [...allAverages].sort((a, b) => b - a)
          const position = sortedAverages.findIndex(avg => avg === student.averageScore) + 1
          
          const sortedByScore = [...formattedSubjects].sort((a, b) => (b?.total || 0) - (a?.total || 0))
          const best = sortedByScore[0]
          const worst = sortedByScore[sortedByScore.length - 1]
          
          const { data: profileData } = await supabase
            .from('profiles')
            .select('gender, first_name, full_name, display_name')
            .eq('id', student.id)
            .single()
          
          const gender = profileData?.gender || 'male'
          let firstName = ''
          if (profileData?.first_name && profileData.first_name.trim() !== '') firstName = profileData.first_name
          else if (profileData?.display_name) firstName = extractFirstName(profileData.display_name)
          else if (profileData?.full_name) firstName = extractFirstName(profileData.full_name)
          else firstName = extractFirstName(student.name)
          
          firstName = firstName.charAt(0).toUpperCase() + firstName.slice(1).toLowerCase()
          let teacherComment = ''
          let principalComment = ''
          
          try {
            const aiResponse = await generateAIComments(firstName, student.averageScore, formattedSubjects, selectedClass, gender)
            if (aiResponse) {
              teacherComment = aiResponse.teacher_comment || getFallbackTeacherComment(firstName, student.averageScore, best?.name || '', best?.total || 0, worst?.name || '', worst?.total || 0, gender)
              principalComment = aiResponse.principal_comment || getFallbackPrincipalComment(student.averageScore, firstName, gender)
            } else {
              teacherComment = getFallbackTeacherComment(firstName, student.averageScore, best?.name || '', best?.total || 0, worst?.name || '', worst?.total || 0, gender)
              principalComment = getFallbackPrincipalComment(student.averageScore, firstName, gender)
            }
          } catch {
            teacherComment = getFallbackTeacherComment(firstName, student.averageScore, best?.name || '', best?.total || 0, worst?.name || '', worst?.total || 0, gender)
            principalComment = getFallbackPrincipalComment(student.averageScore, firstName, gender)
          }

          const { data: existingCards } = await supabase
            .from('report_cards')
            .select('id')
            .eq('student_id', student.id)
            .eq('term', selectedTerm)
            .eq('academic_year', selectedYear)
          if (existingCards && existingCards.length > 0) {
            const { error: deleteError } = await supabase
              .from('report_cards')
              .delete()
              .eq('student_id', student.id)
              .eq('term', selectedTerm)
              .eq('academic_year', selectedYear)
            if (deleteError) { errorCount++; continue }
          }

          const reportCardData = {
            student_id: student.id,
            student_name: student.name || 'Student',
            student_display_name: student.name || 'Student',
            student_vin: student.vin_id || 'N/A',
            student_admission_number: student.admission_number || 'N/A',
            term: selectedTerm,
            academic_year: selectedYear,
            class: student.class || selectedClass,
            class_teacher: profile?.full_name || 'Class Teacher',
            principal_name: 'Principal',
            school_name: 'VINCOLLINS COLLEGE',
            total_score: student.totalScore || 0,
            average_score: student.averageScore || 0,
            class_highest: allAverages.length > 0 ? Math.max(...allAverages) : 0,
            class_lowest: allAverages.length > 0 ? Math.min(...allAverages) : 0,
            class_average: allAverages.length > 0 ? Math.round(allAverages.reduce((a, b) => a + b, 0) / allAverages.length) : 0,
            position: position || 0,
            total_students: students.length || 1,
            subjects_data: formattedSubjects,
            teacher_comments: teacherComment,
            principal_comments: principalComment,
            status: 'generated',
            generated_by: profile?.id || null,
            generated_at: new Date().toISOString(),
            session_year: selectedYear,
            submitted_at: new Date().toISOString(),
            published_at: null
          }

          const { error: insertError } = await supabase.from('report_cards').insert(reportCardData).select()
          if (insertError) { errorCount++ } else {
            successCount++
            setGenProgress({ current: successCount, total: ready.length })
          }
        } catch { errorCount++ }
      }
      if (successCount > 0) { toast.success(`Generated ${successCount} report cards successfully!`); await loadBroadSheet() }
      if (errorCount > 0) toast.warning(`${errorCount} report cards failed to generate.`)
    } catch {
      toast.error('Failed to generate report cards')
    } finally {
      setGenerating(false)
      setGenProgress({ current: 0, total: 0 })
    }
  }

  const handleRegenerateComments = async () => {
    const ready = students.filter(s => s.meetsMinimum && s.allSubmitted && s.reportCardId)
    if (ready.length === 0) { toast.warning('No students with existing report cards found.'); return }
    
    setRegenerating(true)
    setGenProgress({ current: 0, total: ready.length })
    let successCount = 0
    let errorCount = 0
    
    try {
      for (const student of ready) {
        try {
          const { data: profileData } = await supabase.from('profiles').select('gender, first_name, display_name, full_name').eq('id', student.id).single()
          const gender = profileData?.gender || 'male'
          
          let firstName = ''
          if (profileData?.first_name && profileData.first_name.trim() !== '') firstName = profileData.first_name
          else if (profileData?.display_name) firstName = extractFirstName(profileData.display_name)
          else if (profileData?.full_name) firstName = extractFirstName(profileData.full_name)
          else firstName = extractFirstName(student.name)
          
          firstName = firstName.charAt(0).toUpperCase() + firstName.slice(1).toLowerCase()
          
          const formattedSubjects = student.expectedSubjects.map(sub => {
            const score = getScoreForSubject(student.subjectMap, sub)
            if (!score) return null
            return { name: sub, ca: score.ca1 + score.ca2, exam: score.exam_obj + score.exam_theory, total: score.total, grade: score.grade, remark: getSubjectGradeRemark(score.grade) }
          }).filter(Boolean)
          
          const sortedByScore = [...formattedSubjects].sort((a, b) => (b?.total || 0) - (a?.total || 0))
          const best = sortedByScore[0]
          const worst = sortedByScore[sortedByScore.length - 1]
          
          let teacherComment = ''
          let principalComment = ''
          
          try {
            const aiResponse = await generateAIComments(firstName, student.averageScore, formattedSubjects, selectedClass, gender)
            if (aiResponse) {
              teacherComment = aiResponse.teacher_comment || getFallbackTeacherComment(firstName, student.averageScore, best?.name || '', best?.total || 0, worst?.name || '', worst?.total || 0, gender)
              principalComment = aiResponse.principal_comment || getFallbackPrincipalComment(student.averageScore, firstName, gender)
            } else {
              teacherComment = getFallbackTeacherComment(firstName, student.averageScore, best?.name || '', best?.total || 0, worst?.name || '', worst?.total || 0, gender)
              principalComment = getFallbackPrincipalComment(student.averageScore, firstName, gender)
            }
          } catch {
            teacherComment = getFallbackTeacherComment(firstName, student.averageScore, best?.name || '', best?.total || 0, worst?.name || '', worst?.total || 0, gender)
            principalComment = getFallbackPrincipalComment(student.averageScore, firstName, gender)
          }
          
          const { error: updateError } = await supabase.from('report_cards').update({ teacher_comments: teacherComment, principal_comments: principalComment }).eq('id', student.reportCardId)
          if (updateError) throw updateError
          
          successCount++
          setGenProgress({ current: successCount, total: ready.length })
        } catch { errorCount++ }
      }
      
      if (successCount > 0) { toast.success(`Regenerated comments for ${successCount} students!`); await loadBroadSheet() }
      if (errorCount > 0) toast.warning(`${errorCount} students failed to regenerate.`)
    } catch {
      toast.error('Failed to regenerate comments')
    } finally {
      setRegenerating(false)
      setGenProgress({ current: 0, total: 0 })
    }
  }

  const handlePublishReportCards = async () => {
    const gen = students.filter(s => s.meetsMinimum && s.reportCardStatus === 'generated')
    if (gen.length === 0) { toast.warning('No generated report cards to publish.'); return }
    
    setPublishing(true)
    try {
      const { error } = await supabase.from('report_cards').update({ status: 'published', published_at: new Date().toISOString() }).in('student_id', gen.map(s => s.id)).eq('term', selectedTerm).eq('academic_year', selectedYear).eq('status', 'generated')
      if (error) throw error
      toast.success(`Published ${gen.length} report cards! Students can now view them.`)
      await loadBroadSheet()
    } catch {
      toast.error('Failed to publish report cards')
    } finally {
      setPublishing(false)
    }
  }

  const handleUnpublishReportCards = async () => {
    const pub = students.filter(s => s.reportCardStatus === 'published')
    if (pub.length === 0) { toast.warning('No published report cards.'); return }
    
    setPublishing(true)
    try {
      const { error } = await supabase.from('report_cards').update({ status: 'generated', published_at: null }).in('student_id', pub.map(s => s.id)).eq('term', selectedTerm).eq('academic_year', selectedYear).eq('status', 'published')
      if (error) throw error
      toast.success(`Unpublished ${pub.length} report cards.`)
      await loadBroadSheet()
    } catch {
      toast.error('Failed to unpublish')
    } finally {
      setPublishing(false)
    }
  }

  const handleExportCSV = () => {
    if (!students.length) { toast.error('No data to export'); return }
    const headers = ['Student Name', 'Department', 'Admission No', ...expectedSubjects.map(getDisplaySubjectName), 'Total', 'Average', 'Grade', 'Report Status']
    const rows = students.map(s => [
      `"${s.name}"`, 
      `"${s.department || '—'}"`, 
      `"${s.admission_number}"`, 
      ...expectedSubjects.map(sub => { 
        const sc = getScoreForSubject(s.subjectMap, sub)
        return sc ? `"${sc.total} (${sc.grade})"` : '"—"' 
      }), 
      s.totalScore, 
      `"${s.averageScore}%"`, 
      `"${s.grade}"`, 
      `"${s.reportCardStatus || 'None'}"`
    ])
    const csv = [headers.map(h => `"${h}"`).join(','), ...rows.map(r => r.join(','))].join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `BroadSheet_${selectedClass.replace(/\s+/g, '_')}_${selectedTerm}_${selectedYear.replace(/[\/\\]/g, '_')}.csv`
    a.click()
    URL.revokeObjectURL(url)
    toast.success('Exported successfully!')
  }

  const handleViewReportCard = async (student: StudentRecord) => {
    if (student.reportCardId) { router.push(`/admin/report-cards/${student.reportCardId}/view`); return }
    try {
      const { data: reportCard, error } = await supabase.from('report_cards').select('id').eq('student_id', student.id).eq('term', selectedTerm).eq('academic_year', selectedYear).maybeSingle()
      if (error) throw error
      if (reportCard) { router.push(`/admin/report-cards/${reportCard.id}/view`) }
      else {
        toast.info('No report card generated for this student yet.')
        router.push(`/admin/report-cards/view?student=${student.id}&term=${selectedTerm}&year=${selectedYear}`)
      }
    } catch {
      toast.error('Failed to load report card')
      router.push(`/admin/report-cards/view?student=${student.id}&term=${selectedTerm}&year=${selectedYear}`)
    }
  }

  const stats = useMemo(() => {
    const ready = students.filter(s => s.meetsMinimum && s.allSubmitted)
    const generated = students.filter(s => s.reportCardStatus === 'generated')
    const published = students.filter(s => s.reportCardStatus === 'published')
    const approved = students.filter(s => s.reportCardStatus === 'approved')
    const avgs = ready.map(s => s.averageScore).filter(a => a > 0)
    return {
      total: students.length, complete: students.filter(s => s.hasAllSubjects).length,
      readyForReport: ready.length, generated: generated.length, published: published.length, approved: approved.length,
      incomplete: students.filter(s => !s.meetsMinimum).length,
      classAvg: avgs.length ? Math.round(avgs.reduce((a, b) => a + b, 0) / avgs.length) : 0,
      topScore: ready.length ? Math.max(...ready.map(s => s.totalScore)) : 0,
      minRequired: selectedClass?.toUpperCase().startsWith('JSS') ? JSS_MIN_SUBJECTS : SS_MIN_SUBJECTS,
      deptBreakdown: students.reduce((acc, s) => { const d = s.department || 'Unknown'; acc[d] = (acc[d] || 0) + 1; return acc }, {} as Record<string, number>),
    }
  }, [students, selectedClass])

  const displayedStudents = useMemo(() => {
    if (!searchQuery) return students
    const q = searchQuery.toLowerCase()
    return students.filter(s => s.name.toLowerCase().includes(q) || s.admission_number.toLowerCase().includes(q) || s.vin_id.toLowerCase().includes(q))
  }, [students, searchQuery])

  const minRequired = selectedClass?.toUpperCase().startsWith('JSS') ? JSS_MIN_SUBJECTS : SS_MIN_SUBJECTS
  
  const availableSessions = useMemo(() => {
    if (!currentSession) return ['2024/2025']
    const year = parseInt(currentSession.split('/')[0]) || 2024
    return [`${year - 1}/${year}`, `${year}/${year + 1}`, `${year + 1}/${year + 2}`]
  }, [currentSession])

  if (!isMounted || isLoadingTerm || (loading && students.length === 0 && !loadError)) {
    return (
      <div className="flex items-center justify-center min-h-[60vh] bg-slate-50 dark:bg-slate-950 transition-colors duration-300">
        <div className="text-center space-y-3">
          <div className="inline-flex p-4 rounded-2xl bg-emerald-100 dark:bg-emerald-900/30 mb-2">
            <FileSpreadsheet className="h-10 w-10 text-emerald-600 dark:text-emerald-400" />
          </div>
          <Loader2 className="h-6 w-6 animate-spin text-emerald-600 dark:text-emerald-400 mx-auto" />
          <p className="text-sm text-slate-500 dark:text-slate-400">{isLoadingTerm ? 'Loading term settings…' : 'Loading broad sheet…'}</p>
        </div>
      </div>
    )
  }

  if (loadError && students.length === 0) {
    return (
      <div className="flex items-center justify-center min-h-[60vh] bg-slate-50 dark:bg-slate-950 transition-colors duration-300">
        <div className="text-center space-y-3">
          <div className="inline-flex p-4 rounded-2xl bg-red-100 dark:bg-red-900/30">
            <AlertCircle className="h-10 w-10 text-red-500 dark:text-red-400" />
          </div>
          <p className="text-base font-semibold text-slate-700 dark:text-slate-200">Failed to load broad sheet</p>
          <Button onClick={() => { setLoadError(false); setLoading(true); loadBroadSheet() }} className="bg-emerald-600 hover:bg-emerald-700 text-white gap-2">
            <RefreshCw className="h-4 w-4" /> Retry
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="w-full max-w-full overflow-x-hidden bg-slate-50 dark:bg-slate-950 min-h-screen print:bg-white transition-colors duration-300">
      <div className="px-3 sm:px-5 lg:px-6 py-4 sm:py-6 space-y-4 max-w-[1800px] mx-auto">
        <AnimatePresence>
          {newScoreAlert && (
            <motion.div initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }}
              className="no-print flex items-center justify-between gap-3 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-xl px-4 py-3">
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
                <span className="text-sm font-medium text-emerald-700 dark:text-emerald-300">{newScoreAlert}</span>
              </div>
              <Button size="sm" variant="ghost" onClick={() => { setNewScoreAlert(null); loadBroadSheet() }}
                className="h-7 text-xs text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/30 flex-shrink-0">
                Refresh <RefreshCw className="h-3 w-3 ml-1" />
              </Button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Top Header */}
        <div className="no-print flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div>
            <button onClick={() => router.back()} className="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 mb-2 transition-colors">
              <ChevronLeft className="h-3.5 w-3.5" /> Back
            </button>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-800 dark:text-white flex items-center gap-2">
              <FileSpreadsheet className="h-6 w-6 text-emerald-600 dark:text-emerald-400" />
              Broad Sheet
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              Class performance overview · {isMounted ? selectedClass : ''} · {isMounted ? getTermLabel(selectedTerm) : ''} · {isMounted ? selectedYear : ''}
              <span className="ml-2 text-emerald-600 dark:text-emerald-400 text-xs font-medium">
                (Current term: {getTermLabel(currentTerm)})
              </span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="outline"
              onClick={() => { const p = new URLSearchParams({ class: selectedClass, term: selectedTerm, year: selectedYear }); router.push(`/admin/report-cards?${p}`) }}
              className="h-8 text-xs gap-1.5 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300">
              <FileText className="h-3.5 w-3.5" /> Report Cards
            </Button>
            <Button size="sm" variant={autoRefreshEnabled ? 'default' : 'outline'}
              onClick={() => setAutoRefreshEnabled(!autoRefreshEnabled)}
              className={cn('h-8 text-xs gap-1.5', autoRefreshEnabled ? 'bg-emerald-600 hover:bg-emerald-700 border-emerald-600 text-white' : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300')}>
              <Zap className="h-3.5 w-3.5" /> {autoRefreshEnabled ? 'Live ON' : 'Live OFF'}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => { setLoadError(false); loadBroadSheet() }} disabled={loading}
              className="h-8 text-xs gap-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200">
              <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} /> Refresh
            </Button>
            <Button size="sm" variant="ghost" onClick={handleExportCSV} className="h-8 text-xs gap-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200">
              <FileDown className="h-3.5 w-3.5" /> CSV
            </Button>
            <Button size="sm" variant="ghost" onClick={() => window.print()} className="h-8 text-xs gap-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200">
              <Printer className="h-3.5 w-3.5" /> Print
            </Button>
          </div>
        </div>

        {/* Analytics Top Cards */}
        <div className="no-print grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <StatCard label="Total Students" value={stats.total} icon={Users} accent="bg-slate-500" />
          <StatCard label="Ready for Report" value={stats.readyForReport} icon={CheckCircle2} accent="bg-emerald-500" sub={`min ${minRequired} subjects`} />
          <StatCard label="Incomplete" value={stats.incomplete} icon={AlertTriangle} accent="bg-amber-500" />
          <StatCard label="Class Average" value={`${stats.classAvg}%`} icon={TrendingUp} accent="bg-blue-500" />
          <StatCard label="Generated" value={stats.generated} icon={FileText} accent="bg-violet-500" sub="not yet visible" />
          <StatCard label="Published" value={stats.published} icon={Send} accent="bg-teal-500" sub="visible to students" />
        </div>

        {/* Filters and Actions Card */}
        <Card className="no-print border border-slate-200 dark:border-slate-800 shadow-sm bg-white dark:bg-slate-900">
          <CardHeader className="pb-4 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-md bg-slate-100 dark:bg-slate-800">
                <Settings2 className="h-4 w-4 text-slate-600 dark:text-slate-400" />
              </div>
              <CardTitle className="text-sm font-semibold text-slate-800 dark:text-white">Filters & Actions</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="pt-4 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3">
              {[
                { label: 'Class', value: selectedClass, onChange: handleClassChange, items: ALL_CLASSES.map(c => ({ value: c, label: c })) },
                { label: 'Term', value: selectedTerm, onChange: setSelectedTerm, items: TERMS.map(t => ({ value: t.value, label: t.label + (t.value === currentTerm ? ' (current)' : '') })) },
                { label: 'Session', value: selectedYear, onChange: setSelectedYear, items: availableSessions.map(y => ({ value: y, label: y + (y === currentSession ? ' (current)' : '') })) },
                { label: 'Department', value: selectedDepartment, onChange: setSelectedDepartment, items: DEPARTMENTS.map(d => ({ value: d.value, label: d.label })) },
              ].map(({ label, value, onChange, items }) => (
                <div key={label} className="space-y-1.5">
                  <Label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide">{label}</Label>
                  <Select value={value} onValueChange={onChange}>
                    <SelectTrigger className="h-9 text-sm bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700">
                      {items.map(i => <SelectItem key={i.value} value={i.value}>{i.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              ))}
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide">Search</Label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 dark:text-slate-500" />
                  <Input placeholder="Name, Admission No…" value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
                    className="pl-8 h-9 text-sm bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500" />
                  {searchQuery && (
                    <button onClick={() => setSearchQuery('')} className="absolute right-3 top-1/2 -translate-y-1/2">
                      <X className="h-3.5 w-3.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-100 dark:border-slate-800">
              <Button onClick={handleGenerateReportCards} disabled={generating || publishing || stats.readyForReport === 0}
                className="bg-violet-600 hover:bg-violet-700 dark:bg-violet-600 dark:hover:bg-violet-500 text-white shadow-sm gap-2 h-9">
                {generating
                  ? <><Loader2 className="h-4 w-4 animate-spin" /> Generating… {genProgress.current}/{genProgress.total}</>
                  : <><Sparkles className="h-4 w-4" /> Generate Reports <span className="ml-0.5 bg-white/20 text-white text-xs px-1.5 py-0.5 rounded-full">{stats.readyForReport}</span></>}
              </Button>
              {stats.generated > 0 && (
                <Button onClick={handlePublishReportCards} disabled={generating || publishing}
                  className="bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white shadow-sm gap-2 h-9">
                  {publishing
                    ? <><Loader2 className="h-4 w-4 animate-spin" /> Publishing…</>
                    : <><Send className="h-4 w-4" /> Publish <span className="ml-0.5 bg-white/20 text-white text-xs px-1.5 py-0.5 rounded-full">{stats.generated}</span></>}
                </Button>
              )}
              {stats.published > 0 && (
                <Button onClick={handleUnpublishReportCards} disabled={generating || publishing} variant="outline"
                  className="border-red-200 dark:border-red-900/50 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 gap-2 h-9">
                  <Shield className="h-4 w-4" /> Unpublish <span className="ml-0.5 text-xs">({stats.published})</span>
                </Button>
              )}
              <Button onClick={handleRegenerateComments} disabled={regenerating || generating || publishing}
                className="bg-purple-600 hover:bg-purple-700 dark:bg-purple-600 dark:hover:bg-purple-500 text-white shadow-sm gap-2 h-9">
                {regenerating
                  ? <><Loader2 className="h-4 w-4 animate-spin" /> Regenerating… {genProgress.current}/{genProgress.total}</>
                  : <><RefreshCw className="h-4 w-4" /> Regen Comments</>}
              </Button>
              <Button variant="ghost" size="sm" className="h-9 gap-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 ml-auto"
                onClick={() => { const p = new URLSearchParams({ class: selectedClass, term: selectedTerm, year: selectedYear, status: 'generated' }); router.push(`/admin/report-cards?${p}`) }}>
                <Eye className="h-4 w-4" /> View Report Cards
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Broadsheet Table */}
        <Card className="border border-slate-200 dark:border-slate-800 shadow-sm bg-white dark:bg-slate-900 overflow-hidden print:shadow-none">
          <div className="hidden print:block p-6 text-center border-b border-slate-200 dark:border-slate-800">
            <h1 className="text-xl font-bold text-slate-800 dark:text-white">VINCOLLINS COLLEGE</h1>
            <p className="text-base font-semibold text-slate-700 dark:text-slate-200 mt-1">Broad Sheet — {selectedClass}</p>
            <p className="text-sm text-slate-500 dark:text-slate-400">{getTermLabel(selectedTerm)} · {selectedYear}</p>
          </div>
          <div className="no-print flex items-center justify-between px-5 py-3 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-slate-500 dark:text-slate-400" />
              <span className="font-semibold text-sm text-slate-800 dark:text-white">Students</span>
              <span className="text-xs bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 px-2 py-0.5 rounded-full font-medium">
                {displayedStudents.length}
              </span>
            </div>
            {loading && (
              <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Refreshing…
              </div>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-xs min-w-[800px]">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800">
                  <th className="sticky left-0 z-20 bg-slate-50 dark:bg-slate-800 px-4 py-3 text-left font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide text-[10px] min-w-[180px]">
                    Student
                  </th>
                  <th className="px-3 py-3 text-left font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide text-[10px] min-w-[100px]">
                    Adm. No
                  </th>
                  {expectedSubjects.map(subject => (
                    <th key={subject} className="px-2 py-3 text-center font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide text-[10px] whitespace-nowrap min-w-[64px]">
                      {getDisplaySubjectName(subject)}
                    </th>
                  ))}
                  <th className="px-3 py-3 text-center font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide text-[10px] min-w-[60px]">Total</th>
                  <th className="px-3 py-3 text-center font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide text-[10px] min-w-[60px]">Avg</th>
                  <th className="px-3 py-3 text-center font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide text-[10px] min-w-[56px]">Grade</th>
                  <th className="no-print px-3 py-3 text-center font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide text-[10px] min-w-[90px]">Report</th>
                  <th className="no-print px-3 py-3 text-center font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide text-[10px] min-w-[72px]">View</th>
                </tr>
              </thead>
              <tbody>
                {displayedStudents.length === 0 ? (
                  <tr>
                    <td colSpan={expectedSubjects.length + 6} className="text-center py-16">
                      <div className="inline-flex p-4 rounded-2xl bg-slate-100 dark:bg-slate-800 mb-3">
                        <Users className="h-8 w-8 text-slate-400 dark:text-slate-500" />
                      </div>
                      <p className="text-sm font-medium text-slate-500 dark:text-slate-400">No active students found in this class</p>
                    </td>
                  </tr>
                ) : (
                  displayedStudents.map((student, idx) => {
                    const deptLabel = student.department || 'General'
                    return (
                      <tr key={student.id}
                        className={cn(
                          'border-b border-slate-100 dark:border-slate-800 transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40',
                          idx % 2 !== 0 && 'bg-slate-50/30 dark:bg-slate-800/10',
                          !student.meetsMinimum && 'bg-amber-50/40 dark:bg-amber-950/10',
                        )}>
                        <td className="sticky left-0 z-10 bg-inherit px-4 py-3">
                          <div>
                            <p className="font-semibold text-sm text-slate-800 dark:text-white leading-snug">{student.name}</p>
                            <div className="flex flex-wrap items-center gap-1 mt-1">
                              <span className="text-[10px] text-slate-400 dark:text-slate-500 font-medium">{deptLabel}</span>
                              {student.meetsMinimum && (
                                <span className="inline-flex items-center gap-0.5 text-[9px] font-semibold bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400 px-1.5 py-0.5 rounded-full">
                                  <CheckCircle2 className="h-2.5 w-2.5" /> Ready
                                </span>
                              )}
                              {!student.meetsMinimum && (
                                <span className="inline-flex items-center gap-0.5 text-[9px] font-semibold bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400 px-1.5 py-0.5 rounded-full">
                                  <AlertTriangle className="h-2.5 w-2.5" /> {student.completedSubjects}/{minRequired}
                                </span>
                              )}
                            </div>
                            <p className="text-[10px] text-slate-400 dark:text-slate-500 font-mono mt-0.5">{student.vin_id}</p>
                          </div>
                        </td>
                        <td className="px-3 py-3 font-mono text-xs text-slate-500 dark:text-slate-400">{student.admission_number}</td>
                        {expectedSubjects.map(subject => {
                          const score = getScoreForSubject(student.subjectMap, subject)
                          const isExpected = student.expectedSubjects.some(s =>
                            s === subject || 
                            (isEnglish(s) && isEnglish(subject)) || 
                            (isCRS(s) && isCRS(subject)) ||
                            (isLiterature(s) && isLiterature(subject)) ||
                            (isPHE(s) && isPHE(subject)) ||
                            (isCCA(s) && isCCA(subject)) ||
                            (isAgric(s) && isAgric(subject)) ||
                            (isICT(s) && isICT(subject))
                          )
                          return (
                            <td key={subject} className="px-2 py-3 text-center">
                              {score ? (
                                <div className="flex flex-col items-center gap-0.5">
                                  <span className="font-bold text-xs text-slate-800 dark:text-white">{score.total}</span>
                                  <span className={cn('text-[9px] font-semibold px-1.5 py-0.5 rounded-full', gradeChipClass(score.grade))}>
                                    {score.grade}
                                  </span>
                                </div>
                              ) : isExpected ? (
                                <span className="text-slate-300 dark:text-slate-600 text-xs">—</span>
                              ) : (
                                <span className="text-slate-200 dark:text-slate-700 text-[10px]">·</span>
                              )}
                            </td>
                          )
                        })}
                        <td className="px-3 py-3 text-center font-bold text-sm text-slate-800 dark:text-white">{student.totalScore || '—'}</td>
                        <td className="px-3 py-3 text-center font-semibold text-sm text-slate-700 dark:text-slate-300">{student.averageScore > 0 ? `${student.averageScore}%` : '—'}</td>
                        <td className="px-3 py-3 text-center">
                          {student.grade !== '—' ? (
                            <span className={cn('text-xs font-bold px-2 py-1 rounded-full', overallChipClass(student.grade))}>
                              {student.grade}
                            </span>
                          ) : <span className="text-slate-300 dark:text-slate-600">—</span>}
                        </td>
                        <td className="no-print px-3 py-3 text-center">
                          <ReportStatusChip status={student.reportCardStatus} />
                        </td>
                        <td className="no-print px-3 py-3 text-center">
                          <Button 
                            variant="ghost" 
                            size="sm" 
                            onClick={() => handleViewReportCard(student)}
                            className="h-7 px-2.5 text-xs text-blue-600 hover:text-blue-700 hover:bg-blue-50 dark:text-blue-400 dark:hover:text-blue-300 dark:hover:bg-blue-950/30 gap-1"
                          >
                            <Eye className="h-3 w-3" /> View
                          </Button>
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </Card>
        
        <style jsx global>{`
          @media print {
            .no-print { display: none !important; }
            body { background: white !important; }
            @page { size: landscape; margin: 0.5cm; }
            table { font-size: 8pt !important; }
            th, td { padding: 3px 5px !important; }
          }
        `}</style>
      </div>
    </div>
  )
}