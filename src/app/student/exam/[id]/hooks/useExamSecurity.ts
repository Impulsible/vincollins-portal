"use client"

import { useState, useEffect, useCallback, useRef, type MutableRefObject } from "react"
import { toast } from "sonner"
import { supabase } from "@/lib/supabase"
import { TAB_SWITCH_LIMIT, FULLSCREEN_EXIT_LIMIT } from "../constants"

interface PendingUpdate {
  attemptId: string
  type: 'tab' | 'fullscreen' | 'network' | 'display'
  count: number
  timestamp: number
}

interface SecurityState {
  tabSwitches: number
  fullscreenExits: number
  networkWarnings: number
  displayOffCount: number
  reloadCount: number
  lastReloadTime: number
  timestamp: number
  isSystemSleeping: boolean
}

export interface AutoSubmitResultPayload {
  attemptId: string
  objectiveScore: number
  theoryScore: number
  totalScore: number
  maxScore: number
  percentage: number
  correctCount: number
  incorrectCount: number
  unansweredCount: number
  status: 'pending_theory' | 'completed'
  isAutoSubmitted: boolean
  reason: string
  objectiveAnswers: Record<string, string>
  theoryAnswers: Record<string, string>
}

interface UseExamSecurityProps {
  examStarted: boolean
  examEndedRef: MutableRefObject<boolean>
  onViolation: () => void
  initialTabSwitches?: number
  initialFullscreenExits?: number
  attemptId?: string | null
  answers?: Record<string, string>
  questions?: any[]
  onAutoSubmit?: (reason: string, resultData?: AutoSubmitResultPayload) => Promise<void>
}

// ── Pure helpers (stable, outside hook) ──

function isInputFocused(): boolean {
  try {
    const active = document.activeElement as HTMLElement | null
    if (!active) return false
    const tag = active.tagName?.toUpperCase()
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true
    if (active.isContentEditable) return true
    return false
  } catch { return false }
}

function isMobileDevice(): boolean {
  try {
    if (typeof navigator === 'undefined') return false
    const ua = navigator.userAgent || ''
    if (/Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua)) return true
    if (typeof window !== 'undefined') {
      const tp = (navigator as any).maxTouchPoints || 0
      const coarse = window.matchMedia?.('(pointer: coarse)').matches
      if (tp > 1 && coarse) return true
    }
    return false
  } catch { return false }
}

function getLocalBackupAnswers(attemptId: string | null): Record<string, string> {
  if (!attemptId || typeof window === 'undefined') return {}
  try {
    const raw = localStorage.getItem(`exam_backup_${attemptId}`)
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    if (parsed && typeof parsed.answers === 'object' && parsed.answers !== null) {
      return parsed.answers as Record<string, string>
    }
    return {}
  } catch { return {} }
}

function normalizeAnswerText(v: unknown): string {
  if (v === null || v === undefined) return ''
  let s = String(v).replace(/\s+/g, ' ').trim().toLowerCase()
  s = s.replace(/^\s*\(?\s*[a-h]\s*[.\)\:\-\)]\s+/i, '').trim()
  return s
}

function extractLetter(v: unknown): string | null {
  if (v === null || v === undefined) return null
  const t = String(v).trim().toUpperCase().replace(/[\s\.\)\(\:\-]/g, '')
  if (t.length === 1 && t >= 'A' && t <= 'H') return t
  return null
}

function getQuestionOptions(q: any): string[] {
  if (!q) return []
  let raw: any = q.options
  if (typeof raw === 'string') {
    try { raw = JSON.parse(raw) }
    catch {
      const parts = raw.split(/\n|,/).map((s: string) => s.trim()).filter(Boolean)
      if (parts.length >= 2) return parts
      return []
    }
  }
  if (Array.isArray(raw) && raw.length > 0) {
    return raw.map((opt: any) => {
      if (typeof opt === 'string') return opt
      if (typeof opt === 'number') return String(opt)
      if (opt && typeof opt === 'object') return String(opt.text || opt.option || opt.value || opt.label || opt.content || '')
      return ''
    }).filter((s: string) => s.trim().length > 0)
  }
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    const keys = Object.keys(raw).sort()
    const vals = keys.map(k => {
      const opt = raw[k]
      if (typeof opt === 'string') return opt
      if (opt && typeof opt === 'object') return String((opt as any).text || (opt as any).option || (opt as any).value || '')
      return String(opt || '')
    }).filter((s: string) => s.trim().length > 0)
    if (vals.length > 0) return vals
  }
  const keys = ["option_a","option_b","option_c","option_d","option_e","option_f","optionA","optionB","optionC","optionD","optionE","opt_a","opt_b","opt_c","opt_d"]
  const sep: string[] = []
  for (const k of keys) {
    if (q[k] && typeof q[k] === 'string' && q[k].trim()) sep.push(q[k].trim())
  }
  return sep
}

function getCorrectAnswerField(q: any): string {
  return String(q?.correct_answer ?? q?.correct_option ?? q?.correctOption ?? q?.answer ?? q?.correct ?? '').trim()
}

function detectIsTheory(q: any): boolean {
  if (!q) return false
  const opts = getQuestionOptions(q)
  if (opts.length >= 2) return false
  const t1 = String(q.type || '').toLowerCase()
  const t2 = String(q.question_type || q.questionType || '').toLowerCase()
  if (t1.includes('theory') || t1.includes('essay') || t2.includes('theory') || t2.includes('essay')) return true
  if (q.is_theory === true) return true
  if (Array.isArray(q.sub_questions) && q.sub_questions.length > 0) return true
  if (opts.length === 0) return true
  return false
}

