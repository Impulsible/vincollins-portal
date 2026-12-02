// src/app/student/exam/[id]/hooks/useAutoSave.ts

"use client"

import { useState, useEffect, useRef, useCallback } from "react"
import { createClient } from "@/lib/supabase/client"

interface UseAutoSaveProps {
  attemptId: string | undefined
  isActive: boolean
  answers: Record<string, string>
  questions: any[]
  examEndedRef: React.MutableRefObject<boolean>
  interval?: number
  onRestoreBackup?: (restoredAnswers: Record<string, string>) => void
}

const STORAGE_PREFIX = "exam_backup_"

// ── Exported Recovery Utilities for Resume ─────────────────────────────────

/**
 * Retrieves cached local answers if the student resumes after a disconnect or crash.
 */
export function getExamBackup(attemptId: string): Record<string, string> | null {
  if (typeof window === "undefined" || !attemptId) return null
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${attemptId}`)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    return parsed?.answers || null
  } catch {
    return null
  }
}

/**
 * Clears the local backup once the exam has been successfully submitted.
 */
export function clearExamBackup(attemptId: string): void {
  if (typeof window === "undefined" || !attemptId) return
  try {
    localStorage.removeItem(`${STORAGE_PREFIX}${attemptId}`)
  } catch {}
}

/**
 * Merges database answers with local backup on resume.
 * Prefers local answers if they are longer or more recent.
 */
export function restoreExamAnswers(
  attemptId: string,
  remoteAnswers: Record<string, string> = {}
): Record<string, string> {
  const local = getExamBackup(attemptId)
  if (!local) return remoteAnswers

  const merged = { ...remoteAnswers }
  for (const [qId, localVal] of Object.entries(local)) {
    const remoteVal = merged[qId] || ""
    // If local has an answer and remote is empty or shorter, keep the local version
    if (localVal && String(localVal).trim().length >= String(remoteVal).trim().length) {
      merged[qId] = localVal
    }
  }
  return merged
}

// ── Main Hook ──────────────────────────────────────────────────────────────

export function useAutoSave({
  attemptId,
  isActive,
  answers,
  questions,
  examEndedRef,
  interval = 30000,
  onRestoreBackup,
}: UseAutoSaveProps) {
  const [autoSaving, setAutoSaving] = useState(false)
  const [lastSaved, setLastSaved] = useState<Date | null>(null)
  
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const pendingSaveRef = useRef<boolean>(false)
  const lastAnswersRef = useRef<string>("")
  const isMountedRef = useRef(true)
  const isSavingRef = useRef(false)
  const restoredOnceRef = useRef(false)

  // Keep latest state in refs so saveAnswers reference never changes
  const answersRef = useRef(answers)
  answersRef.current = answers

  const questionsRef = useRef(questions)
  questionsRef.current = questions

  // 1. Instant local persistence (0ms delay, synchronous, offline-safe)
  const persistToLocal = useCallback((currentAnswers: Record<string, string>) => {
    if (!attemptId || typeof window === "undefined" || examEndedRef.current) return
    try {
      localStorage.setItem(
        `${STORAGE_PREFIX}${attemptId}`,
        JSON.stringify({
          attemptId,
          answers: currentAnswers,
          timestamp: Date.now(),
        })
      )
    } catch (e) {
      console.warn("[AutoSave] Local storage full or unavailable:", e)
    }
  }, [attemptId, examEndedRef])

  // 2. Separate objective choices from theory answers
  const partitionAnswers = useCallback((currentAnswers: Record<string, string>) => {
    const objectiveAnswers: Record<string, string> = {}
    const theoryAnswers: Record<string, string> = {}
    const qList = questionsRef.current || []

    for (let i = 0; i < qList.length; i++) {
      const q = qList[i]
      const ans = currentAnswers[q.id] || ""
      if (q.type === "theory") {
        theoryAnswers[q.id] = ans
      } else {
        objectiveAnswers[q.id] = ans
      }
    }

    return { objectiveAnswers, theoryAnswers }
  }, [])

  // 3. Remote Supabase Update
  const saveAnswers = useCallback(async (force = false) => {
    if (!attemptId || !isActive || examEndedRef.current) return

    const currentAnswers = answersRef.current
    const answersStr = JSON.stringify(currentAnswers)

    if (!force && answersStr === lastAnswersRef.current) return
    if (isSavingRef.current && !force) {
      pendingSaveRef.current = true
      return
    }

    // Always mirror locally before attempting network call
    persistToLocal(currentAnswers)

    // If completely offline, don't stall the thread trying to reach the network
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      pendingSaveRef.current = true
      return
    }

    isSavingRef.current = true
    if (isMountedRef.current) setAutoSaving(true)

    try {
      const { objectiveAnswers, theoryAnswers } = partitionAnswers(currentAnswers)
      const supabase = createClient()

      const { error } = await supabase
        .from("exam_attempts")
        .update({
          answers: objectiveAnswers,
          theory_answers: theoryAnswers,
          updated_at: new Date().toISOString(),
        })
        .eq("id", attemptId)
        .is("submitted_at", null) // Atomic: never overwrite a submitted attempt

      if (error) {
        console.warn("[AutoSave] Supabase save deferred:", error.message)
        pendingSaveRef.current = true
        return
      }

      lastAnswersRef.current = answersStr
      if (isMountedRef.current) setLastSaved(new Date())
      pendingSaveRef.current = false
    } catch (err) {
      console.warn("[AutoSave] Network error during save:", err)
      pendingSaveRef.current = true
    } finally {
      isSavingRef.current = false
      if (isMountedRef.current) {
        setAutoSaving(false)
      }
    }
  }, [attemptId, isActive, examEndedRef, partitionAnswers, persistToLocal])

  // 4. Initial resume check: if local backup has more answers, restore them
  useEffect(() => {
    if (!attemptId || restoredOnceRef.current || !onRestoreBackup) return

    const backup = getExamBackup(attemptId)
    if (backup && Object.keys(backup).length > 0) {
      const currentKeys = Object.keys(answers || {})
      const backupKeys = Object.keys(backup)

      // If local backup has answers that the remote DB didn't provide
      if (backupKeys.length > currentKeys.length || currentKeys.length === 0) {
        restoredOnceRef.current = true
        onRestoreBackup(backup)
      }
    }
  }, [attemptId, answers, onRestoreBackup])

  // 5. Debounced auto-save (Local is immediate; Remote is 2 seconds after typing stops)
  useEffect(() => {
    if (!isActive || !attemptId || examEndedRef.current) {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current)
        saveTimeoutRef.current = null
      }
      return
    }

    // Save to local storage immediately on change
    persistToLocal(answers)

    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current)
    }

    saveTimeoutRef.current = setTimeout(() => {
      saveAnswers()
    }, 2000)

    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current)
        saveTimeoutRef.current = null
      }
    }
  }, [answers, isActive, attemptId, saveAnswers, examEndedRef, persistToLocal])

  // 6. Fallback periodic sync (every 30 seconds if pending changes exist)
  useEffect(() => {
    if (!isActive || !attemptId || examEndedRef.current) return

    const intervalId = setInterval(() => {
      if (pendingSaveRef.current) {
        saveAnswers(true)
      }
    }, interval)

    return () => {
      clearInterval(intervalId)
    }
  }, [isActive, attemptId, interval, saveAnswers, examEndedRef])

  // 7. Flush immediately when network reconnects
  useEffect(() => {
    const handleOnline = () => {
      if (pendingSaveRef.current) {
        saveAnswers(true)
      }
    }

    window.addEventListener("online", handleOnline)
    return () => window.removeEventListener("online", handleOnline)
  }, [saveAnswers])

  // 8. Mobile & Desktop crash protection: beforeunload, pagehide, visibilitychange
  useEffect(() => {
    const flushEmergencySave = () => {
      if (isActive && attemptId && !examEndedRef.current) {
        const currentAnswers = answersRef.current
        persistToLocal(currentAnswers)

        const answersStr = JSON.stringify(currentAnswers)
        if (answersStr !== lastAnswersRef.current) {
          try {
            const blob = new Blob(
              [
                JSON.stringify({
                  attemptId,
                  answers: currentAnswers,
                  timestamp: Date.now(),
                }),
              ],
              { type: "application/json" }
            )
            navigator.sendBeacon("/api/save-exam-progress", blob)
          } catch {}
        }
      }
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        flushEmergencySave()
      }
    }

    window.addEventListener("beforeunload", flushEmergencySave)
    window.addEventListener("pagehide", flushEmergencySave)
    document.addEventListener("visibilitychange", handleVisibilityChange)

    return () => {
      window.removeEventListener("beforeunload", flushEmergencySave)
      window.removeEventListener("pagehide", flushEmergencySave)
      document.removeEventListener("visibilitychange", handleVisibilityChange)
    }
  }, [isActive, attemptId, examEndedRef, persistToLocal])

  useEffect(() => {
    isMountedRef.current = true
    return () => {
      isMountedRef.current = false
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current)
        saveTimeoutRef.current = null
      }
    }
  }, [])

  const forceSave = useCallback(async () => {
    await saveAnswers(true)
  }, [saveAnswers])

  return {
    autoSaving,
    lastSaved,
    forceSave,
    hasPendingSave: pendingSaveRef.current,
  }
}