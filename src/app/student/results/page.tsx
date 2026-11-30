/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import React, { useState, useEffect, useCallback, memo, useMemo } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { Header } from "@/components/layout/header";
import { StudentSidebar } from "@/components/student/StudentSidebar";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import {
  Loader2,
  Award,
  CheckCircle2,
  XCircle,
  Search,
  TrendingUp,
  TrendingDown,
  Target,
  Trophy,
  ChevronRight,
  GraduationCap,
  BarChart3,
  Filter,
  ArrowUpDown,
  FileText,
  RefreshCw,
  Home,
  ArrowLeft,
  Activity,
  Clock,
  Sparkles,
  ArrowUpRight,
  ChevronDown,
  Calendar,
} from "lucide-react";
import { format } from "date-fns";
import Link from "next/link";

// ─── Types ───────────────────────────────────────────
interface StudentProfile {
  id: string;
  full_name: string;
  first_name?: string;
  last_name?: string;
  email: string;
  class: string;
  department: string;
  vin_id?: string;
  photo_url?: string;
}

interface ExamResult {
  id: string;
  exam_id: string;
  exam_title: string;
  exam_subject: string;
  status: string;
  percentage: number;
  total_score: number;
  total_marks: number;
  objective_score?: number;
  objective_total?: number;
  theory_score?: number;
  theory_total?: number;
  ca1_score?: number;
  ca2_score?: number;
  has_ca?: boolean;
  is_passed: boolean;
  started_at: string;
  completed_at?: string;
  attempt_number: number;
  passing_percentage?: number;
  grade?: string;
  term?: string;
  academic_year?: string;
}

interface SubjectPerformance {
  subject: string;
  averageScore: number;
  examsTaken: number;
  bestScore: number;
  lowestScore: number;
  grade: string;
}

const isTermMatch = (term1?: string, term2?: string) => {
  if (!term1 || !term2) return false;
  const t1 = term1.toLowerCase().trim();
  const t2 = term2.toLowerCase().trim();
  if (t1 === t2) return true;
  if (t1.includes("third") || t1.includes("3rd") || t1 === "3")
    return t2.includes("third") || t2.includes("3rd") || t2 === "3";
  if (t1.includes("second") || t1.includes("2nd") || t1 === "2")
    return t2.includes("second") || t2.includes("2nd") || t2 === "2";
  if (t1.includes("first") || t1.includes("1st") || t1 === "1")
    return t2.includes("first") || t2.includes("1st") || t2 === "1";
  return false;
};

const getWAECGrade = (p: number): string => {
  const percentage = Number(p) || 0;
  if (percentage >= 75) return "A1";
  if (percentage >= 70) return "B2";
  if (percentage >= 65) return "B3";
  if (percentage >= 60) return "C4";
  if (percentage >= 55) return "C5";
  if (percentage >= 50) return "C6";
  if (percentage >= 45) return "D7";
  if (percentage >= 40) return "E8";
  return "F9";
};

type GradeStyle = {
  grade: string;
  label: string;
  text: string;
  textDark: string;
  bg: string;
  bgSolid: string;
  border: string;
  ring: string;
  gradient: string;
  shadow: string;
};

const getGrade = (p: number): GradeStyle => {
  const percentage = Number(p) || 0;
  if (percentage >= 75)
    return {
      grade: "A1",
      label: "Excellent",
      text: "text-emerald-700",
      textDark: "text-emerald-400",
      bg: "bg-emerald-100",
      bgSolid: "bg-emerald-500",
      border: "border-emerald-300",
      ring: "ring-emerald-200",
      gradient: "from-emerald-500 to-teal-600",
      shadow: "shadow-emerald-500/25",
    };
  if (percentage >= 70)
    return {
      grade: "B2",
      label: "Very Good",
      text: "text-blue-700",
      textDark: "text-blue-400",
      bg: "bg-blue-100",
      bgSolid: "bg-blue-500",
      border: "border-blue-300",
      ring: "ring-blue-200",
      gradient: "from-blue-500 to-indigo-600",
      shadow: "shadow-blue-500/25",
    };
  if (percentage >= 65)
    return {
      grade: "B3",
      label: "Good",
      text: "text-sky-700",
      textDark: "text-sky-400",
      bg: "bg-sky-100",
      bgSolid: "bg-sky-500",
      border: "border-sky-300",
      ring: "ring-sky-200",
      gradient: "from-sky-500 to-blue-600",
      shadow: "shadow-sky-500/25",
    };
  if (percentage >= 60)
    return {
      grade: "C4",
      label: "Credit",
      text: "text-cyan-700",
      textDark: "text-cyan-400",
      bg: "bg-cyan-100",
      bgSolid: "bg-cyan-500",
      border: "border-cyan-300",
      ring: "ring-cyan-200",
      gradient: "from-cyan-500 to-teal-600",
      shadow: "shadow-cyan-500/25",
    };
  if (percentage >= 55)
    return {
      grade: "C5",
      label: "Credit",
      text: "text-teal-700",
      textDark: "text-teal-400",
      bg: "bg-teal-100",
      bgSolid: "bg-teal-500",
      border: "border-teal-300",
      ring: "ring-teal-200",
      gradient: "from-teal-500 to-emerald-600",
      shadow: "shadow-teal-500/25",
    };
  if (percentage >= 50)
    return {
      grade: "C6",
      label: "Credit",
      text: "text-amber-700",
      textDark: "text-amber-400",
      bg: "bg-amber-100",
      bgSolid: "bg-amber-500",
      border: "border-amber-300",
      ring: "ring-amber-200",
      gradient: "from-amber-500 to-orange-600",
      shadow: "shadow-amber-500/25",
    };
  if (percentage >= 45)
    return {
      grade: "D7",
      label: "Pass",
      text: "text-orange-700",
      textDark: "text-orange-400",
      bg: "bg-orange-100",
      bgSolid: "bg-orange-500",
      border: "border-orange-300",
      ring: "ring-orange-200",
      gradient: "from-orange-500 to-red-600",
      shadow: "shadow-orange-500/25",
    };
  if (percentage >= 40)
    return {
      grade: "E8",
      label: "Pass",
      text: "text-yellow-700",
      textDark: "text-yellow-400",
      bg: "bg-yellow-100",
      bgSolid: "bg-yellow-500",
      border: "border-yellow-300",
      ring: "ring-yellow-200",
      gradient: "from-yellow-500 to-amber-600",
      shadow: "shadow-yellow-500/25",
    };
  return {
    grade: "F9",
    label: "Needs Work",
    text: "text-red-700",
    textDark: "text-red-400",
    bg: "bg-red-100",
    bgSolid: "bg-red-500",
    border: "border-red-300",
    ring: "ring-red-200",
    gradient: "from-red-500 to-rose-600",
    shadow: "shadow-red-500/25",
  };
};

