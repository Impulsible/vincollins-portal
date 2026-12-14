/* eslint-disable @typescript-eslint/no-explicit-any */
"use client"

import { useState, useCallback, useEffect, useRef } from "react"
import { useRouter } from "next/navigation"
import { supabase } from "@/lib/supabase"
import { toast } from "sonner"
import type { 
  Exam, 
  StudentProfile, 
  ExamAttempt, 
  TermOption, 
  TermSession, 
  StatsState,
  SubjectStat 
} from "../types"
import { getTermLabel } from "../utils"
import { TERM_NAMES } from "../constants"

type LocalStatsState = StatsState & { pendingTheoryCount: number }

// Flexible term matcher - handles 'third' vs 'Third Term' vs '3rd Term' vs '3'
const isTermMatch = (term1?: string, term2?: string): boolean => {
  if (!term1 || !term2) return false
  const t1 = term1.toLowerCase().trim()
  const t2 = term2.toLowerCase().trim()
  if (t1 === t2) return true
  if (t1.includes('third') || t1.includes('3rd') || t1 === '3') return t2.includes('third') || t2.includes('3rd') || t2 === '3'
  if (t1.includes('second') || t1.includes('2nd') || t1 === '2') return t2.includes('second') || t2.includes('2nd') || t2 === '2'
  if (t1.includes('first') || t1.includes('1st') || t1 === '1') return t2.includes('first') || t2.includes('1st') || t2 === '1'
  return false
}

// Resilient class grade extractor (handles 'JSS 1', 'J.S.S. 1A', 'JS1', 'SSS 2', etc.)
const extractYear = (className: string): string => {
  if (!className) return ''
  const clean = className.trim().toUpperCase().replace(/[\s.]/g, '')

  if (clean.includes('JSS1') || clean.includes('JS1')) return 'JSS1'
  if (clean.includes('JSS2') || clean.includes('JS2')) return 'JSS2'
  if (clean.includes('JSS3') || clean.includes('JS3')) return 'JSS3'
  if (clean.includes('SS1') || clean.includes('SSS1')) return 'SS1'
  if (clean.includes('SS2') || clean.includes('SSS2')) return 'SS2'
  if (clean.includes('SS3') || clean.includes('SSS3')) return 'SS3'

  return className.trim()
}

// Canonical subject name normalizer to prevent duplicate phantom exams from report cards
const normalizeSubjectName = (name: string): string => {
  if (!name) return ''
  return name
    .toLowerCase()
    .trim()
    .replace(/\s*(language|studies|education|knowledge|general)\s*/gi, '')
    .replace(/[^a-z0-9]/g, '')
}

// Default subject count based on standard Nigerian curriculum (JSS = 17, SS = 10)
const getSubjectCountByClassLevel = (className: string): number => {
  if (!className) return 0
  const normalizedClass = className.trim().toUpperCase().replace(/[\s.]/g, '')
  if (normalizedClass.includes('JSS') || normalizedClass.includes('JS')) return 17
  if (normalizedClass.includes('SS') || normalizedClass.includes('SSS')) return 10
  return 0
}

/**
 * Standard 5-Point School Grade Scale:
 * 80 - 100 => A (Excellent)
 * 70 - 79  => B (Very Good)
 * 60 - 69  => C (Credit)
 * 50 - 59  => P (Pass)
 * 0  - 49  => F (Fail)
 */
export const getSchoolGrade = (p: number): string => {
  const percentage = Math.round(Number(p) || 0)
  if (percentage >= 80) return 'A'
  if (percentage >= 70) return 'B'
  if (percentage >= 60) return 'C'
  if (percentage >= 50) return 'P'
  return 'F'
}

export const getGradeColor = (grade: string): string => {
  switch (grade) {
    case 'A': return 'text-emerald-600'
    case 'B': return 'text-blue-600'
    case 'C': return 'text-indigo-600'
    case 'P': return 'text-amber-600'
    case 'F': return 'text-red-600'
    default: return 'text-gray-400'
  }
}

// Fetch current term from database
async function fetchCurrentTermFromDB(): Promise<{ term: string; session: string } | null> {
  try {
    const { data: termData, error: termError } = await supabase
      .from('terms')
      .select('term_code, session_year')
      .eq('is_current', true)
      .maybeSingle()

    if (!termError && termData) {
      return { term: termData.term_code, session: termData.session_year }
    }

    const { data: settings, error: settingsError } = await supabase
      .from('school_settings')
      .select('current_term, current_session')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()

    if (!settingsError && settings?.current_term && settings?.current_session) {
      return { term: settings.current_term, session: settings.current_session }
    }
    return null
  } catch (error) {
    console.error('Error fetching current term:', error)
    return null
  }
}