function isObjectiveCorrect(studentAnswer: unknown, correctAnswer: unknown, question?: any): boolean {
  const sRaw = String(studentAnswer || '').trim()
  const cRaw = String(correctAnswer || '').trim()
  if (!sRaw || !cRaw) return false
  if (sRaw === cRaw) return true
  const sNorm = normalizeAnswerText(sRaw)
  const cNorm = normalizeAnswerText(cRaw)
  if (sNorm && sNorm === cNorm) return true
  const sLetter = extractLetter(sRaw)
  const cLetter = extractLetter(cRaw)
  if (sLetter && cLetter) return sLetter === cLetter
  try {
    const opts = getQuestionOptions(question || {})
    if (opts.length >= 2) {
      if (cLetter) {
        const idx = cLetter.charCodeAt(0) - 65
        const optText = opts[idx]
        if (optText && normalizeAnswerText(optText) === sNorm) return true
      }
      if (sLetter) {
        const idx = sLetter.charCodeAt(0) - 65
        const optText = opts[idx]
        if (optText && normalizeAnswerText(optText) === cNorm) return true
      }
    }
  } catch {}
  return false
}

function mergeAnswerSources(...sources: Array<Record<string, string> | undefined | null>): Record<string, string> {
  const out: Record<string, string> = {}
  const allKeys = new Set<string>()
  for (const src of sources) {
    if (src && typeof src === 'object') {
      for (const k of Object.keys(src)) allKeys.add(k)
    }
  }
  for (const k of allKeys) {
    let best = ''
    for (const src of sources) {
      const v = src?.[k]
      if (typeof v === 'string' && v.trim().length > best.trim().length) best = v
    }
    if (best.trim().length > 0) out[k] = best
  }
  return out
}