const getSimpleGrade = (p: number) => {
  const percentage = Number(p) || 0;
  if (percentage >= 80)
    return {
      grade: "A",
      label: "Excellent",
      gradient: "from-emerald-400 to-teal-500",
      text: "text-emerald-600 dark:text-emerald-400",
      border: "border-emerald-400/50 dark:border-emerald-800",
    };
  if (percentage >= 70)
    return {
      grade: "B",
      label: "Very Good",
      gradient: "from-blue-400 to-indigo-500",
      text: "text-blue-600 dark:text-blue-400",
      border: "border-blue-400/50 dark:border-blue-800",
    };
  if (percentage >= 60)
    return {
      grade: "C",
      label: "Good",
      gradient: "from-amber-400 to-orange-500",
      text: "text-amber-600 dark:text-amber-400",
      border: "border-amber-400/50 dark:border-amber-800",
    };
  if (percentage >= 50)
    return {
      grade: "P",
      label: "Pass",
      gradient: "from-orange-400 to-red-500",
      text: "text-orange-600 dark:text-orange-400",
      border: "border-orange-400/50 dark:border-orange-800",
    };
  return {
    grade: "F",
    label: "Needs Work",
    gradient: "from-red-400 to-rose-500",
    text: "text-red-600 dark:text-red-400",
    border: "border-red-400/50 dark:border-red-800",
  };
};

const formatProfileForHeader = (profile: StudentProfile | null) => {
  if (!profile) return undefined;
  return {
    id: profile.id,
    name: profile.full_name,
    firstName:
      profile.first_name || profile.full_name?.split(" ")[0] || "Student",
    email: profile.email,
    role: "student" as const,
    avatar: profile.photo_url || undefined,
    isAuthenticated: true,
  };
};

const getInitials = (name: string) => {
  if (!name) return "S";
  const p = name.split(" ");
  return p.length === 1
    ? p[0][0].toUpperCase()
    : (p[0][0] + p[1][0]).toUpperCase();
};

const formatDate = (d?: string) =>
  d ? format(new Date(d), "MMM dd, yyyy") : "N/A";
const formatTime = (d?: string) => (d ? format(new Date(d), "hh:mm a") : "");

const TERMS = [
  { value: "first", label: "First Term" },
  { value: "second", label: "Second Term" },
  { value: "third", label: "Third Term" },
];

const getTermLabel = (value: string) => {
  const found = TERMS.find((t) => isTermMatch(t.value, value));
  return found ? found.label : value;
};

const getAvailableSessions = (currentSession: string): string[] => {
  if (!currentSession) return ["2025/2026", "2026/2027"];
  const year = parseInt(currentSession.split("/")[0]) || 2025;
  return [
    `${year - 1}/${year}`,
    `${year}/${year + 1}`,
    `${year + 1}/${year + 2}`,
  ];
};

const SETTINGS_CACHE_KEY = "vc_school_settings_term_session";
const SETTINGS_CACHE_TTL = 10 * 60 * 1000; // 10 minutes

async function fetchCurrentTermAndSession(): Promise<{
  term: string;
  session: string;
}> {
  try {
    if (typeof window !== "undefined") {
      const cached = sessionStorage.getItem(SETTINGS_CACHE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Date.now() - parsed.ts < SETTINGS_CACHE_TTL) {
          return { term: parsed.term, session: parsed.session };
        }
      }
    }

    const { data: settings } = await supabase
      .from("school_settings")
      .select("current_term, current_session")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    const res = {
      term: settings?.current_term || "first",
      session: settings?.current_session || "2025/2026",
    };

    if (typeof window !== "undefined") {
      sessionStorage.setItem(
        SETTINGS_CACHE_KEY,
        JSON.stringify({ ...res, ts: Date.now() })
      );
    }
    return res;
  } catch {
    return { term: "first", session: "2025/2026" };
  }
}

const StatTile = memo(function StatTile({
  label,
  value,
  icon: Icon,
  tone,
  subtitle,
  delay = 0,
  trend,
}: {
  label: string;
  value: string | number;
  icon: any;
  tone: "blue" | "emerald" | "red" | "amber" | "purple" | "slate";
  subtitle?: string;
  delay?: number;
  trend?: "up" | "down" | null;
}) {
  const tones = {
    blue: {
      iconBg: "bg-blue-100 dark:bg-blue-950/50",
      iconColor: "text-blue-600 dark:text-blue-400",
      valueColor: "text-slate-900 dark:text-white",
      accent: "bg-blue-500",
    },
    emerald: {
      iconBg: "bg-emerald-100 dark:bg-emerald-950/50",
      iconColor: "text-emerald-600 dark:text-emerald-400",
      valueColor: "text-emerald-700 dark:text-emerald-400",
      accent: "bg-emerald-500",
    },
    red: {
      iconBg: "bg-red-100 dark:bg-red-950/50",
      iconColor: "text-red-600 dark:text-red-400",
      valueColor: "text-red-700 dark:text-red-400",
      accent: "bg-red-500",
    },
    amber: {
      iconBg: "bg-amber-100 dark:bg-amber-950/50",
      iconColor: "text-amber-600 dark:text-amber-400",
      valueColor: "text-amber-700 dark:text-amber-400",
      accent: "bg-amber-500",
    },
    purple: {
      iconBg: "bg-purple-100 dark:bg-purple-950/50",
      iconColor: "text-purple-600 dark:text-purple-400",
      valueColor: "text-purple-700 dark:text-purple-400",
      accent: "bg-purple-500",
    },
    slate: {
      iconBg: "bg-slate-100 dark:bg-slate-800",
      iconColor: "text-slate-500 dark:text-slate-400",
      valueColor: "text-slate-700 dark:text-slate-200",
      accent: "bg-slate-400",
    },
  };
  const t = tones[tone];
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.3 }}
      className="h-full"
    >
      <div className="relative bg-white dark:bg-slate-900 rounded-xl border border-slate-200/60 dark:border-slate-800 shadow-sm hover:shadow-md hover:border-slate-300 dark:hover:border-slate-700 transition-all duration-200 overflow-hidden group h-full">
        <div
          className={cn(
            "h-0.5 w-full",
            t.accent,
            "opacity-60 group-hover:opacity-100 transition-opacity"
          )}
        />
        <div className="p-3 sm:p-4">
          <div className="flex items-start justify-between gap-1.5 mb-1.5">
            <p className="text-[10px] sm:text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider leading-tight flex-1 min-w-0 truncate">
              {label}
            </p>
            <div
              className={cn(
                "h-6 w-6 sm:h-7 sm:w-7 rounded-lg flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform duration-200",
                t.iconBg
              )}
            >
              <Icon className={cn("w-3 h-3 sm:w-3.5 sm:h-3.5", t.iconColor)} />
            </div>
          </div>
          <p
            className={cn(
              "text-lg sm:text-xl lg:text-2xl font-black leading-none tracking-tight",
              t.valueColor
            )}
          >
            {value}
          </p>
          {subtitle && (
            <div className="flex items-center gap-0.5 mt-1">
              {trend === "up" && (
                <ArrowUpRight className="h-2.5 w-2.5 text-emerald-500 shrink-0" />
              )}
              <p className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold truncate">
                {subtitle}
              </p>
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
});

