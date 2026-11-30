// src/app/student/exam/[id]/hooks/useExtraTimeSync.ts
"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { toast } from "sonner";
import { fetchAttemptExtraSnapshot } from "../services/examSubmissionService";

interface UseExtraTimeSyncOptions {
  attemptId: string | undefined;
  enabled: boolean;
  examEndedRef: React.MutableRefObject<boolean>;
  initialExtraMinutes: number;
  pollIntervalMs?: number;
  onExtraTimeGranted?: (newTotalMinutes: number, deltaMinutes: number) => void;
}

export interface UseExtraTimeSyncReturn {
  extraMinutes: number;
  refresh: () => Promise<void>;
}

export function useExtraTimeSync({
  attemptId,
  enabled,
  examEndedRef,
  initialExtraMinutes,
  pollIntervalMs = 60_000,
  onExtraTimeGranted,
}: UseExtraTimeSyncOptions): UseExtraTimeSyncReturn {
  const [extraMinutes, setExtraMinutes] = useState<number>(initialExtraMinutes);
  const lastAppliedRef = useRef<number>(initialExtraMinutes);
  const grantCallbackRef = useRef(onExtraTimeGranted);
  const isFetchingRef = useRef(false);
  const lastFetchTimeRef = useRef(0);

  useEffect(() => {
    grantCallbackRef.current = onExtraTimeGranted;
  }, [onExtraTimeGranted]);

  useEffect(() => {
    if (initialExtraMinutes > lastAppliedRef.current) {
      lastAppliedRef.current = initialExtraMinutes;
      setExtraMinutes(initialExtraMinutes);
    }
  }, [initialExtraMinutes]);

  const applyNewTotal = useCallback((next: number, _source: string) => {
    const prev = lastAppliedRef.current;
    if (next === prev) return;
    if (next < prev) {
      lastAppliedRef.current = next;
      setExtraMinutes(next);
      return;
    }
    const delta = next - prev;
    lastAppliedRef.current = next;
    setExtraMinutes(next);

    if (examEndedRef.current) examEndedRef.current = false;

    toast.success(
      `⏱️ ${delta} extra minute${delta !== 1 ? "s" : ""} granted! Your timer has been extended.`,
      { duration: 5000 }
    );
    grantCallbackRef.current?.(next, delta);
  }, [examEndedRef]);

  const refresh = useCallback(async () => {
    // If exam has already concluded, stop making calls
    if (!attemptId || !enabled || examEndedRef.current || isFetchingRef.current) return;

    // Throttle focus/visibility refreshes to at most once every 30 seconds
    const now = Date.now();
    if (now - lastFetchTimeRef.current < 30_000) return;

    isFetchingRef.current = true;
    lastFetchTimeRef.current = now;

    try {
      const snap = await fetchAttemptExtraSnapshot(attemptId);
      if (snap && Number.isFinite(snap.extraTimeMinutes)) {
        applyNewTotal(snap.extraTimeMinutes, "refresh");
      }
    } catch {
      // Fail silently to avoid breaking active exam flow
    } finally {
      isFetchingRef.current = false;
    }
  }, [attemptId, enabled, examEndedRef, applyNewTotal]);

  useEffect(() => {
    if (!attemptId || !enabled) return;

    const intervalId = setInterval(() => {
      if (!examEndedRef.current) {
        void refresh();
      }
    }, pollIntervalMs);

    return () => clearInterval(intervalId);
  }, [attemptId, enabled, examEndedRef, pollIntervalMs, refresh]);

  useEffect(() => {
    if (!attemptId || !enabled) return;

    const onVisible = () => {
      if (document.visibilityState === "visible" && !examEndedRef.current) {
        void refresh();
      }
    };

    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);

    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, [attemptId, enabled, examEndedRef, refresh]);

  return { extraMinutes, refresh };
}