export function useExamSecurity({
  examStarted,
  examEndedRef,
  onViolation,
  initialTabSwitches = 0,
  initialFullscreenExits = 0,
  attemptId = null,
  answers = {},
  questions = [],
  onAutoSubmit,
}: UseExamSecurityProps) {
  const [tabSwitches, setTabSwitches] = useState(initialTabSwitches || 0)
  const [fullscreenExits, setFullscreenExits] = useState(initialFullscreenExits || 0)
  const [fullscreen, setFullscreen] = useState(false)
  const [showFullscreenPrompt, setShowFullscreenPrompt] = useState(false)
  const [securityViolated, setSecurityViolated] = useState(false)
  const [examTerminated, setExamTerminated] = useState(false)
  const [isOnline, setIsOnline] = useState(() => typeof window !== 'undefined' && typeof navigator !== 'undefined' ? navigator.onLine : true)
  const [networkWarnings, setNetworkWarnings] = useState(0)
  const [isSystemSleeping, setIsSystemSleeping] = useState(false)
  const [displayOffCount, setDisplayOffCount] = useState(0)

  // ── Refs (single source of truth to avoid stale closures) ──
  const violationRef = useRef(false)
  const blurCountRef = useRef(0)
  const attemptIdRef = useRef(attemptId)
  const answersRef = useRef(answers)
  const questionsRef = useRef(questions)
  const onViolationRef = useRef(onViolation)
  const onAutoSubmitRef = useRef(onAutoSubmit)
  const lastNetworkWarningRef = useRef(0)
  const reloadCountRef = useRef(0)
  const isSubmittingRef = useRef(false)
  const tabSwitchesRef = useRef(initialTabSwitches || 0)
  const fullscreenExitsRef = useRef(initialFullscreenExits || 0)
  const networkWarningsRef = useRef(0)
  const displayOffCountRef = useRef(0)
  const initialTabRef = useRef(initialTabSwitches || 0)
  const initialFsRef = useRef(initialFullscreenExits || 0)
  const examTerminatedRef = useRef(false)
  const lastVisibilityChangeRef = useRef(Date.now())
  const hiddenStartRef = useRef<number | null>(null)
  const hiddenGraceTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const blurTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const isSystemSleepRef = useRef(false)
  const lastUserActivityRef = useRef(Date.now())
  const lastTabSwitchTimeRef = useRef(0)
  const lastFullscreenExitTimeRef = useRef(0)
  const lastBlurTimeRef = useRef(0)
  const wasFullscreenRef = useRef(false)
  const isMobileRef = useRef(false)

  // ── Keep refs in sync (stable, no re-subscribe) ──
  useEffect(() => { attemptIdRef.current = attemptId }, [attemptId])
  useEffect(() => { answersRef.current = answers }, [answers])
  useEffect(() => { questionsRef.current = questions }, [questions])
  useEffect(() => { onViolationRef.current = onViolation }, [onViolation])
  useEffect(() => { onAutoSubmitRef.current = onAutoSubmit }, [onAutoSubmit])
  useEffect(() => { examTerminatedRef.current = examTerminated }, [examTerminated])
  useEffect(() => {
    initialTabRef.current = initialTabSwitches || 0
    if ((initialTabSwitches || 0) > tabSwitchesRef.current) {
      tabSwitchesRef.current = initialTabSwitches || 0
      setTabSwitches(initialTabSwitches || 0)
    }
  }, [initialTabSwitches])
  useEffect(() => {
    initialFsRef.current = initialFullscreenExits || 0
    if ((initialFullscreenExits || 0) > fullscreenExitsRef.current) {
      fullscreenExitsRef.current = initialFullscreenExits || 0
      setFullscreenExits(initialFullscreenExits || 0)
    }
  }, [initialFullscreenExits])

  const getStorageKey = useCallback(() => {
    return `exam_security_${attemptIdRef.current || 'default'}`
  }, [])

  const saveSecurityState = useCallback(() => {
    if (typeof window === 'undefined') return
    if (!attemptIdRef.current) return
    if (examEndedRef.current || examTerminatedRef.current) return
    try {
      const state: SecurityState = {
        tabSwitches: tabSwitchesRef.current,
        fullscreenExits: fullscreenExitsRef.current,
        networkWarnings: networkWarningsRef.current,
        displayOffCount: displayOffCountRef.current,
        reloadCount: reloadCountRef.current,
        lastReloadTime: Date.now(),
        timestamp: Date.now(),
        isSystemSleeping: isSystemSleepRef.current
      }
      sessionStorage.setItem(getStorageKey(), JSON.stringify(state))
    } catch (e) {
      console.error('Failed to save security state:', e)
    }
  }, [getStorageKey, examEndedRef])

  const clearSecurityStorage = useCallback(() => {
    try {
      if (typeof window === 'undefined') return
      if (attemptIdRef.current) {
        try { sessionStorage.removeItem(getStorageKey()) } catch {}
        try { sessionStorage.removeItem(`exam_reloads_${attemptIdRef.current}`) } catch {}
      }
      try {
        const raw = localStorage.getItem('pending_exam_updates')
        if (raw) {
          const arr: PendingUpdate[] = JSON.parse(raw)
          const filtered = arr.filter(u => u.attemptId !== attemptIdRef.current)
          if (filtered.length === 0) localStorage.removeItem('pending_exam_updates')
          else localStorage.setItem('pending_exam_updates', JSON.stringify(filtered))
        }
      } catch {
        try { localStorage.removeItem('pending_exam_updates') } catch {}
      }
    } catch (e) {
      console.error('Failed to clear security storage:', e)
    }
  }, [getStorageKey])

  const persistViolation = useCallback(async (type: 'tab' | 'fullscreen' | 'network' | 'display', count: number) => {
    if (!attemptIdRef.current) return
    if (examEndedRef.current || examTerminatedRef.current) return
    const updateData = type === 'tab'
      ? { tab_switches: count }
      : type === 'fullscreen'
      ? { fullscreen_exits: count }
      : type === 'network'
      ? { network_warnings: count }
      : { display_off_count: count }

    const maxRetries = 3
    for (let attempt = 0; attempt < maxRetries; attempt++) {
      try {
        const { error } = await supabase.from('exam_attempts').update(updateData).eq('id', attemptIdRef.current)
        if (error) throw error
        saveSecurityState()
        return
      } catch (e) {
        console.error(`Failed to persist violation ${type} (attempt ${attempt + 1}/${maxRetries}):`, e)
        if (attempt === maxRetries - 1) {
          try {
            if (typeof window !== 'undefined') {
              const pending: PendingUpdate[] = JSON.parse(localStorage.getItem('pending_exam_updates') || '[]')
              const idx = pending.findIndex(p => p.attemptId === attemptIdRef.current && p.type === type)
              if (idx >= 0) {
                pending[idx] = { ...pending[idx], count: Math.max(pending[idx].count, count), timestamp: Date.now() }
              } else {
                pending.push({ attemptId: attemptIdRef.current!, type, count, timestamp: Date.now() })
              }
              localStorage.setItem('pending_exam_updates', JSON.stringify(pending))
            }
          } catch {}
          try { toast.warning("Network issue – violation saved locally", { id: `persist-${type}` }) } catch {}
        } else {
          await new Promise(r => setTimeout(r, 800 * (attempt + 1)))
        }
      }
    }
  }, [examEndedRef, saveSecurityState])

  const syncPendingUpdates = useCallback(async () => {
    if (typeof window === 'undefined') return
    try {
      const raw = localStorage.getItem('pending_exam_updates') || '[]'
      const pending: PendingUpdate[] = JSON.parse(raw)
      if (pending.length === 0) return
      const grouped = new Map<string, PendingUpdate>()
      for (const u of pending) {
        const k = `${u.attemptId}:${u.type}`
        const ex = grouped.get(k)
        if (!ex || u.count > ex.count) grouped.set(k, u)
      }
      const failed: PendingUpdate[] = []
      for (const u of grouped.values()) {
        try {
          const upd = u.type === 'tab' ? { tab_switches: u.count }
            : u.type === 'fullscreen' ? { fullscreen_exits: u.count }
            : u.type === 'network' ? { network_warnings: u.count }
            : { display_off_count: u.count }
          const { error } = await supabase.from('exam_attempts').update(upd).eq('id', u.attemptId)
          if (error) throw error
        } catch (e) {
          console.error('Failed to sync update:', e)
          failed.push(u)
        }
      }
      if (failed.length === 0) localStorage.removeItem('pending_exam_updates')
      else localStorage.setItem('pending_exam_updates', JSON.stringify(failed))
    } catch (e) {
      console.error('Failed to sync pending updates:', e)
    }
  }, [])

  const autoSaveAndSubmit = useCallback(async (reason: string) => {
    if (isSubmittingRef.current) return
    if (examEndedRef.current) return
    if (!attemptIdRef.current) return
    isSubmittingRef.current = true
    examEndedRef.current = true
    try {
      console.log(`🔒 Security termination: ${reason}`)
      const liveAnswers = answersRef.current || {}
      const liveQuestions: any[] = questionsRef.current || []
      const aid = attemptIdRef.current!

      const backupAnswers = getLocalBackupAnswers(aid)

      let dbObjective: Record<string, string> = {}
      let dbTheory: Record<string, string> = {}
      let dbScores: any = null
      try {
        const { data, error } = await supabase.from('exam_attempts')
          .select('answers,theory_answers,objective_score,theory_score,total_score,percentage')
          .eq('id', aid).single()
        if (!error && data) {
          if (data.answers && typeof data.answers === 'object') dbObjective = data.answers as Record<string, string>
          if (data.theory_answers && typeof data.theory_answers === 'object') dbTheory = data.theory_answers as Record<string, string>
          dbScores = data
        }
      } catch {}

      const dbAll = { ...dbObjective, ...dbTheory }
      const mergedAll = mergeAnswerSources(dbAll, backupAnswers, liveAnswers)

      // No questions loaded yet — preserve answers, don't overwrite scores with 0
      if (!liveQuestions || liveQuestions.length === 0) {
        console.warn('Auto-submit with 0 questions — preserving answers')
        const mObj: Record<string, string> = { ...dbObjective }
        const mTheory: Record<string, string> = { ...dbTheory }
        for (const [k, v] of Object.entries(mergedAll)) {
          if (!(k in mObj) && !(k in mTheory)) mObj[k] = v
          else if (k in mObj && v.length > (mObj[k]?.length || 0)) mObj[k] = v
          else if (k in mTheory && v.length > (mTheory[k]?.length || 0)) mTheory[k] = v
        }
        try {
          const { error } = await supabase.from('exam_attempts').update({
            answers: mObj, theory_answers: mTheory, status: 'completed',
            submitted_at: new Date().toISOString(), is_auto_submitted: true,
            auto_submit_reason: reason, updated_at: new Date().toISOString()
          }).eq('id', aid)
          if (error) throw error
        } catch (dbErr) {
          console.error('Auto-submit DB error (no questions):', dbErr)
          try {
            const arr = JSON.parse(localStorage.getItem('pending_exam_submissions') || '[]')
            arr.push({ attemptId: aid, objectiveAnswers: mObj, theoryAnswers: mTheory, reason, timestamp: Date.now() })
            localStorage.setItem('pending_exam_submissions', JSON.stringify(arr))
          } catch {}
        }
        clearSecurityStorage()
        if (onAutoSubmitRef.current) {
          try {
            await onAutoSubmitRef.current(reason, {
              attemptId: aid,
              objectiveScore: dbScores?.objective_score || 0,
              theoryScore: dbScores?.theory_score || 0,
              totalScore: dbScores?.total_score || 0,
              maxScore: 0, percentage: dbScores?.percentage || 0,
              correctCount: 0, incorrectCount: 0, unansweredCount: 0,
              status: 'completed', isAutoSubmitted: true, reason,
              objectiveAnswers: mObj, theoryAnswers: mTheory
            })
          } catch {}
        }
        return
      }

      let objectiveScore = 0, correctCount = 0, incorrectCount = 0, unansweredCount = 0
      let objectiveMax = 0, theoryMax = 0, hasTheory = false
      const objectiveAnswers: Record<string, string> = {}
      const theoryAnswers: Record<string, string> = {}

      for (const q of liveQuestions) {
        const qid = String(q?.id || '')
        if (!qid) continue
        const isTheory = detectIsTheory(q)
        let qPoints = Number(q?.marks ?? q?.points)
        if (!Number.isFinite(qPoints) || qPoints <= 0) qPoints = isTheory ? 10 : 0.5

        const cands = [dbAll[qid], backupAnswers[qid], liveAnswers[qid]]
        let answer = ''
        for (const c of cands) {
          if (typeof c === 'string' && c.trim().length > answer.trim().length) answer = c
        }
        answer = typeof answer === 'string' ? answer : answer ? String(answer) : ''

        if (isTheory) {
          hasTheory = true
          theoryMax += qPoints
          theoryAnswers[qid] = answer || ''
        } else {
          objectiveMax += qPoints
          objectiveAnswers[qid] = answer || ''
          const correctRaw = getCorrectAnswerField(q)
          if (!String(answer || '').trim()) unansweredCount++
          else if (isObjectiveCorrect(answer, correctRaw, q)) { objectiveScore += qPoints; correctCount++ }
          else incorrectCount++
        }
      }

      const theoryScore = 0
      const totalMax = objectiveMax + theoryMax
      const totalScore = objectiveScore + theoryScore
      const percentage = hasTheory
        ? (objectiveMax > 0 ? Math.round((objectiveScore / objectiveMax) * 100) : 0)
        : (totalMax > 0 ? Math.round((totalScore / totalMax) * 100) : 0)
      const finalStatus: 'pending_theory' | 'completed' = hasTheory ? 'pending_theory' : 'completed'

      const payload: AutoSubmitResultPayload = {
        attemptId: aid, objectiveScore, theoryScore, totalScore, maxScore: totalMax,
        percentage, correctCount, incorrectCount, unansweredCount,
        status: finalStatus, isAutoSubmitted: true, reason, objectiveAnswers, theoryAnswers
      }

      try {
        const { error } = await supabase.from('exam_attempts').update({
          answers: objectiveAnswers, theory_answers: theoryAnswers,
          objective_score: objectiveScore, theory_score: theoryScore,
          total_score: totalScore, percentage,
          correct_count: correctCount, incorrect_count: incorrectCount, unanswered_count: unansweredCount,
          status: finalStatus, submitted_at: new Date().toISOString(),
          is_auto_submitted: true, auto_submit_reason: reason, updated_at: new Date().toISOString()
        }).eq('id', aid)
        if (error) throw error
        console.log(`✅ Auto-submitted: ${reason}`)
        try { await syncPendingUpdates() } catch {}
      } catch (dbErr) {
        console.error('Auto-submit DB error:', dbErr)
        try {
          const arr = JSON.parse(localStorage.getItem('pending_exam_submissions') || '[]')
          arr.push({
            attemptId: aid, objectiveAnswers, theoryAnswers, objectiveScore, theoryScore,
            totalScore, percentage, correctCount, incorrectCount, unansweredCount,
            status: finalStatus, reason, timestamp: Date.now()
          })
          localStorage.setItem('pending_exam_submissions', JSON.stringify(arr))
        } catch {}
      }
      clearSecurityStorage()
      if (onAutoSubmitRef.current) {
        try { await onAutoSubmitRef.current(reason, payload) } catch (e) { console.error(e) }
      }
    } catch (err) {
      console.error('Auto-submit error:', err)
    } finally {
      isSubmittingRef.current = false
    }
  }, [examEndedRef, clearSecurityStorage, syncPendingUpdates])

  const triggerViolation = useCallback((reason: string) => {
    if (violationRef.current) return
    if (examTerminatedRef.current) return
    if (examEndedRef.current) return
    violationRef.current = true
    examTerminatedRef.current = true
    setSecurityViolated(true)
    setExamTerminated(true)
    try { toast.error(`SECURITY VIOLATION: ${reason} — submitting automatically`, { duration: 5000 }) } catch {}
    autoSaveAndSubmit(`Security violation: ${reason}`).then(() => {
      setTimeout(() => { try { onViolationRef.current?.() } catch {} }, 400)
    }).catch((err) => {
      console.error('Violation submit failed:', err)
      setTimeout(() => { try { onViolationRef.current?.() } catch {} }, 400)
    })
  }, [autoSaveAndSubmit, examEndedRef])

  const restoreSecurityState = useCallback(() => {
    if (!attemptIdRef.current || examEndedRef.current || examTerminatedRef.current) return
    try {
      const stored = sessionStorage.getItem(getStorageKey())
      if (!stored) return
      const data: SecurityState = JSON.parse(stored)
      const since = Date.now() - (data.timestamp || data.lastReloadTime || 0)
      if (since < 300000) {
        const rTab = Math.max(data.tabSwitches || 0, initialTabRef.current || 0, tabSwitchesRef.current)
        const rFs = Math.max(data.fullscreenExits || 0, initialFsRef.current || 0, fullscreenExitsRef.current)
        tabSwitchesRef.current = rTab; setTabSwitches(rTab)
        fullscreenExitsRef.current = rFs; setFullscreenExits(rFs)
        const rNet = Math.max(data.networkWarnings || 0, networkWarningsRef.current)
        networkWarningsRef.current = rNet; setNetworkWarnings(rNet)
        const rDisp = Math.max(data.displayOffCount || 0, displayOffCountRef.current)
        displayOffCountRef.current = rDisp; setDisplayOffCount(rDisp)
        reloadCountRef.current = Math.max(reloadCountRef.current, data.reloadCount || 0)
        isSystemSleepRef.current = data.isSystemSleeping || false
        if (rTab >= TAB_SWITCH_LIMIT || rFs >= FULLSCREEN_EXIT_LIMIT) {
          setTimeout(() => { triggerViolation("Security limit reached before reload") }, 800)
        }
      } else {
        try { sessionStorage.removeItem(getStorageKey()) } catch {}
      }
    } catch (e) {
      console.error('Failed to restore security state:', e)
    }
  }, [getStorageKey, triggerViolation, examEndedRef])

  // ── Restore + Reload detection (modern API + sliding window) ──
  useEffect(() => {
    if (!examStarted || !attemptId) return
    if (examEndedRef.current || examTerminatedRef.current) return
    restoreSecurityState()
    try {
      let isReload = false
      if (typeof performance !== 'undefined') {
        try {
          const nav = (performance as any).getEntriesByType?.('navigation') as any[] | undefined
          if (nav && nav.length > 0) isReload = nav[0].type === 'reload'
          else if ((performance as any).navigation) isReload = (performance as any).navigation.type === 1
        } catch {}
      }
      if (isReload) {
        const key = `exam_reloads_${attemptId}`
        let stamps: number[] = []
        try { stamps = JSON.parse(sessionStorage.getItem(key) || '[]') } catch { stamps = [] }
        const now = Date.now()
        stamps = stamps.filter(t => typeof t === 'number' && now - t < 60000)
        stamps.push(now)
        try { sessionStorage.setItem(key, JSON.stringify(stamps)) } catch {}
        reloadCountRef.current = stamps.length
        saveSecurityState()
        if (stamps.length === 1) toast.warning(`Page reloaded (${stamps.length}/3) – avoid refreshing`, { duration: 4000 })
        else if (stamps.length === 2) toast.error(`Final warning! Reload (${stamps.length}/3)`, { duration: 5000 })
        else if (stamps.length >= 3) triggerViolation("Excessive page reloads detected")
      }
    } catch (e) { console.error('Reload check failed:', e) }
  }, [examStarted, attemptId, restoreSecurityState, saveSecurityState, triggerViolation, examEndedRef])

  // ── User activity ──
  useEffect(() => {
    if (!examStarted) return
    const onActivity = () => {
      lastUserActivityRef.current = Date.now()
      if (isSystemSleepRef.current) {
        isSystemSleepRef.current = false
        setIsSystemSleeping(false)
      }
    }
    const evts = ['mousedown', 'keydown', 'touchstart', 'scroll', 'click', 'mousemove']
    for (const e of evts) document.addEventListener(e, onActivity, { passive: true } as any)
    return () => { for (const e of evts) document.removeEventListener(e, onActivity as any) }
  }, [examStarted])

  // ── Unified Tab Switch / Sleep detection (single listener, 1.5s confirm) ──
  useEffect(() => {
    if (!examStarted || typeof document === 'undefined') return
    const onVisibility = () => {
      if (examEndedRef.current || examTerminatedRef.current || violationRef.current) return
      const now = Date.now()
      if (document.hidden) {
        hiddenStartRef.current = now
        lastVisibilityChangeRef.current = now
        if (hiddenGraceTimeoutRef.current) { clearTimeout(hiddenGraceTimeoutRef.current); hiddenGraceTimeoutRef.current = null }
        hiddenGraceTimeoutRef.current = setTimeout(() => {
          hiddenGraceTimeoutRef.current = null
          if (!document.hidden) return
          if (examEndedRef.current || examTerminatedRef.current || violationRef.current) return
          const tNow = Date.now()
          if (tNow - lastTabSwitchTimeRef.current < 5000) return
          lastTabSwitchTimeRef.current = tNow
          const inactiveFor = tNow - lastUserActivityRef.current
          if (inactiveFor > 120000) {
            isSystemSleepRef.current = true
            setIsSystemSleeping(true)
            const n = displayOffCountRef.current + 1
            displayOffCountRef.current = n; setDisplayOffCount(n)
            saveSecurityState()
            persistViolation('display', n)
            if (n >= 5) triggerViolation("Excessive system sleep / display off detected")
            else toast.warning(`Display sleep (${n}/5) – stay active`, { id: 'display-warn' })
          } else {
            const n = tabSwitchesRef.current + 1
            tabSwitchesRef.current = n; setTabSwitches(n)
            saveSecurityState()
            persistViolation('tab', n)
            if (n === 1) toast.warning(`Tab switch (${n}/${TAB_SWITCH_LIMIT}) – stay in exam`, { duration: 4000 })
            else if (n === 2) toast.error(`Final warning! Tab switch (${n}/${TAB_SWITCH_LIMIT})`, { duration: 5000 })
            else if (n >= TAB_SWITCH_LIMIT) triggerViolation("Tab switch limit exceeded")
          }
        }, 1500)
      } else {
        if (hiddenGraceTimeoutRef.current) { clearTimeout(hiddenGraceTimeoutRef.current); hiddenGraceTimeoutRef.current = null }
        const start = hiddenStartRef.current
        hiddenStartRef.current = null
        lastVisibilityChangeRef.current = now
        if (isSystemSleepRef.current) {
          const slept = start ? now - start : 0
          if (slept < 30000) { isSystemSleepRef.current = false; setIsSystemSleeping(false) }
        }
      }
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      if (hiddenGraceTimeoutRef.current) { clearTimeout(hiddenGraceTimeoutRef.current); hiddenGraceTimeoutRef.current = null }
    }
  }, [examStarted, persistViolation, triggerViolation, saveSecurityState, examEndedRef])

  // ── Fullscreen (mobile-exempt, was-fullscreen guard, keyboard guard) ──
  useEffect(() => {
    if (!examStarted || typeof document === 'undefined') return
    isMobileRef.current = isMobileDevice()
    const onFs = () => {
      if (examEndedRef.current || examTerminatedRef.current || violationRef.current) return
      const fs = !!((document as any).fullscreenElement || (document as any).webkitFullscreenElement)
      setFullscreen(fs)
      if (fs) { wasFullscreenRef.current = true; setShowFullscreenPrompt(false); return }
      if (isMobileRef.current) return
      if (!wasFullscreenRef.current) return
      if (isSystemSleepRef.current) return
      if (isInputFocused()) { setShowFullscreenPrompt(true); return }
      const now = Date.now()
      if (now - lastFullscreenExitTimeRef.current < 5000) return
      lastFullscreenExitTimeRef.current = now
      const n = fullscreenExitsRef.current + 1
      fullscreenExitsRef.current = n; setFullscreenExits(n)
      saveSecurityState()
      persistViolation('fullscreen', n)
      if (n === 1) { toast.warning(`Fullscreen exit (${n}/${FULLSCREEN_EXIT_LIMIT})`); setShowFullscreenPrompt(true) }
      else if (n === 2) { toast.error(`Final warning! Fullscreen exit (${n}/${FULLSCREEN_EXIT_LIMIT})`); setShowFullscreenPrompt(true) }
      else if (n >= FULLSCREEN_EXIT_LIMIT) triggerViolation("Fullscreen exit limit exceeded")
    }
    document.addEventListener('fullscreenchange', onFs)
    document.addEventListener('webkitfullscreenchange', onFs as any)
    return () => {
      document.removeEventListener('fullscreenchange', onFs)
      document.removeEventListener('webkitfullscreenchange', onFs as any)
    }
  }, [examStarted, persistViolation, triggerViolation, saveSecurityState, examEndedRef])

  // ── Window blur (no double-count, 2s confirm, 3 blurs = 1 tab strike) ──
  useEffect(() => {
    if (!examStarted || typeof window === 'undefined') return
    const onBlur = () => {
      if (examEndedRef.current || examTerminatedRef.current || violationRef.current) return
      if (isSystemSleepRef.current) return
      try { if (document.hidden) return } catch {}
      const now = Date.now()
      if (now - lastBlurTimeRef.current < 3000) return
      lastBlurTimeRef.current = now
      if (blurTimeoutRef.current) clearTimeout(blurTimeoutRef.current)
      blurTimeoutRef.current = setTimeout(() => {
        blurTimeoutRef.current = null
        if (examEndedRef.current || examTerminatedRef.current || violationRef.current) return
        try {
          if (document.hidden) return
          if (document.hasFocus && document.hasFocus()) return
        } catch {}
        blurCountRef.current += 1
        const c = blurCountRef.current
        if (c === 1) toast.warning("Window lost focus – do not leave exam", { id: 'blur-warn' })
        else if (c === 2) toast.error("Final warning! Focus lost again", { id: 'blur-warn' })
        else if (c >= 3) {
          blurCountRef.current = 0
          const tNow = Date.now()
          if (tNow - lastTabSwitchTimeRef.current < 5000) return
          lastTabSwitchTimeRef.current = tNow
          const n = tabSwitchesRef.current + 1
          tabSwitchesRef.current = n; setTabSwitches(n)
          saveSecurityState()
          persistViolation('tab', n)
          if (n >= TAB_SWITCH_LIMIT) triggerViolation("Window focus lost multiple times")
          else toast.error(`Focus violation (${n}/${TAB_SWITCH_LIMIT})`, { id: 'blur-convert' })
        }
      }, 2000)
    }
    const onFocus = () => {
      if (blurTimeoutRef.current) { clearTimeout(blurTimeoutRef.current); blurTimeoutRef.current = null }
      lastUserActivityRef.current = Date.now()
    }
    window.addEventListener('blur', onBlur)
    window.addEventListener('focus', onFocus)
    return () => {
      window.removeEventListener('blur', onBlur)
      window.removeEventListener('focus', onFocus)
      if (blurTimeoutRef.current) { clearTimeout(blurTimeoutRef.current); blurTimeoutRef.current = null }
    }
  }, [examStarted, persistViolation, triggerViolation, saveSecurityState, examEndedRef])

  // ── Network (warn + sync, NEVER terminate) ──
  useEffect(() => {
    if (!examStarted) return
    const onOnline = async () => {
      setIsOnline(true)
      try { toast.success("Network restored – syncing…", { id: 'net-status' }) } catch {}
      try { await syncPendingUpdates() } catch {}
    }
    const onOffline = () => {
      setIsOnline(false)
      const now = Date.now()
      if (now - lastNetworkWarningRef.current < 30000) return
      lastNetworkWarningRef.current = now
      const n = networkWarningsRef.current + 1
      networkWarningsRef.current = n; setNetworkWarnings(n)
      saveSecurityState()
      persistViolation('network', n)
      if (n === 1) toast.warning("Offline – answers saved locally", { duration: 5000 })
      else toast.warning(`Still offline (${n}) – keep working`, { id: 'net-warn' })
    }
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    if (typeof navigator !== 'undefined' && navigator.onLine) syncPendingUpdates().catch(() => {})
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [examStarted, syncPendingUpdates, persistViolation, saveSecurityState])

  // ── beforeunload + pagehide (iOS) ──
  useEffect(() => {
    if (!examStarted) return
    const onBefore = (e: BeforeUnloadEvent) => {
      if (examEndedRef.current || examTerminatedRef.current || isSystemSleepRef.current) return
      saveSecurityState()
      e.preventDefault()
      e.returnValue = "You have an exam in progress! Are you sure you want to leave?"
      return e.returnValue
    }
    const onHide = () => {
      if (examEndedRef.current || examTerminatedRef.current) return
      saveSecurityState()
    }
    const onVis = () => { try { if (document.hidden) saveSecurityState() } catch {} }
    window.addEventListener('beforeunload', onBefore)
    window.addEventListener('pagehide', onHide)
    document.addEventListener('visibilitychange', onVis)
    return () => {
      window.removeEventListener('beforeunload', onBefore)
      window.removeEventListener('pagehide', onHide)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [examStarted, saveSecurityState, examEndedRef])

  // ── Keyboard: block copy/paste/print/devtools, allow typing + undo ──
  useEffect(() => {
    if (!examStarted) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (examEndedRef.current || examTerminatedRef.current || isSystemSleepRef.current) return
      const key = e.key
      const lower = key.toLowerCase()
      const mod = e.ctrlKey || e.metaKey
      if (key === 'PrintScreen') {
        e.preventDefault()
        try { (navigator as any).clipboard?.writeText('').catch(() => {}) } catch {}
        toast.warning("Screenshots disabled during exam")
        return
      }
      if (key === 'F5' || key === 'F12' || key === 'F11') {
        e.preventDefault(); e.stopPropagation()
        toast.warning("This key is disabled during exam", { id: 'fkey-block' })
        return
      }
      if (mod && e.shiftKey && ['i', 'j', 'c', 'k', 'm', 'u', 'e'].includes(lower)) {
        e.preventDefault(); e.stopPropagation()
        toast.warning("Developer tools disabled", { id: 'devtools-block' })
        return
      }
      if (mod && ['p', 'u', 's'].includes(lower)) {
        e.preventDefault()
        toast.warning("This shortcut is disabled during exam")
        return
      }
      if (mod && lower === 'r') {
        e.preventDefault()
        toast.warning("Refresh disabled – use exam navigation")
        return
      }
      // Block copy/cut/paste globally (question card + theory input)
      if (mod && ['c', 'x', 'v'].includes(lower)) {
        e.preventDefault(); e.stopPropagation()
        if (lower === 'v') toast.warning("Pasting is disabled during exam", { id: 'paste-block' })
        else toast.warning("Copying is disabled during exam", { id: 'copy-block' })
        return
      }
      // Allow: Ctrl+A (select), Ctrl+Z/Y (undo/redo), arrows, typing
    }
    const onKeyUp = (e: KeyboardEvent) => {
      if (examEndedRef.current || examTerminatedRef.current) return
      if (e.key === 'PrintScreen') {
        e.preventDefault()
        try { (navigator as any).clipboard?.writeText('').catch(() => {}) } catch {}
      }
    }
    document.addEventListener('keydown', onKeyDown, true)
    document.addEventListener('keyup', onKeyUp, true)
    return () => {
      document.removeEventListener('keydown', onKeyDown, true)
      document.removeEventListener('keyup', onKeyUp, true)
    }
  }, [examStarted, examEndedRef])

  // ── Context menu blocked ──
  useEffect(() => {
    if (!examStarted) return
    const onCtx = (e: Event) => {
      if (examEndedRef.current || examTerminatedRef.current || isSystemSleepRef.current) return
      e.preventDefault()
    }
    document.addEventListener('contextmenu', onCtx, true)
    return () => document.removeEventListener('contextmenu', onCtx, true)
  }, [examStarted, examEndedRef])

  // ── Anti copy/cut/paste/drag (covers mouse, menu, mobile long-press) ──
  useEffect(() => {
    if (!examStarted) return
    const blockCopy = (e: ClipboardEvent) => {
      if (examEndedRef.current || examTerminatedRef.current) return
      e.preventDefault()
      try { e.clipboardData?.setData('text/plain', '') } catch {}
      toast.warning("Copying is disabled during exam", { id: 'copy-block', duration: 2000 })
    }
    const blockCut = (e: ClipboardEvent) => {
      if (examEndedRef.current || examTerminatedRef.current) return
      e.preventDefault()
      try { e.clipboardData?.setData('text/plain', '') } catch {}
      toast.warning("Cutting is disabled during exam", { id: 'copy-block', duration: 2000 })
    }
    const blockPaste = (e: ClipboardEvent) => {
      if (examEndedRef.current || examTerminatedRef.current) return
      e.preventDefault()
      toast.warning("Pasting is disabled – type your answer", { id: 'paste-block', duration: 2500 })
    }
    const blockDrag = (e: DragEvent) => {
      if (examEndedRef.current || examTerminatedRef.current) return
      e.preventDefault()
    }
    document.addEventListener('copy', blockCopy, true)
    document.addEventListener('cut', blockCut, true)
    document.addEventListener('paste', blockPaste, true)
    document.addEventListener('dragstart', blockDrag, true)
    document.addEventListener('drop', blockDrag, true)
    return () => {
      document.removeEventListener('copy', blockCopy, true)
      document.removeEventListener('cut', blockCut, true)
      document.removeEventListener('paste', blockPaste, true)
      document.removeEventListener('dragstart', blockDrag, true)
      document.removeEventListener('drop', blockDrag, true)
    }
  }, [examStarted, examEndedRef])

  const enterFullscreen = useCallback(async () => {
    try {
      if (typeof document === 'undefined') return
      const elem = document.documentElement as any
      if (document.fullscreenElement || elem.webkitFullscreenElement) {
        setFullscreen(true); setShowFullscreenPrompt(false); return
      }
      if (isMobileDevice()) {
        try {
          if (elem.requestFullscreen) { await elem.requestFullscreen(); setFullscreen(true) }
        } catch {}
        setShowFullscreenPrompt(false)
        return
      }
      if (elem.requestFullscreen) await elem.requestFullscreen()
      else if (elem.webkitRequestFullscreen) await elem.webkitRequestFullscreen()
      else throw new Error('Fullscreen not supported')
      wasFullscreenRef.current = true
      setFullscreen(true)
      setShowFullscreenPrompt(false)
      toast.success("Fullscreen mode active")
    } catch (e) {
      console.error('Fullscreen failed:', e)
      if (!isMobileDevice()) {
        toast.error("Failed to enter fullscreen – please allow or press F11")
        setShowFullscreenPrompt(true)
      } else setShowFullscreenPrompt(false)
    }
  }, [])

  return {
    tabSwitches,
    fullscreenExits,
    fullscreen,
    setFullscreen,
    showFullscreenPrompt,
    setShowFullscreenPrompt,
    securityViolated,
    examTerminated,
    enterFullscreen,
    isOnline,
    networkWarnings,
    isSystemSleeping,
    displayOffCount,
    pendingUpdates: (() => {
      try {
        if (typeof window === 'undefined') return 0
        const pending: PendingUpdate[] = JSON.parse(localStorage.getItem('pending_exam_updates') || '[]')
        return pending.length
      } catch { return 0 }
    })()
  }
}