const SubjectTile = memo(function SubjectTile({
  perf,
  index,
  avgOverall,
  onClick,
}: {
  perf: SubjectPerformance;
  index: number;
  avgOverall: number;
  onClick?: () => void;
}) {
  const grade = getWAECGrade(perf.averageScore);
  const g = getGrade(perf.averageScore);
  const isAboveAvg = perf.averageScore >= avgOverall;
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.1 + index * 0.04, duration: 0.3 }}
      onClick={onClick}
      className="group cursor-pointer h-full"
    >
      <div className="relative bg-white dark:bg-slate-900 rounded-xl border border-slate-200/60 dark:border-slate-800 shadow-sm hover:shadow-lg hover:border-slate-300 dark:hover:border-slate-700 transition-all duration-200 overflow-hidden h-full">
        <div className={cn("h-1 w-full bg-gradient-to-r", g.gradient)} />
        <div className="p-3">
          <div className="flex items-start justify-between gap-1.5 mb-2">
            <div className="flex-1 min-w-0">
              <p className="font-bold text-xs sm:text-sm text-slate-900 dark:text-slate-100 leading-tight line-clamp-2 break-words">
                {perf.subject}
              </p>
              <div className="flex items-center gap-1 mt-0.5 flex-wrap">
                <p className="text-[10px] text-slate-500 dark:text-slate-400 font-medium whitespace-nowrap">
                  {perf.examsTaken} record{perf.examsTaken !== 1 ? "s" : ""}
                </p>
                <span
                  className={cn(
                    "text-[9px] font-bold px-1 py-0.5 rounded whitespace-nowrap",
                    isAboveAvg
                      ? "text-emerald-600 bg-emerald-50 dark:text-emerald-400 dark:bg-emerald-950/40"
                      : "text-red-500 bg-red-50 dark:text-red-400 dark:bg-red-950/40"
                  )}
                >
                  {isAboveAvg ? "↑" : "↓"}
                </span>
              </div>
            </div>
            <div
              className={cn(
                "shrink-0 h-8 w-8 rounded-lg flex items-center justify-center border-2 shadow-sm dark:bg-slate-900",
                g.textDark.replace("text-", "border-")
              )}
            >
              <span
                className={cn(
                  "text-[10px] font-black leading-none",
                  g.textDark
                )}
              >
                {grade}
              </span>
            </div>
          </div>
          <div className="flex items-baseline gap-0.5 mb-1.5">
            <span
              className={cn(
                "text-xl font-black leading-none tracking-tight",
                g.textDark
              )}
            >
              {perf.averageScore}
            </span>
            <span
              className={cn("text-[10px] font-bold opacity-60", g.textDark)}
            >
              %
            </span>
          </div>
          <div className="relative w-full bg-slate-100 dark:bg-slate-800 rounded-full h-1.5 overflow-hidden mb-2">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${perf.averageScore}%` }}
              transition={{
                delay: 0.3 + index * 0.04,
                duration: 0.8,
                ease: "easeOut",
              }}
              className={cn("h-full rounded-full bg-gradient-to-r", g.gradient)}
            />
          </div>
          <div className="flex items-center justify-between text-[10px] font-semibold">
            <div className="flex items-center gap-0.5 text-emerald-600 dark:text-emerald-400">
              <TrendingUp className="h-2.5 w-2.5 shrink-0" />
              <span>{perf.bestScore}%</span>
            </div>
            <div className="flex items-center gap-0.5 text-red-500 dark:text-red-400">
              <TrendingDown className="h-2.5 w-2.5 shrink-0" />
              <span>{perf.lowestScore}%</span>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
});

const ResultRow = memo(function ResultRow({
  result,
  index,
  onClick,
}: {
  result: ExamResult;
  index: number;
  onClick: () => void;
}) {
  const percentage = Number(result.percentage) || 0;
  const grade = getWAECGrade(percentage);
  const g = getGrade(percentage);
  const isPending = result.status === "pending_theory";
  return (
    <motion.div
      initial={{ opacity: 0, x: -12 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.03, duration: 0.25 }}
    >
      <div
        onClick={onClick}
        className="relative bg-white dark:bg-slate-900 rounded-xl border border-slate-200/60 dark:border-slate-800 shadow-sm hover:shadow-md hover:border-slate-300 dark:hover:border-slate-700 active:scale-[0.99] transition-all duration-200 cursor-pointer group overflow-hidden"
      >
        <div className="flex items-stretch">
          <div
            className={cn(
              "w-1 shrink-0",
              isPending
                ? "bg-amber-400"
                : result.is_passed
                ? "bg-emerald-500"
                : "bg-red-500"
            )}
          />
          <div className="flex-1 p-3 sm:p-4 min-w-0">
            <div className="flex items-start gap-2.5 sm:gap-3">
              <div className="shrink-0">
                <div
                  className={cn(
                    "h-12 w-12 sm:h-14 sm:w-14 rounded-xl flex flex-col items-center justify-center border-2 shadow-sm",
                    g.bg,
                    g.border
                  )}
                >
                  <span
                    className={cn(
                      "text-[8px] sm:text-[9px] font-bold uppercase leading-none opacity-70",
                      g.text
                    )}
                  >
                    Grade
                  </span>
                  <span
                    className={cn(
                      "text-sm sm:text-base font-black leading-none mt-0.5",
                      g.text
                    )}
                  >
                    {grade}
                  </span>
                </div>
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100 leading-snug mb-1 line-clamp-2 break-words pr-2">
                  {result.exam_title}
                </h3>
                <div className="flex items-center gap-1 flex-wrap mb-1.5">
                  <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded whitespace-nowrap">
                    {result.exam_subject}
                  </span>
                  <span
                    className={cn(
                      "text-[11px] font-bold px-2 py-0.5 rounded flex items-center gap-0.5 whitespace-nowrap",
                      isPending
                        ? "bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400"
                        : result.is_passed
                        ? "bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400"
                        : "bg-red-100 dark:bg-red-950/40 text-red-700 dark:text-red-400"
                    )}
                  >
                    {isPending ? (
                      <>
                        <Clock className="h-2.5 w-2.5" />
                        Pending
                      </>
                    ) : result.is_passed ? (
                      <>
                        <CheckCircle2 className="h-2.5 w-2.5" />
                        Passed
                      </>
                    ) : (
                      <>
                        <XCircle className="h-2.5 w-2.5" />
                        Failed
                      </>
                    )}
                  </span>
                  {result.has_ca && (
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-purple-100 dark:bg-purple-950/40 text-purple-700 dark:text-purple-400 whitespace-nowrap">
                      CA: {result.ca1_score} | Obj: {result.objective_score}{" "}
                      {result.theory_score ? `| Th: ${result.theory_score}` : ""}
                    </span>
                  )}
                  {result.term && (
                    <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {getTermLabel(result.term)}
                    </span>
                  )}
                </div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-baseline gap-0.5">
                    <span
                      className={cn(
                        "text-lg sm:text-xl font-black leading-none",
                        g.textDark
                      )}
                    >
                      {percentage}
                    </span>
                    <span
                      className={cn("text-xs font-bold opacity-60", g.textDark)}
                    >
                      %
                    </span>
                  </div>
                  <div className="flex items-center gap-1 text-slate-400 dark:text-slate-500 group-hover:text-slate-700 dark:group-hover:text-slate-300 transition-colors">
                    <span className="text-[11px] font-semibold">View</span>
                    <ChevronRight className="h-3 w-3 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </div>
                <div className="relative w-full bg-slate-100 dark:bg-slate-800 rounded-full h-1.5 overflow-hidden mb-1.5">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${percentage}%` }}
                    transition={{
                      delay: 0.2 + index * 0.03,
                      duration: 0.6,
                      ease: "easeOut",
                    }}
                    className={cn(
                      "h-full rounded-full bg-gradient-to-r",
                      g.gradient
                    )}
                  />
                </div>
                <p className="text-[11px] text-slate-400 dark:text-slate-500 font-medium flex items-center gap-1 flex-wrap">
                  <Clock className="h-3 w-3 shrink-0" />
                  <span>{formatDate(result.completed_at)}</span>
                  {formatTime(result.completed_at) && (
                    <>
                      <span className="text-slate-300 dark:text-slate-600">·</span>
                      <span>{formatTime(result.completed_at)}</span>
                    </>
                  )}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
});

