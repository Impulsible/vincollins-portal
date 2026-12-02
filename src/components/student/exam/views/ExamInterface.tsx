"use client";

import { useState, useEffect, useMemo, useCallback, type ComponentProps } from "react";
import Image from "next/image";
import { motion, AnimatePresence } from "framer-motion";
import "katex/dist/katex.min.css"; // Ensures KaTeX math fonts & styles are loaded for student CBT
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { QuestionContent, MathText } from "@/components/shared/QuestionContent";
import { TheoryAnswer } from "../answers/TheoryAnswer";
import { ExamSidebar } from "../sidebar/ExamSidebar";
import { QuestionPalette } from "../palette/QuestionPalette";
import { formatTime } from "@/app/student/exam/[id]/utils/scoring";
import { cn } from "@/lib/utils";
import type {
  Exam,
  Question,
  TheorySubQuestion,
} from "@/app/student/exam/[id]/types";
import {
  Clock,
  Send,
  AlertCircle,
  Wifi,
  WifiOff,
  Save,
  CheckCircle2,
  Menu,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Flag,
  Layers,
  FileText,
  BookOpen,
  Sparkles,
  Circle,
  Image as ImageIcon,
  Eye,
  EyeOff,
} from "lucide-react";

type StudentProfile = ComponentProps<typeof ExamSidebar>["profile"];

// ─────────────────────────────────────────────────────────────────────────────
// SAFE HELPERS FOR MATH & LATEX
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Strips marks tags including decimal marks like "Marks: 0.5", "(0.5 marks)", "[1.5 marks]"
 */
const removeMarksFromText = (text: string): string => {
  if (!text) return "";
  return text
    .replace(/Marks?\s*:\s*\d+(?:\.\d+)?/gi, "")
    .replace(/\[\s*\d+(?:\.\d+)?\s*marks?\s*\]/gi, "")
    .replace(/\(\s*\d+(?:\.\d+)?\s*marks?\s*\)/gi, "")
    .replace(/\s*\d+(?:\.\d+)?\s*marks?\s*$/gi, "")
    .replace(/\n\s*\d+(?:\.\d+)?\s*marks?\s*\n/gi, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
};

/**
 * Strips duplicate leading question numbers like "1. ", "Q1: ", "Question 1. "
 */
const cleanPromptText = (text: string, qIndex?: number): string => {
  if (!text) return "";
  let cleaned = removeMarksFromText(text);

  if (typeof qIndex === "number") {
    const qNum = qIndex + 1;
    const specificRegex = new RegExp(
      `^(?:Q\\.?\\s*${qNum}[\\.\\:\\-\\)]\\s*|Question\\s+${qNum}[\\.\\:\\-\\)]\\s*|${qNum}[\\.\\)][\\s]+)`,
      "i"
    );
    cleaned = cleaned.replace(specificRegex, "");
  } else {
    cleaned = cleaned.replace(
      /^(?:Q\\.?\s*\d+[\.\:\-\)]\s*|Question\s+\d+[\.\:\-\)]\s*|\d+[\.\)][\s]+)/i,
      ""
    );
  }
  return cleaned.trim();
};

/**
 * Strips markdown trailing section dividers without deleting valid option text or LaTeX
 */