export function useExamsData(router: ReturnType<typeof useRouter>) {
  const [loading, setLoading] = useState(true)
  const [exams, setExams] = useState<Exam[]>([])
  const [profile, setProfile] = useState<StudentProfile | null>(null)
  const [examAttempts, setExamAttempts] = useState<Record<string, ExamAttempt>>({})
  const [availableTerms, setAvailableTerms] = useState<TermOption[]>([])
  const [selectedTermSession, setSelectedTermSession] = useState<TermSession | null>(null)
  const [stats, setStats] = useState<LocalStatsState>({
    available: 0, 
    completed: 0, 
    upcoming: 0, 
    averageScore: 0,
    currentGrade: "N/A", 
    gradeColor: "text-gray-400",
    totalSubjects: 0, 
    termName: "", 
    sessionYear: "",
    pendingTheoryCount: 0,
    subjectStats: []
  })
  
  const hasLoadedTerms = useRef(false)
  const isFetching = useRef(false)
  const [currentTerm, setCurrentTerm] = useState({ term: "", session: "" })

  useEffect(() => {
    const loadCurrentTerm = async () => {
      const termData = await fetchCurrentTermFromDB()
      if (termData) {
        setCurrentTerm(termData)
      }
    }
    loadCurrentTerm()
  }, [])

  // Build subject stats with 80/70/60/50/49 scale
  const buildSubjectStats = useCallback((examsData: Exam[], attemptsMap: Record<string, ExamAttempt>): SubjectStat[] => {
    const subjectMap = new Map<string, { scores: number[], status: 'completed' | 'pending' | 'not_started' }>()
    
    examsData.forEach(exam => {
      const subject = exam.subject
      if (!subjectMap.has(subject)) {
        subjectMap.set(subject, { scores: [], status: 'not_started' })
      }
      
      const attempt = attemptsMap[exam.id]
      if (attempt) {
        const score = attempt.percentage || 0
        const subjectData = subjectMap.get(subject)!
        subjectData.scores.push(score)
        subjectData.status = 'completed'
      }
    })
    
    return Array.from(subjectMap.entries()).map(([subject, data]) => {
      const avgScore = data.scores.length > 0 
        ? Math.round(data.scores.reduce((a, b) => a + b, 0) / data.scores.length) 
        : 0
      
      const grade = data.scores.length > 0 ? getSchoolGrade(avgScore) : 'N/A'
      
      return {
        subject,
        score: avgScore,
        grade,
        status: data.status
      }
    })
  }, [])

  const loadData = useCallback(async (term?: string, session?: string) => {
    if (isFetching.current) return

    const targetTerm = term || selectedTermSession?.term || currentTerm.term
    const targetSession = session || selectedTermSession?.session_year || currentTerm.session

    if (!targetTerm || !targetSession) return

    isFetching.current = true
    setLoading(true)

    try {
      const { data: { user }, error: userError } = await supabase.auth.getUser()
      if (userError || !user) { 
        router.push("/portal")
        setLoading(false)
        isFetching.current = false
        return 
      }

      // Fetch user profile from profiles table
      const { data: profileData, error: profileError } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .maybeSingle()
      
      if (profileError || !profileData || profileData.role !== "student") { 
        router.push("/portal")
        setLoading(false)
        isFetching.current = false
        return 
      }

      // Supplementary check: If class is missing from profiles, query students table
      let studentClass = profileData.class || ""
      let studentDepartment = profileData.department || profileData.category || "General"
      let studentSubjectCount = profileData.subject_count || 0

      if (!studentClass) {
        const { data: studentRow } = await supabase
          .from("students")
          .select("class, category, subject_count")
          .or(`id.eq.${user.id},email.eq.${user.email}`)
          .maybeSingle()

        if (studentRow) {
          studentClass = studentRow.class || studentClass
          studentDepartment = studentRow.category || studentDepartment
          studentSubjectCount = studentRow.subject_count || studentSubjectCount
        }
      }

      const classLevelCount = getSubjectCountByClassLevel(studentClass)
      const baseSubjectCount = studentSubjectCount || classLevelCount || 0

      const sp: StudentProfile = {
        id: profileData.id,
        full_name: profileData.full_name || user.email?.split("@")[0] || "Student",
        email: user.email || profileData.email || "",
        class: studentClass || "Not Assigned",
        department: studentDepartment,
        photo_url: profileData.photo_url || profileData.avatar_url,
        subject_count: baseSubjectCount,
        display_name: profileData.display_name || profileData.full_name,
      }
      
      setProfile(sp)

      const isCurrentTerm = isTermMatch(targetTerm, currentTerm.term) && targetSession === currentTerm.session

      // Load available terms once
      if (!hasLoadedTerms.current && sp.id) {
        hasLoadedTerms.current = true
        try {
          const termsMap = new Map<string, TermOption>()
          
          const { data: progressData } = await supabase
            .from("student_term_progress")
            .select("term, session_year")
            .eq("student_id", sp.id)
          
          progressData?.forEach((p: any) => {
            if (p.term && p.session_year) {
              const key = `${p.term}|${p.session_year}`
              if (!termsMap.has(key)) {
                const isCurrent = isTermMatch(p.term, currentTerm.term) && p.session_year === currentTerm.session
                termsMap.set(key, { 
                  term: p.term, 
                  session_year: p.session_year, 
                  label: getTermLabel(p.term, p.session_year),
                  is_current: isCurrent
                })
              }
            }
          })
          
          const { data: examTerms } = await supabase
            .from("exams")
            .select("term, session_year, class")
            .eq("status", "published")
            .not("term", "is", null)
            .not("session_year", "is", null)
          
          const studentYear = extractYear(sp.class)
          examTerms?.forEach((t: any) => {
            if (t.term && t.session_year) {
              const examYear = extractYear(t.class)
              if (examYear === studentYear) {
                const key = `${t.term}|${t.session_year}`
                if (!termsMap.has(key)) {
                  const isCurrent = isTermMatch(t.term, currentTerm.term) && t.session_year === currentTerm.session
                  termsMap.set(key, { 
                    term: t.term, 
                    session_year: t.session_year, 
                    label: getTermLabel(t.term, t.session_year),
                    is_current: isCurrent
                  })
                }
              }
            }
          })
          
          const { data: reportCardTerms } = await supabase
            .from("report_cards")
            .select("term, academic_year, session_year, class")
            .eq("student_id", sp.id)

          reportCardTerms?.forEach((rc: any) => {
            const session = rc.academic_year || rc.session_year
            if (rc.term && session) {
              const key = `${rc.term}|${session}`
              if (!termsMap.has(key)) {
                const isCurrent = isTermMatch(rc.term, currentTerm.term) && session === currentTerm.session
                termsMap.set(key, {
                  term: rc.term,
                  session_year: session,
                  label: getTermLabel(rc.term, session),
                  is_current: isCurrent
                })
              }
            }
          })
          
          if (currentTerm.term && currentTerm.session) {
            const currentKey = `${currentTerm.term}|${currentTerm.session}`
            if (!termsMap.has(currentKey)) {
              termsMap.set(currentKey, {
                term: currentTerm.term,
                session_year: currentTerm.session,
                label: getTermLabel(currentTerm.term, currentTerm.session),
                is_current: true
              })
            }
          }
          
          const terms = Array.from(termsMap.values())
          terms.sort((a, b) => {
            if (a.is_current) return -1
            if (b.is_current) return 1
            if (a.session_year !== b.session_year) {
              return b.session_year.localeCompare(a.session_year)
            }
            const termOrder = { third: 3, second: 2, first: 1 }
            return (termOrder[b.term as keyof typeof termOrder] || 0) - (termOrder[a.term as keyof typeof termOrder] || 0)
          })
          
          setAvailableTerms(terms)
          
          if (terms.length > 0 && !selectedTermSession) {
            const currentTermObj = terms.find(t => t.is_current)
            if (currentTermObj) {
              setSelectedTermSession({ 
                term: currentTermObj.term, 
                session_year: currentTermObj.session_year 
              })
            } else {
              const defaultTerm = terms[0]
              setSelectedTermSession({ 
                term: defaultTerm.term, 
                session_year: defaultTerm.session_year 
              })
            }
          }
        } catch (e) { 
          console.error("Error loading terms:", e) 
        }
      }

      // Fetch Online Exam Attempts
      const { data: attemptsData } = await supabase
        .from("exam_attempts")
        .select("*")
        .eq("student_id", sp.id)

      // Fetch Online Exams
      const { data: examsData } = await supabase
        .from("exams")
        .select("*")
        .eq("status", "published")
        .eq("session_year", targetSession)
        .order("created_at", { ascending: false })

      const examDefMap: Record<string, any> = {}
      ;(examsData || []).forEach((e: any) => { examDefMap[e.id] = e })

      const studentYear = extractYear(sp.class)
      const seenIds = new Set<string>()
      
      const filteredExams: Exam[] = (examsData || []).filter((exam: any) => {
        if (!exam.class) return false
        if (seenIds.has(exam.id)) return false
        seenIds.add(exam.id)

        if (!isTermMatch(exam.term, targetTerm)) return false

        const examYear = extractYear(exam.class)
        
        if (isCurrentTerm) {
          return studentYear === examYear
        }
        
        const hasAttempt = attemptsData?.some((a: any) => a.exam_id === exam.id) || false
        return hasAttempt
      })

      // Fetch CA Scores
      const { data: caScoresData } = await supabase
        .from("ca_scores")
        .select("*")
        .eq("student_id", sp.id)

      const caMap: Record<string, any> = {}
      caScoresData
        ?.filter((c: any) =>
          isTermMatch(c.term, targetTerm) &&
          (c.academic_year === targetSession || c.session_year === targetSession)
        )
        .forEach((ca: any) => { 
          if (ca.exam_id) caMap[ca.exam_id] = ca 
        })

      // Process Online CBT Attempts with robust deduplication
      const am: Record<string, ExamAttempt> = {}
      const attemptsForTerm = attemptsData?.filter((a: any) => 
        isTermMatch(a.term, targetTerm) && 
        (a.session_year === targetSession || a.academic_year === targetSession)
      ) || []

      // Sort attempts so that completed/graded attempts take precedence over in-progress/abandoned attempts
      attemptsForTerm.sort((a: any, b: any) => {
        const isACompleted = ['completed', 'graded', 'pending_theory'].includes(a.status) ? 1 : 0
        const isBCompleted = ['completed', 'graded', 'pending_theory'].includes(b.status) ? 1 : 0
        if (isACompleted !== isBCompleted) return isACompleted - isBCompleted
        return new Date(a.created_at || 0).getTime() - new Date(b.created_at || 0).getTime()
      })

      attemptsForTerm.forEach((a: any) => {
        const examDef = examDefMap[a.exam_id]
        
        const ca = caMap[a.exam_id] || caScoresData?.find((c: any) => 
          isTermMatch(c.term, targetTerm) &&
          (c.academic_year === targetSession || c.session_year === targetSession) &&
          ((c.subject_id && examDef?.subject_id && c.subject_id === examDef.subject_id) ||
           (c.subject && examDef?.subject && normalizeSubjectName(c.subject) === normalizeSubjectName(examDef.subject)))
        )

        let objectiveMax = Number(examDef?.objective_max) || Number(a.objective_total) || 0
        if (objectiveMax <= 0 && examDef?.questions) {
          try {
            const qs = typeof examDef.questions === 'string' ? JSON.parse(examDef.questions) : examDef.questions
            if (Array.isArray(qs)) {
              qs.forEach((q: any) => {
                if (q.type !== 'theory' && !q.is_theory) {
                  objectiveMax += Number(q.marks || q.points || 0.5)
                }
              })
            }
          } catch { /* ignore */ }
        }
        if (objectiveMax <= 0 || objectiveMax > 60) objectiveMax = 20
        const theoryMax = examDef?.theory_max != null ? Number(examDef.theory_max) : Math.max(0, 60 - objectiveMax)

        const objectiveScore = Number(a.objective_score) || 0
        let theoryScore = a.theory_score != null ? Number(a.theory_score) : null
        let teacherFeedback: string | null = null

        if (a.theory_feedback) {
          try {
            const fb = typeof a.theory_feedback === 'string' ? JSON.parse(a.theory_feedback) : a.theory_feedback
            if (fb?.total?.score != null) theoryScore = Number(fb.total.score)
            if (fb?.total?.feedback) teacherFeedback = fb.total.feedback
          } catch {
            teacherFeedback = typeof a.theory_feedback === 'string' ? a.theory_feedback : null
          }
        }

        const ca1 = Number(ca?.ca1_score) || 0
        const ca2 = Number(ca?.ca2_score) || 0
        const caTotal = ca?.ca_total != null ? Number(ca.ca_total) : (ca1 + ca2)
        const hasCA = !!(ca && (ca.ca1_score != null || ca.ca2_score != null || ca.ca_total != null || caTotal > 0))

        const isTheoryPending =
          a.status === 'pending_theory' ||
          (theoryMax > 0 && theoryScore === null && !teacherFeedback)

        let percentage: number
        let totalScore: number

        if (isTheoryPending) {
          totalScore = objectiveScore
          percentage = objectiveMax > 0 ? Math.round((objectiveScore / objectiveMax) * 100) : 0
        } else if (hasCA && caTotal > 0) {
          totalScore = caTotal + objectiveScore + (theoryScore || 0)
          percentage = Math.round((totalScore / 100) * 100)
        } else if ((theoryScore || 0) > 0 || !isTheoryPending) {
          const examTotal = objectiveScore + (theoryScore || 0)
          const examMax = objectiveMax + theoryMax || 60
          totalScore = examTotal
          percentage = examMax > 0 ? Math.round((examTotal / examMax) * 100) : 0
        } else {
          totalScore = objectiveScore
          percentage = objectiveMax > 0 ? Math.round((objectiveScore / objectiveMax) * 100) : 0
        }

        percentage = Math.min(Math.max(Number(percentage) || 0, 0), 100)

        const attemptObj: any = { 
          id: a.id, 
          exam_id: a.exam_id, 
          status: a.status, 
          percentage: percentage,
          total_score: totalScore,
          total_marks: isTheoryPending ? objectiveMax : (hasCA ? 100 : (objectiveMax + theoryMax || 60)),
          objective_score: objectiveScore,
          objective_total: objectiveMax,
          theory_score: theoryScore,
          theory_total: theoryMax,
          theory_feedback: teacherFeedback,
          term: a.term || targetTerm,
          session_year: a.session_year || targetSession,
          attempted_at: a.created_at || new Date().toISOString(),
          started_at: a.started_at || a.created_at,
          submitted_at: a.submitted_at || null,
          completed_at: a.completed_at || null,
          attempt_number: a.attempt_number || 1,
          is_auto_submitted: a.is_auto_submitted || false,
          auto_submit_reason: a.auto_submit_reason || null,
          ca1_score: ca1,
          ca2_score: ca2,
          ca_total_score: caTotal,
          ca_percentage: hasCA ? Math.round((caTotal / 40) * 100) : 0,
          hasCA,
          has_ca: hasCA,
          grade: getSchoolGrade(percentage),
          is_passed: percentage >= 50,
          is_theory_pending: isTheoryPending,
        }
        am[a.exam_id] = attemptObj as ExamAttempt
      })

      // Fallback: Fetch Report Cards with Normalized Subject Deduplication
      const { data: reportCards } = await supabase
        .from('report_cards')
        .select('*')
        .eq('student_id', sp.id)

      if (reportCards && reportCards.length > 0) {
        const matchingReport = reportCards.find(r => 
          isTermMatch(r.term, targetTerm) && 
          (r.academic_year === targetSession || r.session_year === targetSession)
        )

        if (matchingReport) {
          const subjects = (matchingReport.subject_scores?.length > 0 
            ? matchingReport.subject_scores 
            : matchingReport.subjects_data) || []
          
          subjects.forEach((subj: any, index: number) => {
            const subjectName = subj.name || subj.subject || 'Subject'
            const normalizedSubjName = normalizeSubjectName(subjectName)
            
            // Deduplicate: Don't add if already in filteredExams or normalized match exists
            if (filteredExams.some((e: any) => normalizeSubjectName(e.subject) === normalizedSubjName)) return
            
            const total = Number(subj.total || subj.score || 0)
            const caScore = Number(subj.ca || subj.ca_score || 0)
            const examScore = Number(subj.exam || subj.exam_score || 0)
            const dummyExamId = `rc-exam-${matchingReport.id}-${index}`

            filteredExams.push({
              id: dummyExamId,
              title: `${subjectName} Assessment`,
              subject: subjectName,
              class: sp.class,
              term: targetTerm,
              session_year: targetSession,
              status: 'published',
              duration: 0,
              duration_minutes: 0,
              total_questions: 0,
              questions_count: 0,
              question_count: 0,
              num_questions: 0,
              total_marks: 100,
              passing_percentage: 50,
              objective_max: 60,
              theory_max: 0,
              exam_type: 'offline',
              is_offline: true,
              created_at: matchingReport.created_at || new Date().toISOString(),
            } as any)

            am[dummyExamId] = {
              id: `rc-att-${matchingReport.id}-${index}`,
              exam_id: dummyExamId,
              status: 'graded',
              percentage: total,
              total_score: total,
              total_marks: 100,
              objective_score: examScore,
              objective_total: 60,
              theory_score: 0,
              theory_total: 0,
              theory_feedback: null,
              term: targetTerm,
              session_year: targetSession,
              attempted_at: matchingReport.created_at || new Date().toISOString(),
              started_at: matchingReport.created_at || new Date().toISOString(),
              submitted_at: matchingReport.created_at || new Date().toISOString(),
              completed_at: matchingReport.created_at || new Date().toISOString(),
              attempt_number: 1,
              is_auto_submitted: false,
              auto_submit_reason: null,
              ca1_score: caScore,
              ca2_score: 0,
              ca_total_score: caScore,
              ca_percentage: Math.round((caScore / 40) * 100),
              hasCA: true,
              has_ca: true,
              grade: subj.grade || getSchoolGrade(total),
              is_passed: total >= 50,
            } as any
          })
        }
      }

      setExams(filteredExams)
      setExamAttempts(am)

      // Calculate stats directly from distinct completed exams
      const pendingTheoryAttempts = Object.values(am).filter(a => a.status === 'pending_theory' || (a as any).is_theory_pending)
      const pendingTheoryCount = pendingTheoryAttempts.length
      const subjectStats = buildSubjectStats(filteredExams, am)
      
      const cbtAttempts = Object.values(am).filter(a => 
        a.status && ['completed', 'graded', 'pending_theory'].includes(a.status)
      )
      
      const completedCount = cbtAttempts.length
      
      const dbAverageScore = cbtAttempts.length > 0 
        ? Math.round(cbtAttempts.reduce((acc, a) => acc + (a.percentage || 0), 0) / cbtAttempts.length) 
        : 0
        
      const dbGrade = cbtAttempts.length > 0 ? getSchoolGrade(dbAverageScore) : 'N/A'

      const availableCount = filteredExams.filter((e: any) => {
        const a = am[e.id]
        if (!a) return true
        return a.status === 'in_progress'
      }).length

      const upcomingCount = filteredExams.filter((e: any) => 
        e.starts_at && new Date(e.starts_at) > new Date()
      ).length

      // BUG FIX: Total subjects is clamped so completedCount never exceeds totalSubjects
      const effectiveTotalSubjects = Math.max(
        baseSubjectCount,
        filteredExams.length,
        completedCount,
        1
      )

      const newStats: LocalStatsState = {
        available: availableCount,
        completed: completedCount,
        upcoming: upcomingCount,
        averageScore: dbAverageScore,
        currentGrade: dbGrade,
        gradeColor: getGradeColor(dbGrade),
        totalSubjects: effectiveTotalSubjects,
        termName: TERM_NAMES[targetTerm as keyof typeof TERM_NAMES] || targetTerm,
        sessionYear: targetSession,
        pendingTheoryCount: pendingTheoryCount,
        subjectStats: subjectStats,
      }

      setStats(newStats)

    } catch (e) { 
      console.error("Error loading exams data:", e)
      toast.error("Failed to load exams")
    } finally { 
      setLoading(false)
      isFetching.current = false
    }
  }, [router, selectedTermSession, currentTerm, buildSubjectStats]) // Removed 'profile' to prevent infinite re-render loop

  useEffect(() => {
    if (currentTerm.term && currentTerm.session && !isFetching.current) {
      loadData()
    }
  }, [currentTerm, loadData])

  const handleTermSessionChange = async (value: string) => {
    const [term, session_year] = value.split("|")
    if (term && session_year) {
      setSelectedTermSession({ term, session_year })
      await loadData(term, session_year)
    }
  }

  return { 
    loading, 
    exams, 
    profile, 
    examAttempts, 
    availableTerms, 
    selectedTermSession, 
    stats, 
    loadData, 
    handleTermSessionChange 
  }
}