export default function StudentResultsPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [authChecking, setAuthChecking] = useState(true);
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [activeTab, setActiveTab] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [subjectFilter, setSubjectFilter] = useState<string>("all");
  const [sortOrder, setSortOrder] = useState<
    "newest" | "oldest" | "highest" | "lowest"
  >("newest");
  const [results, setResults] = useState<ExamResult[]>([]);
  const [filteredResults, setFilteredResults] = useState<ExamResult[]>([]);
  const [subjectPerformance, setSubjectPerformance] = useState<
    SubjectPerformance[]
  >([]);
  const [availableSubjects, setAvailableSubjects] = useState<string[]>([]);
  const [showAllSubjects, setShowAllSubjects] = useState(false);
  const [currentTerm, setCurrentTerm] = useState("");
  const [currentSession, setCurrentSession] = useState("");
  const [isLoadingTerm, setIsLoadingTerm] = useState(true);
  const [selectedTerm, setSelectedTerm] = useState("");
  const [selectedSession, setSelectedSession] = useState("");
  const [availableSessions, setAvailableSessions] = useState<string[]>([
    "2025/2026",
    "2026/2027",
  ]);
  const [stats, setStats] = useState({
    totalExams: 0,
    passedExams: 0,
    failedExams: 0,
    averageScore: 0,
    highestScore: 0,
    lowestScore: 100,
    pendingResults: 0,
  });

  useEffect(() => {
    let mounted = true;
    const loadTerm = async () => {
      const { term, session } = await fetchCurrentTermAndSession();
      if (!mounted) return;
      setCurrentTerm(term);
      setCurrentSession(session);
      setSelectedTerm(term);
      setSelectedSession(session);
      setAvailableSessions(getAvailableSessions(session));
      setIsLoadingTerm(false);
    };
    loadTerm();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    let m = true;
    const check = async () => {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (!session?.user) {
          if (m) window.location.replace("/portal");
          return;
        }

        const { data: pd } = await supabase
          .from("profiles")
          .select("id, full_name, first_name, last_name, email, class, department, vin_id, photo_url, role")
          .eq("id", session.user.id)
          .maybeSingle();

        if (!pd || pd.role !== "student") {
          toast.error("Access denied");
          router.push("/portal");
          return;
        }
        if (m) {
          setProfile({
            id: session.user.id,
            full_name: pd.full_name || "Student",
            first_name: pd.first_name,
            last_name: pd.last_name,
            email: pd.email || "",
            class: pd.class || "Not Assigned",
            department: pd.department || "General",
            vin_id: pd.vin_id,
            photo_url: pd.photo_url,
          });
          setAuthChecking(false);
        }
      } catch (e) {
        console.error(e);
        if (m) setAuthChecking(false);
      }
    };
    check();
    return () => {
      m = false;
    };
  }, [router]);

  const loadResults = useCallback(
    async (showToast = false) => {
      if (!profile?.id) return;
      if (!selectedTerm || !selectedSession) return;
      if (showToast) setRefreshing(true);
      else setLoading(true);

      try {
        const completedResults: ExamResult[] = [];

        // SOURCE A: ONLINE CBT EXAM ATTEMPTS (Explicit light projection)
        const { data: attemptsData } = await supabase
          .from("exam_attempts")
          .select("id, exam_id, status, objective_score, objective_total, theory_score, theory_total, attempt_number, started_at, submitted_at, created_at")
          .eq("student_id", profile.id)
          .order("created_at", { ascending: false });

        // Common CA Scores Fetch (Query once, reuse everywhere)
        const { data: caScoresData } = await supabase
          .from("ca_scores")
          .select("id, exam_id, subject, term, academic_year, session_year, ca1_score, ca2_score, ca_total, total_score, percentage, exam_score, grade, created_at")
          .eq("student_id", profile.id);

        if (attemptsData && attemptsData.length > 0) {
          const examIds = [
            ...new Set(attemptsData.map((a) => a.exam_id).filter(Boolean)),
          ];

          const { data: examsData } = await supabase
            .from("exams")
            .select(
              "id, title, subject, passing_percentage, objective_max, theory_max, total_marks, term, session_year, academic_year"
            )
            .in("id", examIds);

          const examMap: Record<string, any> = {};
          examsData?.forEach((e) => {
            examMap[e.id] = e;
          });

          const filteredAttempts = attemptsData.filter((a) => {
            const exam = examMap[a.exam_id];
            return (
              isTermMatch(exam?.term, selectedTerm) &&
              (exam?.session_year === selectedSession ||
                exam?.academic_year === selectedSession)
            );
          });

          const caScoresMap: Record<string, any> = {};
          caScoresData?.forEach((ca) => {
            if (ca.exam_id) caScoresMap[ca.exam_id] = ca;
          });

          for (const attempt of filteredAttempts) {
            if (
              !["completed", "graded", "pending_theory"].includes(
                attempt.status
              )
            )
              continue;

            const exam = examMap[attempt.exam_id];
            if (!exam) continue;

            const ca = caScoresMap[attempt.exam_id];
            const hasCA = !!(ca?.ca1_score || ca?.ca2_score || ca?.ca_total);

            const objectiveMax =
              attempt.objective_total || exam.objective_max || 20;
            const objectiveScore = Number(attempt.objective_score) || 0;
            const theoryScore = Number(attempt.theory_score) || 0;
            const theoryMax = attempt.theory_total || exam.theory_max || 40;
            const caTotal =
              ca?.ca_total || (ca?.ca1_score || 0) + (ca?.ca2_score || 0);

            let percentage = 0;
            let totalScore = 0;

            if (attempt.status === "pending_theory") {
              percentage =
                objectiveMax > 0
                  ? Math.round((objectiveScore / objectiveMax) * 100)
                  : 0;
              totalScore = objectiveScore;
            } else if (
              attempt.status === "completed" ||
              attempt.status === "graded"
            ) {
              if (hasCA && caTotal > 0) {
                totalScore = caTotal + objectiveScore + theoryScore;
                percentage = Math.round((totalScore / 100) * 100);
              } else {
                const examMax = objectiveMax + theoryMax;
                totalScore = objectiveScore + theoryScore;
                percentage =
                  examMax > 0 ? Math.round((totalScore / examMax) * 100) : 0;
              }
            }

            percentage = Math.min(Math.max(Number(percentage) || 0, 0), 100);

            completedResults.push({
              id: attempt.id,
              exam_id: attempt.exam_id,
              exam_title: exam?.title || exam?.subject || "Exam Result",
              exam_subject: exam?.subject || "General Subject",
              status: attempt.status,
              percentage,
              total_score: totalScore,
              total_marks: 100,
              objective_score: objectiveScore,
              objective_total: objectiveMax,
              theory_score: theoryScore,
              theory_total: theoryMax,
              ca1_score: caTotal,
              ca2_score: 0,
              has_ca: hasCA,
              is_passed: percentage >= 40,
              started_at: attempt.started_at || attempt.created_at,
              completed_at: attempt.submitted_at || attempt.created_at,
              attempt_number: attempt.attempt_number || 1,
              passing_percentage: exam?.passing_percentage || 40,
              grade: getWAECGrade(percentage),
              term: selectedTerm,
              academic_year: selectedSession,
            });
          }
        }

        // SOURCE B: REPORT CARDS FALLBACK
        const { data: reportCards } = await supabase
          .from("report_cards")
          .select("id, term, academic_year, session_year, subject_scores, subjects_data, created_at")
          .eq("student_id", profile.id);

        if (reportCards && reportCards.length > 0) {
          const matchingReport = reportCards.find(
            (r) =>
              isTermMatch(r.term, selectedTerm) &&
              (r.academic_year === selectedSession ||
                r.session_year === selectedSession)
          );

          if (matchingReport) {
            const subjects =
              matchingReport.subject_scores?.length > 0
                ? matchingReport.subject_scores
                : matchingReport.subjects_data || [];

            subjects.forEach((subj: any, index: number) => {
              const subjectName = subj.name || subj.subject || "Subject";
              const existingIndex = completedResults.findIndex(
                (r) =>
                  r.exam_subject.toLowerCase() === subjectName.toLowerCase()
              );

              const total = Number(subj.total || subj.score || 0);
              const caScore = Number(subj.ca || subj.ca_score || 0);
              const examScore = Number(subj.exam || subj.exam_score || 0);

              const reportResult: ExamResult = {
                id: `rc-${matchingReport.id}-${index}`,
                exam_id: `rc-${matchingReport.id}-${index}`,
                exam_title: `${subjectName} Assessment`,
                exam_subject: subjectName,
                status: "graded",
                percentage: total,
                total_score: total,
                total_marks: 100,
                objective_score: examScore,
                objective_total: 60,
                theory_score: 0,
                theory_total: 0,
                ca1_score: caScore,
                ca2_score: 0,
                has_ca: true,
                is_passed: total >= 40,
                started_at:
                  matchingReport.created_at || new Date().toISOString(),
                completed_at:
                  matchingReport.created_at || new Date().toISOString(),
                attempt_number: 1,
                passing_percentage: 40,
                grade: subj.grade || getWAECGrade(total),
                term: selectedTerm,
                academic_year: selectedSession,
              };

              if (existingIndex >= 0)
                completedResults[existingIndex] = reportResult;
              else completedResults.push(reportResult);
            });
          }
        }

        // SOURCE C: DIRECT CA_SCORES (Reuses `caScoresData` without refetching)
        if (completedResults.length === 0 && caScoresData && caScoresData.length > 0) {
          const filteredCa = caScoresData.filter(
            (ca) =>
              isTermMatch(ca.term, selectedTerm) &&
              (ca.academic_year === selectedSession ||
                ca.session_year === selectedSession)
          );

          filteredCa.forEach((ca, index) => {
            const total = Number(ca.total_score || ca.percentage || 0);
            completedResults.push({
              id: ca.id || `ca-${index}`,
              exam_id: ca.id || `ca-${index}`,
              exam_title: `${ca.subject} Score`,
              exam_subject: ca.subject || "Subject",
              status: "graded",
              percentage: total,
              total_score: total,
              total_marks: 100,
              objective_score: ca.exam_score || 0,
              objective_total: 60,
              ca1_score: ca.ca_total || ca.ca1_score || 0,
              has_ca: true,
              is_passed: total >= 40,
              started_at: ca.created_at || new Date().toISOString(),
              completed_at: ca.created_at || new Date().toISOString(),
              attempt_number: 1,
              passing_percentage: 40,
              grade: ca.grade || getWAECGrade(total),
              term: selectedTerm,
              academic_year: selectedSession,
            });
          });
        }

        const subjectScores: Record<string, number[]> = {};
        let totalPct = 0,
          passedCount = 0,
          failedCount = 0,
          highestScore = 0,
          lowestScore = 100;

        for (const res of completedResults) {
          const subj = res.exam_subject;
          if (!subjectScores[subj]) subjectScores[subj] = [];
          subjectScores[subj].push(res.percentage);
          totalPct += res.percentage;
          if (res.is_passed) passedCount++;
          else failedCount++;
          if (res.percentage > highestScore) highestScore = res.percentage;
          if (res.percentage < lowestScore) lowestScore = res.percentage;
        }

        const performance = Object.entries(subjectScores)
          .filter(([, scores]) => scores.length > 0)
          .map(([subject, scores]) => {
            const latestScore = scores[scores.length - 1];
            return {
              subject,
              averageScore: Number(latestScore.toFixed(2)),
              examsTaken: scores.length,
              bestScore: Math.max(...scores),
              lowestScore: Math.min(...scores),
              grade: getWAECGrade(latestScore),
            };
          })
          .sort((a, b) => b.averageScore - a.averageScore);

        const avgScore =
          completedResults.length > 0
            ? Number((totalPct / completedResults.length).toFixed(2))
            : 0;

        setResults(completedResults);
        setFilteredResults(completedResults);
        setAvailableSubjects([...new Set(Object.keys(subjectScores))].sort());
        setSubjectPerformance(performance);
        setStats({
          totalExams: completedResults.length,
          passedExams: passedCount,
          failedExams: failedCount,
          averageScore: avgScore,
          highestScore,
          lowestScore: lowestScore === 100 ? 0 : lowestScore,
          pendingResults: 0,
        });

        if (showToast) toast.success("Results refreshed!");
      } catch (e) {
        console.error(e);
        toast.error("Failed to load results");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [profile?.id, selectedTerm, selectedSession]
  );

  useEffect(() => {
    if (
      !authChecking &&
      profile &&
      selectedTerm &&
      selectedSession &&
      !isLoadingTerm
    ) {
      loadResults();
    }
  }, [
    authChecking,
    profile,
    selectedTerm,
    selectedSession,
    isLoadingTerm,
    loadResults,
  ]);

  useEffect(() => {
    let f = [...results];
    if (subjectFilter !== "all")
      f = f.filter((r) => r.exam_subject === subjectFilter);
    if (activeTab === "passed") f = f.filter((r) => r.is_passed);
    else if (activeTab === "failed") f = f.filter((r) => !r.is_passed);

    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      f = f.filter(
        (r) =>
          r.exam_title.toLowerCase().includes(q) ||
          r.exam_subject.toLowerCase().includes(q)
      );
    }

    switch (sortOrder) {
      case "newest":
        f.sort(
          (a, b) =>
            new Date(b.completed_at || "").getTime() -
            new Date(a.completed_at || "").getTime()
        );
        break;
      case "oldest":
        f.sort(
          (a, b) =>
            new Date(a.completed_at || "").getTime() -
            new Date(b.completed_at || "").getTime()
        );
        break;
      case "highest":
        f.sort((a, b) => b.percentage - a.percentage);
        break;
      case "lowest":
        f.sort((a, b) => a.percentage - b.percentage);
        break;
    }

    setFilteredResults(f);
  }, [results, subjectFilter, activeTab, searchQuery, sortOrder]);

  const handleLogout = async () => {
    await supabase.auth.signOut({ scope: "local" });
    toast.success("Logged out");
    window.location.replace("/portal");
  };

  const overallGrade = useMemo(
    () => getSimpleGrade(stats.averageScore),
    [stats.averageScore]
  );

  const passRate = useMemo(
    () =>
      stats.totalExams > 0
        ? Math.round((stats.passedExams / stats.totalExams) * 100)
        : 0,
    [stats.passedExams, stats.totalExams]
  );

  if (authChecking || loading || isLoadingTerm) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50/30 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 overflow-x-hidden transition-colors duration-300">
        <Header
          user={formatProfileForHeader(profile)}
          onLogout={handleLogout}
        />
        <div className="flex items-center justify-center min-h-[calc(100vh-64px)]">
          <div className="text-center space-y-3">
            <div className="relative w-fit mx-auto">
              <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shadow-xl shadow-blue-500/25">
                <GraduationCap className="h-7 w-7 text-white" />
              </div>
              <Loader2 className="h-4 w-4 animate-spin text-blue-600 dark:text-blue-400 absolute -bottom-1 -right-1 bg-white dark:bg-slate-800 rounded-full p-0.5" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
                Loading your results
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Just a moment...
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const visibleSubjects = showAllSubjects
    ? subjectPerformance
    : subjectPerformance.slice(0, 8);
  const hasMoreSubjects = subjectPerformance.length > 8;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50/20 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 transition-colors duration-300 overflow-x-hidden">
      <Header user={formatProfileForHeader(profile)} onLogout={handleLogout} />
      <div className="flex overflow-x-hidden">
        <StudentSidebar
          profile={profile}
          onLogout={handleLogout}
          collapsed={sidebarCollapsed}
          onToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
          activeTab="results"
          setActiveTab={() => {}}
        />
        <main
          className={cn(
            "flex-1 min-h-screen transition-all duration-300 overflow-x-hidden",
            "pt-16 lg:pt-20",
            "pb-24 lg:pb-8",
            sidebarCollapsed ? "lg:ml-20" : "lg:ml-72"
          )}
        >
          <div className="w-full px-3 sm:px-4 lg:px-6 py-4 sm:py-6 max-w-7xl mx-auto">
            {/* Header */}
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-4 flex flex-wrap items-center justify-between gap-2"
            >
              <div className="flex items-center gap-1.5 text-sm text-slate-400 dark:text-slate-500 min-w-0">
                <Link
                  href="/student"
                  className="hover:text-slate-700 dark:hover:text-slate-300 flex items-center gap-1 transition-colors shrink-0"
                >
                  <Home className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline text-xs">Dashboard</span>
                </Link>
                <ChevronRight className="h-3.5 w-3.5 shrink-0" />
                <span className="text-slate-800 dark:text-slate-200 font-bold text-xs sm:text-sm truncate">
                  My Results
                </span>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <Select value={selectedTerm} onValueChange={setSelectedTerm}>
                  <SelectTrigger className="h-8 text-xs border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 rounded-lg w-[110px] font-semibold">
                    <Calendar className="h-3 w-3 text-slate-400 dark:text-slate-500 mr-1 shrink-0" />
                    <SelectValue placeholder="Term" />
                  </SelectTrigger>
                  <SelectContent className="bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800">
                    {TERMS.map((term) => (
                      <SelectItem
                        key={term.value}
                        value={term.value}
                        className="text-xs text-slate-800 dark:text-slate-200 focus:bg-slate-100 dark:focus:bg-slate-800 cursor-pointer"
                      >
                        {term.label}
                        {isTermMatch(term.value, currentTerm) && " (current)"}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select
                  value={selectedSession}
                  onValueChange={setSelectedSession}
                >
                  <SelectTrigger className="h-8 text-xs border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 rounded-lg w-[110px] font-semibold">
                    <Calendar className="h-3 w-3 text-slate-400 dark:text-slate-500 mr-1 shrink-0" />
                    <SelectValue placeholder="Session" />
                  </SelectTrigger>
                  <SelectContent className="bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800">
                    {availableSessions.map((session) => (
                      <SelectItem
                        key={session}
                        value={session}
                        className="text-xs text-slate-800 dark:text-slate-200 focus:bg-slate-100 dark:focus:bg-slate-800 cursor-pointer"
                      >
                        {session}
                        {session === currentSession && " (current)"}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => loadResults(true)}
                  className="h-8 text-xs gap-1 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg font-semibold px-2 sm:px-3 shrink-0 cursor-pointer"
                >
                  <RefreshCw
                    className={cn("h-3 w-3", refreshing && "animate-spin")}
                  />
                  <span className="hidden sm:inline">Refresh</span>
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => router.push("/student")}
                  className="h-8 text-xs gap-1 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg font-semibold px-2 sm:px-3 shrink-0 cursor-pointer"
                >
                  <ArrowLeft className="h-3 w-3" />
                  <span className="hidden sm:inline">Back</span>
                </Button>
              </div>
            </motion.div>
            {currentTerm && currentSession && (
              <div className="mb-4 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-1.5">
                <Calendar className="h-3 w-3 text-slate-400 dark:text-slate-500" />
                <span className="font-medium">Current:</span>
                <span className="font-semibold text-slate-700 dark:text-slate-200 capitalize">
                  {getTermLabel(currentTerm)}
                </span>
                <span className="text-slate-300 dark:text-slate-600">·</span>
                <span className="font-medium">Session:</span>
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  {currentSession}
                </span>
                {!isTermMatch(selectedTerm, currentTerm) && (
                  <span className="ml-2 text-amber-600 dark:text-amber-400 font-medium">
                    (Viewing {getTermLabel(selectedTerm)})
                  </span>
                )}
              </div>
            )}
            <AnimatePresence>
              {refreshing && (
                <motion.div
                  initial={{ opacity: 0, y: -20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  className="fixed top-20 left-1/2 -translate-x-1/2 z-50 flex items-center gap-1.5 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 px-3 py-1.5 rounded-full shadow-xl text-xs font-semibold pointer-events-none"
                >
                  <RefreshCw className="h-3 w-3 animate-spin" /> Syncing...
                </motion.div>
              )}
            </AnimatePresence>

            {/* Hero Banner */}
            <motion.div
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-5 sm:mb-6"
            >
              <div className="relative rounded-2xl overflow-hidden shadow-xl border border-transparent dark:border-slate-800 isolate">
                <div className="absolute inset-0 bg-gradient-to-br from-slate-800 via-slate-700 to-slate-900 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950" />
                <div className="relative p-4 sm:p-6 lg:p-8">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-5">
                    <div className="flex items-center gap-3 sm:gap-4 flex-1 min-w-0">
                      <div className="relative shrink-0">
                        <Avatar
                          className={cn(
                            "relative h-14 w-14 sm:h-20 sm:w-20 ring-2 sm:ring-4 shadow-xl ring-amber-400/40"
                          )}
                        >
                          <AvatarImage src={profile?.photo_url || undefined} />
                          <AvatarFallback className="bg-gradient-to-br from-slate-600 to-slate-800 text-white text-lg sm:text-2xl font-black">
                            {profile?.full_name
                              ? getInitials(profile.full_name)
                              : "S"}
                          </AvatarFallback>
                        </Avatar>
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1 mb-1">
                          <Sparkles className="h-3 w-3 sm:h-4 sm:w-4 text-amber-300 shrink-0" />
                          <span className="text-[10px] sm:text-xs font-bold uppercase tracking-widest text-blue-200/80 truncate">
                            {getTermLabel(selectedTerm)} Results
                          </span>
                        </div>
                        <h1 className="text-lg sm:text-2xl lg:text-3xl font-bold text-white leading-tight">
                          {profile?.first_name ||
                            profile?.full_name?.split(" ")[0] ||
                            "Hello"}
                          &apos;s{" "}
                          <span className="text-amber-300">Results</span>
                        </h1>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1">
                          {profile?.class && (
                            <span className="flex items-center gap-1 text-xs text-gray-300 font-medium">
                              <GraduationCap className="h-3 w-3 text-blue-300/60 shrink-0" />
                              <span className="truncate max-w-[120px]">
                                {profile.class}
                              </span>
                            </span>
                          )}
                          <span className="text-xs text-gray-300 font-medium">
                            {stats.totalExams} completed
                          </span>
                        </div>
                      </div>
                    </div>
                    {stats.totalExams > 0 && (
                      <div className="flex items-center gap-3 sm:flex-col sm:items-center sm:gap-1 shrink-0">
                        <div
                          className={cn(
                            "relative rounded-xl border-2 shadow-xl bg-slate-900/95",
                            overallGrade.border
                          )}
                        >
                          <div className="rounded-xl px-4 sm:px-6 py-2 sm:py-3 flex flex-col items-center min-w-[90px] sm:min-w-[110px]">
                            <p className="text-[9px] sm:text-[10px] font-bold uppercase tracking-widest text-white/50 mb-0.5 sm:mb-1">
                              Overall
                            </p>
                            <p
                              className={cn(
                                "text-3xl sm:text-4xl font-black leading-none",
                                overallGrade.text
                              )}
                            >
                              {overallGrade.grade}
                            </p>
                            <p
                              className={cn(
                                "text-xs sm:text-sm font-bold mt-0.5 sm:mt-1 opacity-80",
                                overallGrade.text
                              )}
                            >
                              {stats.averageScore}%
                            </p>
                          </div>
                        </div>
                        <p className="text-xs text-blue-200/70 font-semibold sm:text-center">
                          {overallGrade.label}
                        </p>
                      </div>
                    )}
                  </div>
                  {stats.totalExams > 0 && (
                    <div className="mt-4 pt-4 border-t border-white/15 dark:border-white/10">
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-xs sm:text-sm text-gray-300">
                          Pass Rate
                        </span>
                        <span className="text-xs sm:text-sm text-gray-300">
                          {stats.passedExams}/{stats.totalExams} passed
                        </span>
                      </div>
                      <div className="h-1.5 bg-white/20 dark:bg-white/10 rounded-full overflow-hidden border border-white/5">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${passRate}%` }}
                          transition={{
                            duration: 0.8,
                            ease: "easeOut",
                            delay: 0.3,
                          }}
                          className="h-full bg-gradient-to-r from-emerald-400 to-emerald-500 rounded-full"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>

            {/* Stats Grid */}
            <div className="grid grid-cols-3 lg:grid-cols-6 gap-2 sm:gap-2.5 mb-5 sm:mb-6">
              <StatTile
                label="Total"
                value={stats.totalExams}
                icon={FileText}
                tone="blue"
                delay={0.05}
              />
              <StatTile
                label="Passed"
                value={stats.passedExams}
                icon={CheckCircle2}
                tone="emerald"
                delay={0.08}
                subtitle={`${passRate}%`}
                trend="up"
              />
              <StatTile
                label="Failed"
                value={stats.failedExams}
                icon={XCircle}
                tone="red"
                delay={0.11}
              />
              <StatTile
                label="Average"
                value={`${stats.averageScore}%`}
                icon={Target}
                tone="amber"
                delay={0.14}
              />
              <StatTile
                label="Highest"
                value={`${stats.highestScore}%`}
                icon={Trophy}
                tone="purple"
                delay={0.17}
              />
              <StatTile
                label="Lowest"
                value={`${stats.lowestScore}%`}
                icon={Activity}
                tone="slate"
                delay={0.2}
              />
            </div>

            {/* Subject Performance */}
            {subjectPerformance.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.22 }}
                className="mb-5 sm:mb-6"
              >
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <BarChart3 className="h-4 w-4 sm:h-5 sm:w-5 text-slate-700 dark:text-slate-300 shrink-0" />
                    <h2 className="text-sm sm:text-base font-bold text-slate-800 dark:text-slate-100 truncate">
                      Subject Performance
                    </h2>
                    <span className="text-xs text-slate-400 dark:text-slate-500 font-medium shrink-0">
                      ({subjectPerformance.length})
                    </span>
                  </div>
                  {hasMoreSubjects && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setShowAllSubjects(!showAllSubjects)}
                      className="text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 gap-1 h-7 px-2 sm:px-3 shrink-0 cursor-pointer"
                    >
                      {showAllSubjects ? (
                        <>
                          Less <ChevronDown className="h-3 w-3 rotate-180" />
                        </>
                      ) : (
                        <>
                          +{subjectPerformance.length - 8} more{" "}
                          <ChevronDown className="h-3 w-3" />
                        </>
                      )}
                    </Button>
                  )}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 sm:gap-2.5">
                  {visibleSubjects.map((perf, i) => (
                    <SubjectTile
                      key={perf.subject}
                      perf={perf}
                      index={i}
                      avgOverall={stats.averageScore}
                      onClick={() => {
                        setSubjectFilter(perf.subject);
                        setActiveTab("all");
                        setShowAllSubjects(false);
                      }}
                    />
                  ))}
                </div>
              </motion.div>
            )}

            {/* Filters */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.25 }}
              className="mb-4 space-y-2.5"
            >
              <Tabs value={activeTab} onValueChange={setActiveTab}>
                <TabsList className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm p-0.5 rounded-xl h-auto gap-0.5 w-full sm:w-auto">
                  {[
                    { value: "all", label: "All", count: stats.totalExams },
                    {
                      value: "passed",
                      label: "Passed",
                      count: stats.passedExams,
                      dot: "bg-emerald-500",
                    },
                    {
                      value: "failed",
                      label: "Failed",
                      count: stats.failedExams,
                      dot: "bg-red-500",
                    },
                  ].map((tab) => (
                    <TabsTrigger
                      key={tab.value}
                      value={tab.value}
                      className="flex-1 sm:flex-none rounded-lg text-xs data-[state=active]:bg-slate-900 dark:data-[state=active]:bg-slate-100 data-[state=active]:text-white dark:data-[state=active]:text-slate-900 px-3 py-1.5 flex items-center justify-center gap-1 font-bold text-slate-600 dark:text-slate-400 cursor-pointer"
                    >
                      {tab.dot && (
                        <span
                          className={cn(
                            "h-1.5 w-1.5 rounded-full shrink-0",
                            tab.dot
                          )}
                        />
                      )}
                      {tab.label}
                      <span
                        className={cn(
                          "text-[10px] px-1.5 py-0 rounded-full font-black min-w-[18px] text-center",
                          activeTab === tab.value
                            ? "bg-white/20 dark:bg-slate-900/20 text-white dark:text-slate-900"
                            : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400"
                        )}
                      >
                        {tab.count}
                      </span>
                    </TabsTrigger>
                  ))}
                </TabsList>
              </Tabs>
              <div className="flex items-center gap-2">
                <div className="relative flex-1 min-w-0">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 dark:text-slate-500" />
                  <Input
                    placeholder="Search..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-8 h-9 text-sm bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 rounded-lg font-medium w-full"
                  />
                </div>
                <Select value={subjectFilter} onValueChange={setSubjectFilter}>
                  <SelectTrigger className="w-[100px] sm:w-[130px] h-9 text-xs bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 rounded-lg font-semibold shrink-0 cursor-pointer">
                    <Filter className="h-3 w-3 text-slate-400 dark:text-slate-500 shrink-0" />
                    <SelectValue placeholder="Subject" />
                  </SelectTrigger>
                  <SelectContent className="bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800">
                    <SelectItem
                      value="all"
                      className="text-slate-800 dark:text-slate-200 cursor-pointer focus:bg-slate-100 dark:focus:bg-slate-800"
                    >
                      All Subjects
                    </SelectItem>
                    {availableSubjects.map((s) => (
                      <SelectItem
                        key={s}
                        value={s}
                        className="text-slate-800 dark:text-slate-200 cursor-pointer focus:bg-slate-100 dark:focus:bg-slate-800"
                      >
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select
                  value={sortOrder}
                  onValueChange={(v: any) => setSortOrder(v)}
                >
                  <SelectTrigger className="w-[90px] sm:w-[110px] h-9 text-xs bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 rounded-lg font-semibold shrink-0 cursor-pointer">
                    <ArrowUpDown className="h-3 w-3 text-slate-400 dark:text-slate-500 shrink-0" />
                    <SelectValue placeholder="Sort" />
                  </SelectTrigger>
                  <SelectContent className="bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800">
                    <SelectItem
                      value="newest"
                      className="text-slate-800 dark:text-slate-200 cursor-pointer focus:bg-slate-100 dark:focus:bg-slate-800"
                    >
                      Newest
                    </SelectItem>
                    <SelectItem
                      value="oldest"
                      className="text-slate-800 dark:text-slate-200 cursor-pointer focus:bg-slate-100 dark:focus:bg-slate-800"
                    >
                      Oldest
                    </SelectItem>
                    <SelectItem
                      value="highest"
                      className="text-slate-800 dark:text-slate-200 cursor-pointer focus:bg-slate-100 dark:focus:bg-slate-800"
                    >
                      Highest
                    </SelectItem>
                    <SelectItem
                      value="lowest"
                      className="text-slate-800 dark:text-slate-200 cursor-pointer focus:bg-slate-100 dark:focus:bg-slate-800"
                    >
                      Lowest
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </motion.div>

            {/* Results List */}
            <AnimatePresence mode="wait">
              {filteredResults.length === 0 ? (
                <motion.div
                  key="empty"
                  initial={{ opacity: 0, scale: 0.97 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.97 }}
                >
                  <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/60 dark:border-slate-800 shadow-sm py-12 sm:py-14 text-center px-4">
                    <div className="h-14 w-14 sm:h-16 sm:w-16 rounded-2xl bg-gradient-to-br from-slate-100 to-slate-200 dark:from-slate-800 dark:to-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center mx-auto mb-4">
                      <Award className="h-7 w-7 sm:h-8 sm:w-8 text-slate-400 dark:text-slate-500" />
                    </div>
                    <h3 className="text-sm sm:text-base font-black text-slate-800 dark:text-slate-100 mb-2">
                      {results.length === 0
                        ? "No results yet"
                        : "No matching results"}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-xs mx-auto">
                      {results.length === 0
                        ? "Complete some exams or request your term results from the admin!"
                        : "Try adjusting your filters or search query"}
                    </p>
                    {results.length > 0 && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="mt-4 text-xs h-8 rounded-lg font-semibold border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                        onClick={() => {
                          setSearchQuery("");
                          setSubjectFilter("all");
                          setActiveTab("all");
                        }}
                      >
                        Clear all filters
                      </Button>
                    )}
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key="list"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="space-y-2 sm:space-y-2.5"
                >
                  <div className="flex items-center justify-between px-1 mb-2">
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-semibold">
                      <span className="font-black text-slate-800 dark:text-slate-200">
                        {filteredResults.length}
                      </span>{" "}
                      result{filteredResults.length !== 1 ? "s" : ""}
                    </p>
                    {activeTab !== "all" && (
                      <span className="text-xs font-bold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-full">
                        {activeTab === "passed" ? "✓ Passed" : "✗ Failed"}
                      </span>
                    )}
                  </div>
                  {filteredResults.map((result, i) => (
                    <ResultRow
                      key={result.id}
                      result={result}
                      index={i}
                      onClick={() =>
                        router.push(
                          `/student/results/${result.exam_id}?term=${selectedTerm}&session=${encodeURIComponent(
                            selectedSession
                          )}`
                        )
                      }
                    />
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </main>
      </div>
    </div>
  );
}