const cleanOptionText = (text: string): string => {
  if (!text) return "";
  return text
    .replace(/\n\s*(?:---|___|\*\*\*|===|###+|SECTION\s+[A-Z]|PART\s+[A-Z]|THEORY\s+QUESTIONS?)[\s\S]*$/i, "")
    .trim();
};

/**
 * Strips redundant leading option letters like "A. ", "A) ", "(A) ", "A: "
 * so the UI won't show duplicate badges "[A]  A. 45 m/s"
 */
function stripOptionPrefix(text: string): string {
  if (!text) return "";
  const trimmed = text.trim();
  // Don't strip if the option is just the single letter itself ("A") or math relation like "A = 5"
  if (trimmed.length <= 2 || /^[A-Ha-h]\s*[\=\<\>\in\cup\cap]/.test(trimmed)) {
    return trimmed;
  }
  const match = trimmed.match(/^(?:[A-Ha-h]\s*[\.\)\:\-]\s*|\([A-Ha-h]\)\s*)(.*)$/);
  if (match && match[1].trim().length > 0) {
    return match[1].trim();
  }
  return trimmed;
}

/**
 * Safely splits a comma-delimited string without splitting commas inside math formulas or parentheses
 */
function splitSafeCommas(str: string): string[] {
  const result: string[] = [];
  let current = "";
  let inDollar = false;
  let parenDepth = 0;
  let braceDepth = 0;

  for (let i = 0; i < str.length; i++) {
    const char = str[i];
    if (char === "$" && str[i - 1] !== "\\") {
      inDollar = !inDollar;
      current += char;
    } else if (char === "(" && !inDollar) {
      parenDepth++;
      current += char;
    } else if (char === ")" && !inDollar) {
      if (parenDepth > 0) parenDepth--;
      current += char;
    } else if (char === "{" && !inDollar) {
      braceDepth++;
      current += char;
    } else if (char === "}" && !inDollar) {
      if (braceDepth > 0) braceDepth--;
      current += char;
    } else if (char === "," && !inDollar && parenDepth === 0 && braceDepth === 0) {
      if (current.trim()) result.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }
  if (current.trim()) result.push(current.trim());
  return result.filter(Boolean);
}

/**
 * Robustly normalizes options from arrays, JSON strings, object maps, or separate option fields
 */
function extractQuestionOptions(question: any): string[] {
  if (!question) return [];

  let raw = question.options;

  // 1. If options is a stringified JSON string or separated text
  if (typeof raw === "string") {
    try {
      raw = JSON.parse(raw);
    } catch {
      if (raw.includes("\n")) {
        raw = raw.split(/\r?\n/).map((s: string) => s.trim()).filter(Boolean);
      } else if (raw.includes(" | ")) {
        raw = raw.split(/\s*\|\s*/).filter(Boolean);
      } else {
        raw = splitSafeCommas(raw);
      }
    }
  }

  // 2. If options is an array
  if (Array.isArray(raw) && raw.length > 0) {
    const parsed = raw
      .map((opt) => {
        if (typeof opt === "string") return cleanOptionText(opt);
        if (typeof opt === "number") return String(opt);
        if (typeof opt === "object" && opt !== null) {
          return cleanOptionText(opt.text || opt.option || opt.value || opt.label || opt.content || "");
        }
        return "";
      })
      .filter((opt) => opt.length > 0);

    if (parsed.length > 0) return parsed;
  }

  // 3. If options is an object map like { A: "...", B: "..." }
  if (typeof raw === "object" && raw !== null && !Array.isArray(raw)) {
    const sortedKeys = Object.keys(raw).sort();
    const parsed = sortedKeys
      .map((k) => {
        const opt = raw[k];
        if (typeof opt === "string") return cleanOptionText(opt);
        if (typeof opt === "object" && opt !== null) {
          return cleanOptionText((opt as any).text || (opt as any).option || (opt as any).value || "");
        }
        return cleanOptionText(String(opt));
      })
      .filter((opt) => opt.length > 0);

    if (parsed.length > 0) return parsed;
  }

  // 4. Fallback to separate fields (option_a, option_b, option_c, option_d, etc.)
  const separate: string[] = [];
  const keys = [
    "option_a", "option_b", "option_c", "option_d", "option_e", "option_f",
    "optionA", "optionB", "optionC", "optionD", "optionE",
    "opt_a", "opt_b", "opt_c", "opt_d"
  ];
  for (const k of keys) {
    if (question[k] && typeof question[k] === "string" && question[k].trim()) {
      separate.push(cleanOptionText(question[k].trim()));
    }
  }
  if (separate.length > 0) return separate;

  return [];
}

const OPTION_LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H"];

// ─────────────────────────────────────────────────────────────────────────────
// COLLAPSIBLE READING PASSAGE DOCK
// ─────────────────────────────────────────────────────────────────────────────

function ReadingPassageDock({
  passageText,
  isExpanded,
  onToggle,
}: {
  passageText: string;
  isExpanded: boolean;
  onToggle: () => void;
}) {
  const wordCount = useMemo(() => {
    return passageText.trim().split(/\s+/).filter(Boolean).length;
  }, [passageText]);

  const readingTimeMinutes = Math.max(1, Math.ceil(wordCount / 180));

  const snippet = useMemo(() => {
    const clean = passageText
      .replace(/<[^>]*>?/gm, "")
      .replace(/\$\$[\s\S]*?\$\$/g, "[Formula]")
      .replace(/\$([^\$\n]+?)\$/g, "$1")
      .replace(/\\\[[\s\S]*?\\\]/g, "[Formula]")
      .replace(/\\\(([\s\S]*?)\\\)/g, "$1")
      .replace(/\\[a-zA-Z]+/g, "")
      .replace(/[{}]/g, "")
      .replace(/\s+/g, " ");
    return clean.length > 120 ? `${clean.slice(0, 120)}…` : clean;
  }, [passageText]);

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-5 pt-4 sm:pt-5">
      <div className="relative overflow-hidden rounded-3xl border border-amber-200/80 dark:border-amber-800/60 bg-gradient-to-br from-amber-50/90 via-orange-50/50 to-yellow-50/80 dark:from-amber-950/40 dark:via-orange-950/30 dark:to-yellow-950/30 shadow-sm transition-all duration-300">
        <div className="absolute -top-16 -right-16 h-40 w-40 bg-orange-300/30 dark:bg-orange-800/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-16 -left-16 h-40 w-40 bg-amber-300/30 dark:bg-amber-800/20 rounded-full blur-3xl pointer-events-none" />

        <div
          onClick={onToggle}
          className="relative px-5 py-3.5 sm:px-6 flex items-center justify-between cursor-pointer select-none hover:bg-amber-100/40 dark:hover:bg-amber-950/50 transition-colors"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-amber-500 to-orange-500 flex items-center justify-center shadow-sm shadow-amber-500/30 shrink-0">
              <BookOpen className="h-4.5 w-4.5 text-white" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold text-amber-800 dark:text-amber-300 uppercase tracking-[0.14em]">
                  Reading Passage / Reference Material
                </span>
                <Badge
                  variant="outline"
                  className="hidden xs:inline-flex bg-amber-100/80 dark:bg-amber-900/40 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-700 text-[10px] py-0 px-1.5 h-4 font-semibold"
                >
                  ~{readingTimeMinutes} min read ({wordCount} words)
                </Badge>
              </div>

              {!isExpanded ? (
                <p className="text-xs text-amber-900/70 dark:text-amber-200/70 truncate max-w-[280px] sm:max-w-md lg:max-w-2xl font-medium mt-0.5">
                  <span className="font-semibold text-amber-950 dark:text-amber-100">
                    Preview:
                  </span>{" "}
                  {snippet}
                </p>
              ) : (
                <p className="text-xs text-amber-900/80 dark:text-amber-300/80 font-medium mt-0.5 hidden sm:block">
                  Read the reference passage carefully to answer the associated questions
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={(e) => {
                e.stopPropagation();
                onToggle();
              }}
              className="h-8 px-3 rounded-xl border-amber-300 dark:border-amber-700 bg-white/80 dark:bg-slate-900/80 text-amber-800 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/50 text-xs font-bold gap-1.5 shadow-sm"
            >
              {isExpanded ? (
                <>
                  <EyeOff className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                  <span className="hidden sm:inline">Minimize</span>
                  <ChevronUp className="h-3.5 w-3.5" />
                </>
              ) : (
                <>
                  <Eye className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                  <span className="hidden sm:inline">View Passage</span>
                  <ChevronDown className="h-3.5 w-3.5" />
                </>
              )}
            </Button>
          </div>
        </div>

        <AnimatePresence initial={false}>
          {isExpanded && (
            <motion.div
              key="passage-content"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2, ease: "easeInOut" }}
              className="overflow-hidden border-t border-amber-200/60 dark:border-amber-900/40"
            >
              <div className="p-4 sm:p-6 pt-3 sm:pt-4">
                <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-md p-4 sm:p-6 rounded-2xl border border-amber-200/60 dark:border-amber-900/40 shadow-inner max-h-[380px] overflow-y-auto custom-scrollbar">
                  <QuestionContent text={passageText} />
                </div>
                <div className="mt-2.5 flex items-center justify-between text-[11px] text-amber-800/70 dark:text-amber-400/70 px-1">
                  <span>
                    💡 Tip: Click <strong>Minimize</strong> when done reading to focus on questions.
                  </span>
                  <button
                    type="button"
                    onClick={onToggle}
                    className="hover:underline font-semibold cursor-pointer"
                  >
                    Hide Passage ↑
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// OBJECTIVE QUESTION CARD (LaTeX & Math Aware)
// ─────────────────────────────────────────────────────────────────────────────

function ObjectiveQuestionCard({
  question,
  questionIndex,
  answer,
  onAnswer,
  marks,
}: {
  question: Question;
  questionIndex: number;
  answer: string;
  onAnswer: (v: string) => void;
  marks: number;
}) {
  const rawQuestionText =
    question?.question ||
    question?.question_text ||
    (question as any)?.text ||
    (question as any)?.prompt ||
    "";
  const cleanedText = cleanPromptText(rawQuestionText, questionIndex);
  const options = extractQuestionOptions(question);

  const imageUrl = question?.image_url || (question as any)?.imageUrl;
  const imageCaption = question?.image_caption || (question as any)?.imageCaption;

  const sectionHeader =
    (question as any)?.section_header ||
    (question as any)?.sectionHeader ||
    (question as any)?.section ||
    (question as any)?.instruction ||
    (question as any)?.instructions;

  const formattedMarks = Number(marks);
  const markLabel = formattedMarks === 1 ? "mark" : "marks";

  return (
    <div className="relative rounded-3xl border border-indigo-200/70 dark:border-indigo-800/50 shadow-sm overflow-hidden bg-white dark:bg-slate-900">
      <div className="h-1 bg-gradient-to-r from-blue-500 via-indigo-500 to-violet-500" />

      {/* Card Header Banner */}
      <div className="relative bg-gradient-to-br from-blue-600 via-indigo-600 to-violet-600 dark:from-blue-700 dark:via-indigo-700 dark:to-violet-700 px-5 py-4 overflow-hidden">
        <div className="absolute -top-10 -right-10 h-32 w-32 bg-white/10 rounded-full blur-2xl pointer-events-none" />
        <div className="absolute -bottom-10 -left-10 h-32 w-32 bg-violet-300/20 rounded-full blur-2xl pointer-events-none" />
        <div className="relative flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-white/15 backdrop-blur-sm ring-1 ring-white/20 flex items-center justify-center shadow-lg">
              <FileText className="h-4 w-4 text-white" />
            </div>
            <div>
              <div className="text-[10px] font-bold text-white/70 uppercase tracking-[0.14em]">
                Objective Section
              </div>
              <div className="text-sm font-semibold text-white leading-tight">
                Multiple Choice Question
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {imageUrl && (
              <Badge className="bg-white/20 backdrop-blur-sm text-white border-0 text-[11px] font-semibold ring-1 ring-white/20 hidden xs:inline-flex items-center gap-1">
                <ImageIcon className="h-3 w-3" /> Diagram
              </Badge>
            )}
            <Badge className="bg-white/20 backdrop-blur-sm text-white border-0 text-xs font-bold ring-1 ring-white/20 tabular-nums">
              {formattedMarks} {markLabel}
            </Badge>
            <div className="px-2.5 py-1 rounded-lg bg-black/20 backdrop-blur-sm">
              <span className="text-white text-[11px] font-bold">
                Q{questionIndex + 1}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Card Content Body */}
      <div className="p-5 sm:p-6 space-y-5">
        {sectionHeader && (
          <div className="flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-gradient-to-r from-amber-500/10 via-orange-500/5 to-yellow-500/10 dark:from-amber-950/40 dark:via-orange-950/20 dark:to-yellow-950/30 border-l-4 border-amber-500 dark:border-amber-400 border-y border-r border-amber-200/60 dark:border-amber-900/40 text-amber-950 dark:text-amber-200 shadow-2xs">
            <Layers className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <div className="min-w-0">
              <span className="text-xs font-bold uppercase tracking-wider block">
                {sectionHeader}
              </span>
            </div>
          </div>
        )}

        <div className="flex items-start gap-3">
          <div className="flex-shrink-0 w-8 h-8 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white text-sm font-bold flex items-center justify-center shadow-md shadow-indigo-500/30">
            {questionIndex + 1}
          </div>
          <div className="flex-1 min-w-0 pt-0.5">
            <QuestionContent
              text={cleanedText}
              imageUrl={imageUrl}
              imageCaption={imageCaption}
            />
          </div>
        </div>

        {/* Dynamic Options Grid */}
        {options.length > 0 ? (
          <div
            className={cn(
              "gap-2.5 pl-0 sm:pl-11 grid",
              options.length <= 4 ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1"
            )}
          >
            {options.map((option, idx) => {
              const letter = OPTION_LETTERS[idx] || String.fromCharCode(65 + idx);
              const displayOptionText = stripOptionPrefix(option);

              // Resilient match: handles full option text, letter-only ("A"), stripped text, and "A."
              const selected = (() => {
                if (!answer) return false;
                const a = String(answer).trim();
                const opt = String(option).trim();

                // Exact match
                if (a === opt) return true;

                // Letter match (e.g. answer is "A")
                if (a.toUpperCase() === letter.toUpperCase()) return true;

                // Stripped match (e.g. "A. 45 m/s" vs "45 m/s")
                const cleanA = stripOptionPrefix(a).toLowerCase();
                const cleanOpt = displayOptionText.toLowerCase();
                if (cleanA && cleanOpt && cleanA === cleanOpt) return true;

                // Prefix match: answer is "A." or "A)"
                if (
                  a.toUpperCase() === `${letter}.` ||
                  a.toUpperCase() === `${letter})` ||
                  a.toUpperCase() === `(${letter})`
                ) {
                  return true;
                }

                return false;
              })();

              return (
                <label
                  key={idx}
                  onClick={() => onAnswer(option)}
                  className={cn(
                    "group relative flex items-start gap-3.5 p-4 rounded-2xl border-2 cursor-pointer transition-all duration-150 select-none overflow-hidden active:scale-[0.99]",
                    selected
                      ? "border-indigo-500 dark:border-indigo-400 bg-gradient-to-br from-indigo-50/90 to-blue-50/50 dark:from-indigo-950/40 dark:to-blue-950/30 shadow-md shadow-indigo-500/10"
                      : "border-slate-200 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-600 hover:bg-indigo-50/30 dark:hover:bg-indigo-950/20 bg-white dark:bg-slate-900"
                  )}
                >
                  {selected && (
                    <div className="absolute top-0 right-0 h-full w-1.5 bg-gradient-to-b from-indigo-500 to-blue-500" />
                  )}

                  {/* Radio Indicator */}
                  <div
                    className={cn(
                      "flex-shrink-0 mt-0.5 w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all",
                      selected
                        ? "border-indigo-500 dark:border-indigo-400 bg-gradient-to-br from-indigo-500 to-blue-500 shadow-sm"
                        : "border-slate-300 dark:border-slate-600 group-hover:border-indigo-400 dark:group-hover:border-indigo-500 bg-white dark:bg-slate-800"
                    )}
                  >
                    {selected && (
                      <div className="w-2.5 h-2.5 rounded-full bg-white" />
                    )}
                  </div>

                  <input
                    type="radio"
                    name={`q-${question.id}`}
                    value={option}
                    checked={selected}
                    onChange={() => onAnswer(option)}
                    className="sr-only"
                  />

                  {/* Option Letter & LaTeX-Rendered Text */}
                  <div className="flex-1 flex items-start gap-3 min-w-0">
                    <span
                      className={cn(
                        "flex-shrink-0 h-7 min-w-[28px] px-1.5 rounded-lg text-xs font-bold flex items-center justify-center transition-all",
                        selected
                          ? "bg-gradient-to-br from-indigo-500 to-blue-500 text-white shadow-sm"
                          : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 group-hover:bg-indigo-100 dark:group-hover:bg-indigo-950/40 group-hover:text-indigo-600 dark:group-hover:text-indigo-400"
                      )}
                    >
                      {letter}
                    </span>
                    <div className="flex-1 min-w-0 pt-0.5 text-sm font-medium text-slate-800 dark:text-slate-200">
                      <MathText content={displayOptionText} />
                    </div>
                  </div>
                </label>
              );
            })}
          </div>
        ) : (
          <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 text-amber-800 dark:text-amber-300 text-xs">
            No options available for this question.
          </div>
        )}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// SAVE STATUS PILL
// ─────────────────────────────────────────────────────────────────────────────

function SaveStatus({
  autoSaving,
  lastSaved,
  isOnline,
}: {
  autoSaving: boolean;
  lastSaved: Date | string | number | null;
  isOnline: boolean;
}) {
  const [relativeTime, setRelativeTime] = useState("");

  useEffect(() => {
    const update = () => {
      if (!lastSaved) {
        setRelativeTime("");
        return;
      }
      const timeMs =
        lastSaved instanceof Date
          ? lastSaved.getTime()
          : new Date(lastSaved).getTime();

      if (isNaN(timeMs)) {
        setRelativeTime("");
        return;
      }

      const diff = Math.floor((Date.now() - timeMs) / 1000);
      if (diff < 5) setRelativeTime("just now");
      else if (diff < 60) setRelativeTime(`${diff}s ago`);
      else setRelativeTime(`${Math.floor(diff / 60)}m ago`);
    };

    update();
    const t = setInterval(update, 5000);
    return () => clearInterval(t);
  }, [lastSaved]);

  if (!isOnline) {
    return (
      <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 text-xs font-semibold ring-1 ring-rose-200 dark:ring-rose-900/50">
        <WifiOff className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Offline</span>
      </div>
    );
  }

  if (autoSaving) {
    return (
      <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 text-xs font-semibold ring-1 ring-amber-200 dark:ring-amber-900/50">
        <Save className="h-3.5 w-3.5 animate-pulse" />
        <span className="hidden sm:inline">Saving…</span>
      </div>
    );
  }

  if (lastSaved) {
    return (
      <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 text-xs font-semibold ring-1 ring-emerald-200 dark:ring-emerald-900/50">
        <CheckCircle2 className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Saved {relativeTime}</span>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 text-xs">
      <Wifi className="h-3.5 w-3.5" />
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// TIMER PILL
// ─────────────────────────────────────────────────────────────────────────────

function TimerPill({ timeLeft }: { timeLeft: number }) {
  const safeTime = Math.max(0, isNaN(timeLeft) ? 0 : timeLeft);
  const isWarning = safeTime < 300;
  const isDanger = safeTime < 60;

  return (
    <div
      className={cn(
        "relative flex items-center gap-2 px-3.5 py-2 rounded-xl font-mono font-bold text-sm transition-all overflow-hidden ring-1",
        isDanger
          ? "bg-gradient-to-br from-rose-500 to-red-600 text-white ring-rose-300 dark:ring-rose-700 shadow-lg shadow-rose-500/30 dark:shadow-rose-950/50 animate-pulse"
          : isWarning
          ? "bg-gradient-to-br from-amber-50 to-orange-50 dark:from-amber-950/40 dark:to-orange-950/40 text-amber-700 dark:text-amber-400 ring-amber-200 dark:ring-amber-900/50 shadow-sm"
          : "bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-800 dark:to-slate-800/70 text-slate-700 dark:text-slate-300 ring-slate-200 dark:ring-slate-700"
      )}
    >
      <Clock
        className={cn(
          "h-4 w-4 shrink-0",
          isDanger
            ? "text-white"
            : isWarning
            ? "text-amber-600 dark:text-amber-400"
            : "text-slate-500 dark:text-slate-400"
        )}
      />
      <span className="tabular-nums tracking-wider text-[15px]">
        {formatTime(safeTime)}
      </span>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// QUESTION COUNTER PILL
// ─────────────────────────────────────────────────────────────────────────────

function QuestionCounter({
  currentIndex,
  total,
  answeredCount,
}: {
  currentIndex: number;
  total: number;
  answeredCount: number;
}) {
  return (
    <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-100/70 dark:bg-slate-800/70 ring-1 ring-slate-200 dark:ring-slate-700">
      <BookOpen className="h-3.5 w-3.5 text-slate-400 dark:text-slate-500" />
      <span className="text-xs tabular-nums">
        <span className="font-bold text-slate-900 dark:text-slate-100">
          {currentIndex + 1}
        </span>
        <span className="text-slate-400 dark:text-slate-500 mx-1">/</span>
        <span className="text-slate-600 dark:text-slate-400">{total}</span>
      </span>
      <div className="h-3 w-px bg-slate-300 dark:bg-slate-600" />
      <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold tabular-nums">
        {answeredCount} done
      </span>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// MAIN EXAM INTERFACE COMPONENT
// ─────────────────────────────────────────────────────────────────────────────

interface ExamInterfaceProps {
  exam: Exam | null;
  profile: StudentProfile | null;
  allQuestions: Question[];
  currentIndex: number;
  answers: Record<string, string>;
  flaggedQuestions: Set<string>;
  answeredCount: number;
  unansweredCount: number;
  progressPercentage: number;
  timeLeft: number;
  tabSwitches: number;
  fullscreenExits: number;
  isOnline: boolean;
  autoSaving: boolean;
  lastSaved: Date | null;
  showQuestionPalette: boolean;
  onUpdateAnswer: (questionId: string, value: string) => void;
  onToggleFlag: (questionId: string) => void;
  onNavigate: (direction: "prev" | "next") => void;
  onGoToQuestion: (index: number) => void;
  onTogglePalette: () => void;
  onSubmit: () => void;
}

export function ExamInterface({
  exam,
  profile,
  allQuestions,
  currentIndex,
  answers,
  flaggedQuestions,
  answeredCount,
  unansweredCount,
  progressPercentage,
  timeLeft,
  tabSwitches,
  fullscreenExits,
  isOnline,
  autoSaving,
  lastSaved,
  showQuestionPalette,
  onUpdateAnswer,
  onToggleFlag,
  onNavigate,
  onGoToQuestion,
  onTogglePalette,
  onSubmit,
}: ExamInterfaceProps) {
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [passageExpanded, setPassageExpanded] = useState(true);

  // Auto-scroll to top of question on question change
  useEffect(() => {
    if (typeof window !== "undefined" && window.scrollY > 80) {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [currentIndex]);

  const passageStorageKey = useMemo(() => {
    return `cbt_passage_expanded_${exam?.id || "default"}`;
  }, [exam?.id]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const stored = localStorage.getItem(passageStorageKey);
      if (stored !== null) {
        setPassageExpanded(JSON.parse(stored) === true);
      } else {
        setPassageExpanded(true);
      }
    } catch {
      setPassageExpanded(true);
    }
  }, [passageStorageKey]);

  const handleTogglePassage = useCallback(() => {
    setPassageExpanded((prev) => {
      const next = !prev;
      if (typeof window !== "undefined") {
        try {
          localStorage.setItem(passageStorageKey, JSON.stringify(next));
        } catch (err) {
          console.warn("Could not persist passage state to localStorage:", err);
        }
      }
      return next;
    });
  }, [passageStorageKey]);

  const currentQuestion = allQuestions[currentIndex];
  const isFlagged = currentQuestion
    ? flaggedQuestions.has(currentQuestion.id)
    : false;

  const currentOptions = useMemo(() => {
    return extractQuestionOptions(currentQuestion);
  }, [currentQuestion]);

  const currentSubQuestions: TheorySubQuestion[] = useMemo(() => {
    if (!currentQuestion || !Array.isArray(currentQuestion.sub_questions)) return [];
    return (currentQuestion.sub_questions as any[]).filter((sq) => {
      if (!sq) return false;
      if (typeof sq === "string") return sq.trim().length > 0;
      return Boolean(sq.question || sq.question_text || sq.text);
    });
  }, [currentQuestion]);

  const hasOptions = currentOptions.length >= 2;
  const isTheory = useMemo(() => {
    if (!currentQuestion) return false;
    if (hasOptions) return false;

    const qType = String(currentQuestion.type || "").toLowerCase();
    const qSubType = String((currentQuestion as any).question_type || "").toLowerCase();

    return (
      qType === "theory" ||
      qType === "essay" ||
      qSubType === "theory" ||
      qSubType === "essay" ||
      currentQuestion.is_theory === true ||
      currentSubQuestions.length > 0 ||
      currentOptions.length === 0
    );
  }, [currentQuestion, hasOptions, currentSubQuestions.length, currentOptions.length]);

  const isLast = currentIndex >= allQuestions.length - 1;
  const isFirst = currentIndex <= 0;

  // Dynamic question marks calculation
  const resolvedMarks = useMemo(() => {
    if (!currentQuestion) return 1;
    const rawMarks = currentQuestion.marks ?? (currentQuestion as any).points;
    if (rawMarks !== undefined && rawMarks !== null && !isNaN(Number(rawMarks)) && Number(rawMarks) > 0) {
      return Number(rawMarks);
    }
    return isTheory ? 10 : 0.5;
  }, [currentQuestion, isTheory]);

  // Memoized to avoid continuous re-rendering of TheoryAnswer during typing
  const theoryQuestionData = useMemo(() => {
    if (!currentQuestion) return null;
    const rawQ =
      typeof currentQuestion.question === "string"
        ? currentQuestion.question
        : typeof currentQuestion.question_text === "string"
        ? currentQuestion.question_text
        : "";
    const cleanedQ = cleanPromptText(rawQ, currentIndex);

    return {
      id: currentQuestion.id,
      question: cleanedQ,
      question_text: cleanedQ,
      marks: resolvedMarks,
      section_header:
        (currentQuestion as any).section_header ||
        (currentQuestion as any).sectionHeader ||
        (currentQuestion as any).section ||
        undefined,
      sub_questions: currentSubQuestions,
      image_url:
        currentQuestion.image_url ||
        (currentQuestion as any).imageUrl ||
        undefined,
      image_caption:
        currentQuestion.image_caption ||
        (currentQuestion as any).imageCaption ||
        undefined,
    };
  }, [currentQuestion, resolvedMarks, currentSubQuestions, currentIndex]);

  if (!currentQuestion) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-100 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 flex items-center justify-center transition-colors duration-300">
        <div className="text-center p-8 max-w-sm">
          <div className="relative h-24 w-24 mx-auto mb-5">
            <div className="absolute inset-0 bg-gradient-to-br from-slate-200 to-slate-300 dark:from-slate-800 dark:to-slate-700 rounded-3xl blur-xl opacity-40" />
            <div className="relative h-24 w-24 bg-gradient-to-br from-slate-100 to-slate-200 dark:from-slate-800 dark:to-slate-700 rounded-3xl flex items-center justify-center ring-1 ring-slate-200 dark:ring-slate-700">
              <AlertCircle className="h-11 w-11 text-slate-400 dark:text-slate-500" />
            </div>
          </div>
          <p className="text-slate-900 dark:text-slate-100 text-lg font-bold">
            No questions available
          </p>
          <p className="text-slate-500 dark:text-slate-400 text-sm mt-1.5">
            This exam has no questions loaded.
          </p>
        </div>
      </div>
    );
  }

  const examTitle = typeof exam?.title === "string" ? exam.title : "";
  const examSubject = typeof exam?.subject === "string" ? exam.subject : "";
  const studentName =
    typeof profile?.full_name === "string" ? profile.full_name : "";
  const studentId =
    profile && typeof profile === "object" && "id" in profile
      ? String((profile as { id?: string | number }).id ?? "")
      : undefined;
  const profileInitial =
    typeof studentName === "string" && studentName.trim().length > 0
      ? studentName.trim().charAt(0).toUpperCase()
      : "S";

  const passageText =
    typeof exam?.passage_text === "string" && exam.passage_text.trim()
      ? exam.passage_text
      : typeof (exam as any)?.reading_passage === "string" && (exam as any).reading_passage.trim()
      ? (exam as any).reading_passage
      : typeof (exam as any)?.passage === "string"
      ? (exam as any).passage
      : "";

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50/30 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 transition-colors duration-300">
      {/* ── TOP BAR ──────────────────────────────────────────────────────── */}
      <header className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border-b border-slate-200/70 dark:border-slate-800 sticky top-0 z-30 shadow-sm">
        <div className="max-w-7xl mx-auto px-3 sm:px-5 py-2.5">
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="lg:hidden h-9 w-9 shrink-0 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"
              onClick={() => setMobileSidebarOpen(true)}
            >
              <Menu className="h-5 w-5" />
            </Button>

            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div className="relative shrink-0">
                <div className="absolute inset-0 bg-gradient-to-br from-indigo-400 to-purple-500 rounded-full blur-md opacity-40" />
                {profile?.photo_url ? (
                  <Image
                    src={profile.photo_url}
                    alt=""
                    width={38}
                    height={38}
                    className="relative rounded-full object-cover ring-2 ring-white dark:ring-slate-800 shadow-md"
                    unoptimized
                  />
                ) : (
                  <div className="relative h-[38px] w-[38px] bg-gradient-to-br from-indigo-500 to-purple-600 rounded-full flex items-center justify-center shadow-md ring-2 ring-white dark:ring-slate-800">
                    <span className="text-white font-bold text-sm">
                      {profileInitial}
                    </span>
                  </div>
                )}
              </div>
              <div className="min-w-0">
                <h1 className="font-bold text-slate-900 dark:text-slate-100 text-sm sm:text-[15px] truncate leading-tight">
                  {examTitle}
                </h1>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate hidden sm:block mt-0.5">
                  <span className="font-medium">{studentName}</span>
                  <span className="text-slate-300 dark:text-slate-600 mx-1.5">
                    ·
                  </span>
                  {examSubject}
                </p>
              </div>
            </div>

            <div className="hidden md:flex shrink-0">
              <QuestionCounter
                currentIndex={currentIndex}
                total={allQuestions.length}
                answeredCount={answeredCount}
              />
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <SaveStatus
                autoSaving={autoSaving}
                lastSaved={lastSaved}
                isOnline={isOnline}
              />
              <TimerPill timeLeft={timeLeft} />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => onToggleFlag(currentQuestion.id)}
                className={cn(
                  "h-9 px-2.5 gap-1.5 rounded-xl transition-all",
                  isFlagged
                    ? "text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-950/60 ring-1 ring-amber-200 dark:ring-amber-900/50"
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                )}
              >
                <Flag
                  className={cn(
                    "h-4 w-4",
                    isFlagged &&
                      "fill-amber-500 text-amber-600 dark:text-amber-400"
                  )}
                />
                <span className="hidden sm:inline text-xs font-semibold">
                  {isFlagged ? "Flagged" : "Flag"}
                </span>
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={onSubmit}
                className="relative overflow-hidden bg-gradient-to-br from-indigo-600 to-blue-700 hover:from-indigo-700 hover:to-blue-800 dark:from-indigo-700 dark:to-blue-800 dark:hover:from-indigo-800 dark:hover:to-blue-900 text-white h-9 px-3 sm:px-4 text-xs sm:text-sm font-bold rounded-xl shadow-md shadow-indigo-500/30 dark:shadow-indigo-950/50 gap-1.5"
              >
                <Send className="h-3.5 w-3.5" />
                <span className="hidden xs:inline">Submit</span>
              </Button>
            </div>
          </div>

          {/* Progress bar */}
          <div className="mt-2.5 flex items-center gap-3">
            <div className="relative flex-1 h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${progressPercentage}%` }}
                transition={{ duration: 0.4, ease: "easeOut" }}
                className="absolute inset-y-0 left-0 bg-gradient-to-r from-indigo-500 via-blue-500 to-cyan-500 rounded-full shadow-sm"
              />
            </div>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums shrink-0 font-medium">
              {answeredCount}/{allQuestions.length}
            </span>
          </div>
        </div>
      </header>

      {/* ── COLLAPSIBLE COMPREHENSION READING PASSAGE ─────────────────────── */}
      {passageText && (
        <ReadingPassageDock
          passageText={passageText}
          isExpanded={passageExpanded}
          onToggle={handleTogglePassage}
        />
      )}

      {/* ── MAIN CONTENT ─────────────────────────────────────────────────── */}
      <main className="max-w-7xl mx-auto px-3 sm:px-5 py-5 sm:py-7">
        <div className="flex flex-col lg:flex-row gap-6">
          <div className="flex-1 min-w-0 space-y-4">
            <div key={currentQuestion.id} className="transition-opacity duration-150">
              {isTheory && theoryQuestionData ? (
                <TheoryAnswer
                  answer={answers[currentQuestion.id] || ""}
                  onChange={(value: string) =>
                    onUpdateAnswer(currentQuestion.id, value)
                  }
                  examId={exam?.id || ""}
                  studentId={studentId}
                  question={theoryQuestionData}
                  questionNumber={currentIndex + 1}
                />
              ) : (
                <ObjectiveQuestionCard
                  question={currentQuestion}
                  questionIndex={currentIndex}
                  answer={answers[currentQuestion.id] || ""}
                  onAnswer={(value: string) =>
                    onUpdateAnswer(currentQuestion.id, value)
                  }
                  marks={resolvedMarks}
                />
              )}
            </div>

            {/* Navigation controls */}
            <div className="flex items-center gap-2.5">
              <Button
                type="button"
                variant="outline"
                onClick={(e) => {
                  e.preventDefault();
                  if (!isFirst) onNavigate("prev");
                }}
                disabled={isFirst}
                className="flex-1 h-12 rounded-2xl border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 hover:border-slate-300 dark:hover:border-slate-600 gap-2 font-semibold text-sm disabled:opacity-40 shadow-sm transition-colors"
              >
                <ChevronLeft className="h-4 w-4" />
                <span className="hidden xs:inline">Previous</span>
              </Button>

              <Button
                type="button"
                variant="outline"
                onClick={(e) => {
                  e.preventDefault();
                  onTogglePalette();
                }}
                className={cn(
                  "h-12 px-4 rounded-2xl gap-1.5 font-semibold text-sm transition-all shadow-sm",
                  showQuestionPalette
                    ? "bg-gradient-to-br from-indigo-50 to-blue-50 dark:from-indigo-950/40 dark:to-blue-950/30 border-indigo-300 dark:border-indigo-700 text-indigo-700 dark:text-indigo-300 ring-1 ring-indigo-200 dark:ring-indigo-900/50"
                    : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800"
                )}
                title="Question palette"
              >
                <Layers className="h-4 w-4" />
                <span className="hidden sm:inline text-xs">Palette</span>
              </Button>

              <Button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  if (isLast) {
                    onSubmit();
                  } else {
                    onNavigate("next");
                  }
                }}
                className={cn(
                  "flex-1 h-12 rounded-2xl gap-2 font-bold text-sm shadow-md transition-all active:scale-[0.99]",
                  isLast
                    ? "bg-gradient-to-br from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 dark:from-emerald-600 dark:to-teal-700 dark:hover:from-emerald-700 dark:hover:to-teal-800 text-white shadow-emerald-500/30 dark:shadow-emerald-950/50"
                    : "bg-gradient-to-br from-indigo-600 to-blue-700 hover:from-indigo-700 hover:to-blue-800 dark:from-indigo-700 dark:to-blue-800 dark:hover:from-indigo-800 dark:hover:to-blue-900 text-white shadow-indigo-500/30 dark:shadow-indigo-950/50"
                )}
              >
                {isLast ? (
                  <>
                    <Sparkles className="h-4 w-4" />
                    Finish & Submit
                  </>
                ) : (
                  <>
                    Next <ChevronRight className="h-4 w-4" />
                  </>
                )}
              </Button>
            </div>

            {/* Question Palette Drawer Accordion */}
            <AnimatePresence>
              {showQuestionPalette && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.2 }}
                  className="overflow-hidden"
                >
                  <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden">
                    <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 bg-gradient-to-r from-slate-50 to-slate-100/50 dark:from-slate-800/60 dark:to-slate-800/40 flex items-center gap-2">
                      <div className="h-6 w-6 rounded-lg bg-gradient-to-br from-indigo-500 to-blue-600 flex items-center justify-center">
                        <Layers className="h-3 w-3 text-white" />
                      </div>
                      <span className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                        Question Palette
                      </span>
                    </div>
                    <div className="p-4">
                      <QuestionPalette
                        questions={allQuestions}
                        currentIndex={currentIndex}
                        answers={answers}
                        flaggedQuestions={flaggedQuestions}
                        onGoToQuestion={onGoToQuestion}
                      />
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Mobile Question Info Footer */}
            <div className="flex md:hidden items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400 py-2">
              <Circle className="h-2 w-2 fill-indigo-500 text-indigo-500" />
              <span>
                Question{" "}
                <span className="font-bold text-slate-700 dark:text-slate-300">
                  {currentIndex + 1}
                </span>{" "}
                of {allQuestions.length}
              </span>
              <span className="text-slate-300 dark:text-slate-600">·</span>
              <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                {answeredCount} answered
              </span>
            </div>
          </div>

          {/* Desktop Right Sidebar */}
          <aside className="hidden lg:block lg:w-72 xl:w-80 shrink-0">
            <div className="sticky top-[94px]">
              <ExamSidebar
                profile={profile}
                exam={exam}
                answeredCount={answeredCount}
                flaggedCount={flaggedQuestions.size}
                unansweredCount={unansweredCount}
                progressPercentage={progressPercentage}
                tabSwitches={tabSwitches}
                fullscreenExits={fullscreenExits}
                isOnline={isOnline}
              />
            </div>
          </aside>
        </div>
      </main>

      {/* Mobile Sidebar Sheet */}
      <Sheet open={mobileSidebarOpen} onOpenChange={setMobileSidebarOpen}>
        <SheetContent
          side="right"
          className="w-[88vw] max-w-[340px] p-0 bg-gradient-to-br from-slate-50 to-white dark:from-slate-900 dark:to-slate-950 border-slate-200 dark:border-slate-800"
        >
          <div className="h-full overflow-y-auto p-4">
            <ExamSidebar
              profile={profile}
              exam={exam}
              answeredCount={answeredCount}
              flaggedCount={flaggedQuestions.size}
              unansweredCount={unansweredCount}
              progressPercentage={progressPercentage}
              tabSwitches={tabSwitches}
              fullscreenExits={fullscreenExits}
              isOnline={isOnline}
            />
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}