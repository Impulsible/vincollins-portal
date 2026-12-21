/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { supabase } from "@/lib/supabase";
import { Header } from "@/components/layout/header";
import { StudentSidebar } from "@/components/student/StudentSidebar";
import { QuestionContent } from "@/components/shared/QuestionContent";
import { ExportDocumentModal } from "@/components/shared/ExportDocumentModal";
import { getDynamicCurrentSession } from "@/lib/academic-session";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import {
  Loader2,
  BookOpen,
  CheckCircle2,
  Filter,
  RotateCcw,
  HelpCircle,
  Download,
  Library,
  Eraser,
  FileText,
  Search,
  Clock,
  Award,
  Layers,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Home,
  ArrowLeft,
  RefreshCw,
  Lightbulb,
  Edit3,
  Sparkles,
  GraduationCap,
  BookMarked,
} from "lucide-react";
import Link from "next/link";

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
  is_active?: boolean;
}

interface BankQuestion {
  id: string;
  subject: string;
  class_level: string;
  department?: string;
  term: string;
  session_year: string;
  question_type: "objective" | "theory";
  question_text: string;
  passage?: string; // Comprehension Passage Text
  passage_title?: string; // Optional Comprehension Title
  passage_id?: string; // Grouping identifier for deduplication
  options?: any[];
  correct_answer?: string;
  explanation?: string;
  marks?: number;
  sub_questions?: any[];
  image_url?: string;
  image_caption?: string;
  source_exam_id?: string;
  topic?: string;
  instructions?: string;
}

interface PastExamPaper {
  id: string;
  title: string;
  subject: string;
  class: string;
  department?: string;
  term: string;
  session: string;
  duration?: number;
  total_marks?: number;
  questions_count: number;
  obj_count: number;
  theory_count: number;
  end_date?: string;
  has_passage?: boolean;
  questions: any[];
}

const DEFAULT_SUBJECTS = [
  "French",
  "English Language",
  "Mathematics",
  "Literature in English",
  "Physics",
  "Chemistry",
  "Biology",
  "Economics",
  "Government",
  "Civic Education",
  "Further Mathematics",
  "Agricultural Science",
  "Commerce",
  "Financial Accounting",
  "Christian Religious Studies",
  "Islamic Religious Studies",
  "Geography",
  "Computer Studies",
];

const BASE_SESSION_START_YEAR = 2025;

const extractClassDetails = (cls?: string, dept?: string) => {
  if (!cls) return { canonical: "JSS 1", arm: "General", fullLabel: "JSS 1" };
  const raw = cls.trim().toUpperCase().replace(/\s+/g, " ");
  let canonical = "JSS 1";
  if (raw.includes("JSS 1") || raw.includes("JSS1") || raw.includes("JS 1") || raw.includes("JS1")) canonical = "JSS 1";
  else if (raw.includes("JSS 2") || raw.includes("JSS2") || raw.includes("JS 2") || raw.includes("JS2")) canonical = "JSS 2";
  else if (raw.includes("JSS 3") || raw.includes("JSS3") || raw.includes("JS 3") || raw.includes("JS3")) canonical = "JSS 3";
  else if (raw.includes("SS 1") || raw.includes("SS1") || raw.includes("SSS 1") || raw.includes("SSS1")) canonical = "SS 1";
  else if (raw.includes("SS 2") || raw.includes("SS2") || raw.includes("SSS 2") || raw.includes("SSS2")) canonical = "SS 2";
  else if (raw.includes("SS 3") || raw.includes("SS3") || raw.includes("SSS 3") || raw.includes("SSS3")) canonical = "SS 3";

  let arm = dept || "General";
  if (raw.includes("SCIENCE")) arm = "Science";
  else if (raw.includes("ART")) arm = "Arts";
  else if (raw.includes("COMMERCIAL")) arm = "Commercial";

  return {
    canonical,
    arm,
    fullLabel: arm !== "General" ? `${canonical} ${arm}` : canonical,
  };
};

const isClassLevelMatch = (examClass: string | undefined, studentCanonical: string): boolean => {
  if (!examClass || !examClass.trim()) return true;
  const ex = examClass.trim().toUpperCase();
  const tgt = studentCanonical.trim().toUpperCase();
  if (ex === "ALL" || ex === "GENERAL" || ex.includes("ALL CLASSES")) return true;

  const isTgtJunior = tgt.includes("JSS") || tgt.includes("JS");
  const isExJunior = ex.includes("JSS") || ex.includes("JS") || ex.includes("JUNIOR");
  if (isTgtJunior !== isExJunior) return false;

  const tgtDigit = tgt.replace(/[^1-3]/g, "");
  const exDigit = ex.replace(/[^1-3]/g, "");
  if (tgtDigit && exDigit && tgtDigit !== exDigit) return false;

  return true;
};

const normTermLabel = (term?: string): string => {
  if (!term) return "First Term";
  const t = term.toLowerCase().trim();
  if (t.includes("third") || t.includes("3rd") || t === "3") return "Third Term";
  if (t.includes("second") || t.includes("2nd") || t === "2") return "Second Term";
  if (t.includes("first") || t.includes("1st") || t === "1") return "First Term";
  return term;
};

const isTermMatch = (term1?: string, term2?: string): boolean => {
  if (!term1 || !term2) return false;
  if (term1 === "all" || term2 === "all") return true;
  return normTermLabel(term1) === normTermLabel(term2);
};

const detectQuestionType = (q: any, defaultType?: "objective" | "theory"): "objective" | "theory" => {
  if (defaultType) return defaultType;
  const rawType = (q.type || q.question_type || q.section || q.kind || "").toLowerCase();
  if (
    rawType.includes("theory") ||
    rawType.includes("essay") ||
    rawType.includes("structural") ||
    rawType.includes("subjective") ||
    rawType.includes("descriptive") ||
    rawType.includes("practical") ||
    rawType.includes("section b") ||
    rawType.includes("section_b") ||
    rawType.includes("part b") ||
    rawType.includes("part_b") ||
    q.is_theory === true ||
    q.is_essay === true
  ) {
    return "theory";
  }
  if (Array.isArray(q.sub_questions) && q.sub_questions.length > 0) {
    return "theory";
  }
  if (Array.isArray(q.options) && q.options.length > 1) {
    return "objective";
  }
  if (!q.options || (Array.isArray(q.options) && q.options.length === 0)) {
    return "theory";
  }
  return "objective";
};

const cleanText = (str?: any): string => {
  if (!str || typeof str !== "string") return "";
  return str
    .replace(/<br\s*[\/]?>/gi, "\n")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
};

/**
 * Detects question ranges in French or English instructions
 * Examples: "questions 1 à 5", "questions 1 to 5", "questions 1 - 5", "numéros 1 à 5"
 */
const detectPassageRange = (text: string): { start: number; end: number } | null => {
  if (!text) return null;
  const regex = /(?:questions?|num[eé]ros?|q\.?)\s*(\d+)\s*(?:to|-|–|—|à|a|au|through)\s*(?:questions?|num[eé]ros?|q\.?)?\s*(\d+)/i;
  const match = text.match(regex);
  if (match) {
    const start = parseInt(match[1], 10);
    const end = parseInt(match[2], 10);
    if (!isNaN(start) && !isNaN(end) && start > 0 && end >= start) {
      return { start, end };
    }
  }
  return null;
};

const getQuestionSignature = (q: any): string => {
  const text = (q.question_text || q.question || q.text || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
  const subject = (q.subject || "").trim().toLowerCase();
  const qType = detectQuestionType(q, q.question_type);
  let subSig = "";
  if (Array.isArray(q.sub_questions) && q.sub_questions.length > 0) {
    subSig = q.sub_questions
      .map((s: any) =>
        (s.text || s.question_text || s.question || "")
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]/g, "")
          .slice(0, 30)
      )
      .join("|");
  }
  return `${subject}::${qType}::${text.slice(0, 120)}::${subSig}`;
};

const formatProfileForHeader = (profile: StudentProfile | null) => {
  if (!profile) return undefined;
  return {
    id: profile.id,
    name: profile.full_name,
    firstName: profile.first_name || profile.full_name?.split(" ")[0] || "Student",
    email: profile.email,
    role: "student" as const,
    avatar: profile.photo_url || undefined,
    isAuthenticated: true,
  };
};

export default function StudentPastQuestionsPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const dynamicCurrentSession = useMemo(() => {
    const raw = getDynamicCurrentSession();
    const startYear = parseInt(raw?.split("/")[0], 10);
    if (isNaN(startYear) || startYear < BASE_SESSION_START_YEAR) {
      return `${BASE_SESSION_START_YEAR}/${BASE_SESSION_START_YEAR + 1}`;
    }
    return raw;
  }, []);

  const [dbSubjects, setDbSubjects] = useState<string[]>([]);
  const [dbSessions, setDbSessions] = useState<string[]>([]);
  const [pastExams, setPastExams] = useState<PastExamPaper[]>([]);
  const [questions, setQuestions] = useState<BankQuestion[]>([]);
  const [viewMode, setViewMode] = useState<"exams" | "questions">("exams");

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSubject, setSelectedSubject] = useState<string>("all");
  const [selectedSession, setSelectedSession] = useState<string>("all");
  const [selectedTerm, setSelectedTerm] = useState<string>("all");
  const [selectedArm, setSelectedArm] = useState<string>("all");
  const [questionTypeFilter, setQuestionTypeFilter] = useState<"all" | "objective" | "theory">("all");

  const [userAnswers, setUserAnswers] = useState<Record<string, string>>({});
  const [revealedSolutions, setRevealedSolutions] = useState<Record<string, boolean>>({});
  const [studentDrafts, setStudentDrafts] = useState<Record<string, string>>({});
  const [activeDraftBoxes, setActiveDraftBoxes] = useState<Record<string, boolean>>({});
  const [collapsedPassages, setCollapsedPassages] = useState<Record<string, boolean>>({});
  const [showExportModal, setShowExportModal] = useState(false);

  const loadSubjects = useCallback(async () => {
    try {
      const { data, error } = await supabase.from("subjects").select("*");
      if (!error && data && data.length > 0) {
        const names = data
          .map((s: any) => s.name || s.title || s.subject_name || s.subject)
          .filter(Boolean);
        setDbSubjects(Array.from(new Set(names)));
      } else {
        setDbSubjects(DEFAULT_SUBJECTS);
      }
    } catch {
      setDbSubjects(DEFAULT_SUBJECTS);
    }
  }, []);

  const loadSessions = useCallback(() => {
    const sessionSet = new Set<string>();
    try {
      const currentStartYear = parseInt(dynamicCurrentSession.split("/")[0], 10);
      const targetMaxYear = Math.max(
        !isNaN(currentStartYear) ? currentStartYear + 1 : BASE_SESSION_START_YEAR + 1,
        BASE_SESSION_START_YEAR + 1
      );
      for (let y = BASE_SESSION_START_YEAR; y <= targetMaxYear; y++) {
        sessionSet.add(`${y}/${y + 1}`);
      }
    } catch (e) {
      console.warn("Could not calculate dynamic session window:", e);
      sessionSet.add(`${BASE_SESSION_START_YEAR}/${BASE_SESSION_START_YEAR + 1}`);
    }
    setDbSessions(Array.from(sessionSet).filter(Boolean).sort().reverse());
  }, [dynamicCurrentSession]);

  const loadArchive = useCallback(
    async (showToast = false) => {
      if (showToast) setRefreshing(true);
      else setLoading(true);

      try {
        loadSessions();
        await loadSubjects();

        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (!session?.user) {
          window.location.replace("/portal");
          return;
        }

        const { data: prof, error: profErr } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", session.user.id)
          .maybeSingle();

        if (profErr || !prof) {
          toast.error("Failed to load profile");
          return;
        }

        if (prof.is_active === false) {
          toast.error("Past Questions are disabled for archived student accounts.");
          router.replace("/student");
          return;
        }

        setProfile(prof);
        const { canonical } = extractClassDetails(prof.class, prof.department);

        // A. Question Bank Items
        const { data: qData } = await supabase
          .from("question_bank")
          .select("*")
          .order("created_at", { ascending: false });

        const seenGlobalSignatures = new Set<string>();
        const bankQuestions: BankQuestion[] = [];

        (qData || []).forEach((q: any) => {
          if (!isClassLevelMatch(q.class_level || q.class, canonical)) return;
          const signature = getQuestionSignature(q);
          if (seenGlobalSignatures.has(signature)) return;
          seenGlobalSignatures.add(signature);

          const qPassage = cleanText(
            q.passage_text || q.passage || q.comprehension || q.reading_text || q.context || q.case_study
          );

          bankQuestions.push({
            ...q,
            term: normTermLabel(q.term),
            session_year: q.session_year || q.academic_year || dynamicCurrentSession,
            question_type: detectQuestionType(q, q.question_type?.toLowerCase() === "theory" ? "theory" : undefined),
            topic: q.topic || `${q.subject || "General"} Core Curriculum`,
            passage: qPassage || undefined,
            passage_title: q.passage_title || q.comprehension_title,
            passage_id: qPassage ? `bank_pass_${qPassage.slice(0, 30).replace(/\W+/g, "")}` : undefined,
          });
        });

        // B. Exams Table (READS passage_text directly from exams table)
        const { data: examData } = await supabase
          .from("exams")
          .select("*")
          .order("created_at", { ascending: false });

        const validPastExams: PastExamPaper[] = [];
        const examQuestionsFallback: BankQuestion[] = [];
        const examsNeedingQuestionsFetch: string[] = [];

        if (examData && Array.isArray(examData)) {
          for (const ex of examData) {
            const status = (ex.status || "").toLowerCase();
            if (status === "draft") continue;

            const examClass = ex.class || ex.class_id || ex.class_level || ex.grade || ex.target_class || "";
            if (examClass && !isClassLevelMatch(examClass, canonical)) continue;

            // CONFIRMED DATABASE COLUMN: ex.passage_text
            const examDirectPassage = cleanText(ex.passage_text || ex.passage || ex.comprehension || ex.reading_text);
            const examInstructions = cleanText(ex.instructions);
            const primaryExamPassage =
              examDirectPassage ||
              (examInstructions.length > 70 && /passage|comprehension|lisez|read/i.test(examInstructions)
                ? examInstructions
                : undefined);
            const examPassageTitle =
              ex.passage_title || ex.comprehension_title || (primaryExamPassage ? "Comprehension Passage" : undefined);

            const passageRange = detectPassageRange(`${examInstructions} ${primaryExamPassage || ""}`);
            const examPassageId = primaryExamPassage
              ? `pass_${ex.id}_${primaryExamPassage.slice(0, 25).replace(/\W+/g, "")}`
              : undefined;

            const seenInExam = new Set<string>();
            const rawQuestionItems: {
              raw: any;
              defaultType?: "objective" | "theory";
              passage?: string;
              passageTitle?: string;
              passageId?: string;
            }[] = [];

            const appendRaw = (
              rawItem: any,
              defType?: "objective" | "theory",
              passageText?: string,
              passageTitle?: string,
              qIndex?: number,
              isSectionPassage?: boolean
            ) => {
              if (!rawItem) return;
              const sig = getQuestionSignature({ ...rawItem, subject: ex.subject, question_type: defType });
              if (seenInExam.has(sig)) return;
              seenInExam.add(sig);

              const qNum =
                parseInt(rawItem.question_number || rawItem.number || rawItem.q_num, 10) ||
                (qIndex !== undefined ? qIndex + 1 : 1);

              let resolvedPassage = cleanText(
                rawItem.passage_text || rawItem.passage || rawItem.comprehension || rawItem.reading_text
              );
              let resolvedPassageTitle = rawItem.passage_title || rawItem.comprehension_title;

              // Only assign exam-level passage if within detected question range
              if (!resolvedPassage) {
                if (isSectionPassage && passageText) {
                  resolvedPassage = passageText;
                  resolvedPassageTitle = passageTitle || examPassageTitle;
                } else if (passageText) {
                  if (passageRange) {
                    if (qNum >= passageRange.start && qNum <= passageRange.end) {
                      resolvedPassage = passageText;
                      resolvedPassageTitle = passageTitle || examPassageTitle;
                    }
                  } else {
                    // Fallback: If no range specified, comprehension typically covers the first 5 questions
                    if (qNum <= 5) {
                      resolvedPassage = passageText;
                      resolvedPassageTitle = passageTitle || examPassageTitle;
                    }
                  }
                }
              }

              rawQuestionItems.push({
                raw: rawItem,
                defaultType: defType,
                passage: resolvedPassage || undefined,
                passageTitle: resolvedPassageTitle || (resolvedPassage ? "Comprehension Passage" : undefined),
                passageId: resolvedPassage ? (examPassageId || `pass_q_${rawItem.id || qIndex}`) : undefined,
              });
            };

            // Direct questions array
            if (Array.isArray(ex.questions)) {
              ex.questions.forEach((q: any, qIdx: number) =>
                appendRaw(q, undefined, primaryExamPassage, examPassageTitle, qIdx)
              );
            } else if (ex.questions && typeof ex.questions === "object") {
              if (Array.isArray(ex.questions.objective)) {
                ex.questions.objective.forEach((q: any, qIdx: number) =>
                  appendRaw(q, "objective", primaryExamPassage, examPassageTitle, qIdx)
                );
              }
              if (Array.isArray(ex.questions.theory)) {
                ex.questions.theory.forEach((q: any, qIdx: number) =>
                  appendRaw(q, "theory", primaryExamPassage, examPassageTitle, qIdx)
                );
              }
              if (Array.isArray(ex.questions.essay)) {
                ex.questions.essay.forEach((q: any, qIdx: number) =>
                  appendRaw(q, "theory", primaryExamPassage, examPassageTitle, qIdx)
                );
              }
              if (Array.isArray(ex.questions.section_a)) {
                ex.questions.section_a.forEach((q: any, qIdx: number) =>
                  appendRaw(q, "objective", primaryExamPassage, examPassageTitle, qIdx)
                );
              }
              if (Array.isArray(ex.questions.section_b)) {
                ex.questions.section_b.forEach((q: any, qIdx: number) =>
                  appendRaw(q, "theory", primaryExamPassage, examPassageTitle, qIdx)
                );
              }
              if (Array.isArray(ex.questions.questions)) {
                ex.questions.questions.forEach((q: any, qIdx: number) =>
                  appendRaw(q, undefined, primaryExamPassage, examPassageTitle, qIdx)
                );
              }
            }

            if (Array.isArray(ex.theory_questions)) {
              ex.theory_questions.forEach((q: any, qIdx: number) =>
                appendRaw(q, "theory", primaryExamPassage, examPassageTitle, qIdx)
              );
            }
            if (Array.isArray(ex.essay_questions)) {
              ex.essay_questions.forEach((q: any, qIdx: number) =>
                appendRaw(q, "theory", primaryExamPassage, examPassageTitle, qIdx)
              );
            }

            // Section-Level Passages
            if (Array.isArray(ex.sections)) {
              ex.sections.forEach((sec: any) => {
                const isSecTheory =
                  (sec.title || sec.name || sec.type || "").toLowerCase().includes("theory") ||
                  (sec.title || sec.name || sec.type || "").toLowerCase().includes("essay") ||
                  (sec.title || sec.name || sec.type || "").toLowerCase().includes("section b");

                const isSecComprehension =
                  (sec.title || sec.name || "").toLowerCase().includes("comprehension") ||
                  (sec.title || sec.name || "").toLowerCase().includes("passage") ||
                  (sec.title || sec.name || "").toLowerCase().includes("lecture") ||
                  (sec.title || sec.name || "").toLowerCase().includes("reading");

                const secPassage =
                  cleanText(
                    sec.passage_text || sec.passage || sec.comprehension || sec.reading_text || sec.instructions_passage
                  ) || (isSecComprehension ? primaryExamPassage : undefined);

                const secPassageTitle = sec.passage_title || sec.title || (secPassage ? "Comprehension Passage" : undefined);
                const secQs = Array.isArray(sec.questions) ? sec.questions : [];

                secQs.forEach((q: any, qIdx: number) =>
                  appendRaw(q, isSecTheory ? "theory" : undefined, secPassage, secPassageTitle, qIdx, true)
                );
              });
            }

            if (rawQuestionItems.length === 0) {
              examsNeedingQuestionsFetch.push(ex.id);
            }

            // Safely resolve session year without requiring column 'session'
            const examSession =
              ex.session_year ||
              ex.academic_year ||
              ex.academic_session ||
              ex.session_name ||
              dynamicCurrentSession;
            const examTerm = normTermLabel(ex.term);

            let objCount = 0;
            let theoryCount = 0;

            rawQuestionItems.forEach((item, idx) => {
              const rq = item.raw;
              const text = cleanText(rq.question_text || rq.question || rq.text);
              if (!text && (!rq.sub_questions || rq.sub_questions.length === 0)) return;

              const qType = detectQuestionType(rq, item.defaultType);
              if (qType === "theory") theoryCount++;
              else objCount++;

              const globalSig = getQuestionSignature({ ...rq, subject: ex.subject, question_type: qType });
              if (seenGlobalSignatures.has(globalSig)) return;
              seenGlobalSignatures.add(globalSig);

              examQuestionsFallback.push({
                id: rq.id || `${ex.id}-${idx}`,
                subject: ex.subject || "French",
                class_level: canonical,
                department: ex.department,
                term: examTerm,
                session_year: examSession,
                question_type: qType,
                question_text: text || "Refer to the sub-questions below:",
                passage: item.passage,
                passage_title: item.passageTitle,
                passage_id: item.passageId,
                options: Array.isArray(rq.options) ? rq.options : [],
                correct_answer: cleanText(rq.correct_answer || rq.answer),
                explanation: cleanText(
                  rq.explanation || rq.marking_guide || rq.rubric || rq.solution || rq.marking_scheme
                ),
                marks: rq.marks || (qType === "theory" ? 10 : 1),
                sub_questions: rq.sub_questions || [],
                image_url: rq.image_url || rq.imageUrl,
                image_caption: rq.image_caption,
                source_exam_id: ex.id,
                topic: rq.topic || ex.topic || `${ex.subject || "Subject"} Topic`,
                instructions: cleanText(ex.instructions),
              });
            });

            validPastExams.push({
              id: ex.id,
              title: ex.title || `${ex.subject} ${examTerm} Exam`,
              subject: ex.subject || "French",
              class: examClass || canonical,
              department: ex.department,
              term: examTerm,
              session: examSession,
              duration: ex.duration || ex.duration_minutes || 60,
              total_marks: ex.total_marks || rawQuestionItems.length || 100,
              questions_count: rawQuestionItems.length,
              obj_count: objCount,
              theory_count: theoryCount,
              end_date: ex.end_date,
              has_passage: !!primaryExamPassage || rawQuestionItems.some((i) => !!i.passage),
              questions: rawQuestionItems.map((i) => i.raw),
            });
          }
        }

        // C. Fallback for relational questions table
        if (examsNeedingQuestionsFetch.length > 0) {
          try {
            const { data: relationalQs } = await supabase
              .from("questions")
              .select("*")
              .in("exam_id", examsNeedingQuestionsFetch);

            if (relationalQs && relationalQs.length > 0) {
              relationalQs.forEach((rq: any) => {
                const matchedExam = validPastExams.find((e) => e.id === rq.exam_id);
                const rawExam = examData?.find((e: any) => e.id === rq.exam_id);
                const qType = detectQuestionType(rq);

                if (matchedExam) {
                  matchedExam.questions.push(rq);
                  matchedExam.questions_count = matchedExam.questions.length;
                  if (qType === "theory") matchedExam.theory_count++;
                  else matchedExam.obj_count++;
                }

                const text = cleanText(rq.question_text || rq.question || rq.text);
                if (text || rq.sub_questions) {
                  const globalSig = getQuestionSignature({
                    ...rq,
                    subject: matchedExam?.subject,
                    question_type: qType,
                  });
                  if (seenGlobalSignatures.has(globalSig)) return;
                  seenGlobalSignatures.add(globalSig);

                  const inheritedPassage =
                    cleanText(rq.passage_text || rq.passage || rq.comprehension || rq.reading_text || rq.context) ||
                    cleanText(rawExam?.passage_text || rawExam?.passage || rawExam?.comprehension);

                  examQuestionsFallback.push({
                    id: rq.id,
                    subject: matchedExam?.subject || "French",
                    class_level: canonical,
                    department: matchedExam?.department,
                    term: matchedExam?.term || "First Term",
                    session_year: matchedExam?.session || dynamicCurrentSession,
                    question_type: qType,
                    question_text: text || "Refer to sub-questions below:",
                    passage: inheritedPassage || undefined,
                    passage_title: rq.passage_title || rq.comprehension_title || rawExam?.passage_title,
                    passage_id: inheritedPassage ? `pass_${rq.exam_id || "rel"}` : undefined,
                    options: Array.isArray(rq.options) ? rq.options : [],
                    correct_answer: cleanText(rq.correct_answer || rq.answer),
                    explanation: cleanText(
                      rq.explanation || rq.marking_guide || rq.rubric || rq.solution || rq.marking_scheme
                    ),
                    marks: rq.marks || (qType === "theory" ? 10 : 1),
                    sub_questions: rq.sub_questions || [],
                    image_url: rq.image_url || rq.imageUrl,
                    image_caption: rq.image_caption,
                    source_exam_id: rq.exam_id,
                    topic: rq.topic || `${matchedExam?.subject || "General"} Revision`,
                  });
                }
              });
            }
          } catch {
            // Relational table optional
          }
        }

        setPastExams(validPastExams);
        setQuestions([...bankQuestions, ...examQuestionsFallback]);
        if (showToast) toast.success("Past questions and comprehension passages updated!");
      } catch (e: any) {
        console.error(e);
        toast.error("Failed to load archive: " + e.message);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [loadSubjects, loadSessions, dynamicCurrentSession, router]
  );

  useEffect(() => {
    loadArchive();
  }, [loadArchive]);

  const availableSubjects = useMemo(() => {
    const set = new Set<string>(dbSubjects);
    questions.forEach((q) => q.subject && set.add(q.subject));
    pastExams.forEach((e) => e.subject && set.add(e.subject));
    return Array.from(set).filter(Boolean).sort();
  }, [dbSubjects, questions, pastExams]);

  const availableSessions = useMemo(() => {
    const set = new Set<string>(dbSessions);
    questions.forEach((q) => {
      if (q.session_year) {
        const startY = parseInt(q.session_year.split("/")[0], 10);
        if (isNaN(startY) || startY >= BASE_SESSION_START_YEAR) {
          set.add(q.session_year);
        }
      }
    });
    pastExams.forEach((e) => {
      if (e.session) {
        const startY = parseInt(e.session.split("/")[0], 10);
        if (isNaN(startY) || startY >= BASE_SESSION_START_YEAR) {
          set.add(e.session);
        }
      }
    });
    return Array.from(set).filter(Boolean).sort().reverse();
  }, [dbSessions, questions, pastExams]);

  const filteredExams = useMemo(() => {
    return pastExams.filter((e) => {
      if (selectedSubject !== "all" && e.subject !== selectedSubject) return false;
      if (selectedSession !== "all" && e.session !== selectedSession) return false;
      if (selectedTerm !== "all" && !isTermMatch(e.term, selectedTerm)) return false;
      if (selectedArm !== "all") {
        const armStr = (e.class + " " + (e.department || "")).toLowerCase();
        if (!armStr.includes(selectedArm.toLowerCase())) return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchTitle = (e.title || "").toLowerCase().includes(q);
        const matchSubj = (e.subject || "").toLowerCase().includes(q);
        if (!matchTitle && !matchSubj) return false;
      }
      return true;
    });
  }, [pastExams, selectedSubject, selectedSession, selectedTerm, selectedArm, searchQuery]);

  const filteredQuestions = useMemo(() => {
    return questions.filter((q) => {
      if (selectedSubject !== "all" && q.subject !== selectedSubject) return false;
      if (selectedSession !== "all" && q.session_year !== selectedSession) return false;
      if (selectedTerm !== "all" && !isTermMatch(q.term, selectedTerm)) return false;
      if (questionTypeFilter !== "all" && q.question_type !== questionTypeFilter) return false;
      if (selectedArm !== "all") {
        const armStr = (q.class_level + " " + (q.department || "")).toLowerCase();
        if (!armStr.includes(selectedArm.toLowerCase())) return false;
      }
      if (searchQuery.trim()) {
        const qStr = searchQuery.toLowerCase();
        const matchText = (q.question_text || "").toLowerCase().includes(qStr);
        const matchPassage = (q.passage || "").toLowerCase().includes(qStr);
        const matchPassageTitle = (q.passage_title || "").toLowerCase().includes(qStr);
        const matchSubj = (q.subject || "").toLowerCase().includes(qStr);
        const matchTopic = (q.topic || "").toLowerCase().includes(qStr);
        if (!matchText && !matchPassage && !matchPassageTitle && !matchSubj && !matchTopic) return false;
      }
      return true;
    });
  }, [questions, selectedSubject, selectedSession, selectedTerm, questionTypeFilter, selectedArm, searchQuery]);

  // SMART PASSAGE DEDUPLICATION:
  // Flags the first question in any passage group to render the full card,
  // while subsequent questions render a slim reference bar with an expandable toggle.
  const displayQuestions = useMemo(() => {
    const seenPassageIds = new Set<string>();
    return filteredQuestions.map((q) => {
      if (!q.passage) return { ...q, isFirstInPassageGroup: false };
      const groupKey = q.passage_id || q.passage.slice(0, 50);
      if (!seenPassageIds.has(groupKey)) {
        seenPassageIds.add(groupKey);
        return { ...q, isFirstInPassageGroup: true };
      }
      return { ...q, isFirstInPassageGroup: false };
    });
  }, [filteredQuestions]);

  const classInfo = extractClassDetails(profile?.class, profile?.department);
  const studentFirstName = profile?.first_name || profile?.full_name?.split(" ")[0] || "Student";

  const handleLogout = async () => {
    await supabase.auth.signOut({ scope: "local" });
    toast.success("Logged out");
    window.location.replace("/portal");
  };

  const handleSelectAnswer = (qId: string, choiceLetter: string) => {
    setUserAnswers((prev) => ({ ...prev, [qId]: choiceLetter }));
    setRevealedSolutions((prev) => ({ ...prev, [qId]: true }));
  };

  const toggleSolution = (qId: string) => {
    setRevealedSolutions((prev) => ({ ...prev, [qId]: !prev[qId] }));
  };

  const togglePassageCollapse = (qId: string, isFirstInGroup: boolean) => {
    setCollapsedPassages((prev) => {
      const isCurrentlyCollapsed = isFirstInGroup ? !!prev[qId] : !prev[qId];
      return { ...prev, [qId]: isFirstInGroup ? !isCurrentlyCollapsed : isCurrentlyCollapsed };
    });
  };

  const toggleDraftBox = (qId: string) => {
    setActiveDraftBoxes((prev) => ({ ...prev, [qId]: !prev[qId] }));
  };

  const setStudentDraft = (qId: string, val: string) => {
    setStudentDrafts((prev) => ({ ...prev, [qId]: val }));
  };

  const handlePracticeExam = (exam: PastExamPaper) => {
    setSelectedSubject(exam.subject);
    setSelectedTerm(normTermLabel(exam.term));
    setSelectedSession(exam.session);
    setViewMode("questions");
    toast.info(`Loaded revision questions for: ${exam.title}`);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background text-foreground overflow-x-hidden transition-colors duration-300">
        <Header user={formatProfileForHeader(profile)} onLogout={handleLogout} />
        <div className="flex items-center justify-center min-h-[calc(100vh-64px)]">
          <div className="text-center space-y-3">
            <div className="relative w-fit mx-auto">
              <div className="h-14 w-14 rounded-2xl bg-muted border border-border flex items-center justify-center shadow-lg">
                <Library className="h-7 w-7 text-primary" />
              </div>
              <Loader2 className="h-4 w-4 animate-spin text-primary absolute -bottom-1 -right-1 bg-background rounded-full p-0.5" />
            </div>
            <div>
              <p className="text-sm font-bold text-foreground">
                Loading Past Exam Archive & Revision Bank
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Fetching JSS 1 French, comprehension passages, and revision questions...
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50/70 dark:bg-[#0c1220] text-foreground transition-colors duration-300 overflow-x-hidden">
      <Header user={formatProfileForHeader(profile)} onLogout={handleLogout} />

      <div className="flex overflow-x-hidden">
        <StudentSidebar
          profile={profile}
          onLogout={handleLogout}
          collapsed={sidebarCollapsed}
          onToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
          activeTab="past-questions"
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
          <div className="w-full px-3 sm:px-4 lg:px-6 py-4 sm:py-6 max-w-7xl mx-auto space-y-6">
            {/* Top Navigation Breadcrumbs */}
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex flex-wrap items-center justify-between gap-2"
            >
              <div className="flex items-center gap-1.5 text-sm text-muted-foreground min-w-0">
                <Link
                  href="/student"
                  className="hover:text-foreground flex items-center gap-1 transition-colors shrink-0"
                >
                  <Home className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline text-xs">Dashboard</span>
                </Link>
                <ChevronRight className="h-3.5 w-3.5 shrink-0" />
                <span className="text-foreground font-bold text-xs sm:text-sm truncate">
                  Past Questions & Revision
                </span>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => loadArchive(true)}
                  className="h-8 text-xs gap-1 border-border text-foreground hover:bg-muted rounded-lg font-semibold px-2 sm:px-3 shrink-0 cursor-pointer"
                >
                  <RefreshCw className={cn("h-3 w-3", refreshing && "animate-spin")} />
                  <span className="hidden sm:inline">Refresh</span>
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => router.push("/student")}
                  className="h-8 text-xs gap-1 border-border text-foreground hover:bg-muted rounded-lg font-semibold px-2 sm:px-3 shrink-0 cursor-pointer"
                >
                  <ArrowLeft className="h-3 w-3" />
                  <span className="hidden sm:inline">Back</span>
                </Button>
              </div>
            </motion.div>

            {/* ========================================================================= */}
            {/* HERO BANNER CARD - STRICTLY ISOLATED TO THIS CONTAINER                    */}
            {/* ========================================================================= */}
            <motion.div
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              className="relative rounded-2xl overflow-hidden shadow-2xl border border-slate-700/60 bg-[#131b2e] text-white p-5 sm:p-7 isolate"
            >
              <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
                {/* Left Section: Student Avatar with Amber Ring + Title */}
                <div className="flex items-center gap-4 sm:gap-5 min-w-0">
                  <div className="relative shrink-0">
                    <div className="h-16 w-16 sm:h-20 sm:w-20 rounded-full border-2 border-amber-400 p-0.5 shadow-md flex items-center justify-center overflow-hidden bg-slate-900">
                      {profile?.photo_url ? (
                        <Image
                          src={profile.photo_url}
                          alt={profile.full_name || "Student"}
                          width={80}
                          height={80}
                          className="h-full w-full object-cover rounded-full"
                          unoptimized
                        />
                      ) : (
                        <div className="h-full w-full rounded-full bg-gradient-to-tr from-amber-600 to-amber-400 flex items-center justify-center text-white font-bold text-xl sm:text-2xl">
                          {studentFirstName[0]}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Kicker, Title & Meta */}
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-1.5 text-[11px] sm:text-xs font-bold tracking-wider text-sky-300 uppercase">
                      <Sparkles className="h-3.5 w-3.5 text-amber-400 fill-amber-400/30 shrink-0" />
                      <span>{selectedTerm === "all" ? "ALL REVISION" : normTermLabel(selectedTerm).toUpperCase() + " REVISION"}</span>
                    </div>

                    <h1
                      style={{ background: "none", WebkitTextFillColor: "initial", color: "inherit" }}
                      className="text-2xl sm:text-3xl lg:text-4xl font-serif font-black tracking-tight leading-tight !bg-none [background-clip:unset] text-white"
                    >
                      {studentFirstName}&apos;s <span className="text-[#F5B838]">Past Questions</span>
                    </h1>

                    <div className="flex items-center gap-2 text-xs sm:text-sm text-slate-300 font-medium flex-wrap pt-0.5">
                      <span className="flex items-center gap-1">
                        <GraduationCap className="h-3.5 w-3.5 text-sky-300" />
                        {classInfo.fullLabel}
                      </span>
                      <span className="text-slate-500">•</span>
                      <span>{filteredExams.length} papers available</span>
                      <span className="text-slate-500">•</span>
                      <span className="text-slate-400">{dynamicCurrentSession} Session</span>
                    </div>
                  </div>
                </div>

                {/* Right Section: Print Action */}
                <div className="flex items-center gap-3 self-stretch md:self-auto justify-end shrink-0">
                  <Button
                    size="sm"
                    onClick={() => setShowExportModal(true)}
                    disabled={filteredQuestions.length === 0}
                    className="h-10 px-4 text-xs font-bold bg-white/10 hover:bg-white/20 text-white border border-white/20 rounded-xl transition cursor-pointer gap-2"
                  >
                    <Download className="h-4 w-4 text-sky-300" /> Print PDF Archive
                  </Button>
                </div>
              </div>

              {/* Bottom Progress Bar with Glowing Mint Line */}
              <div className="mt-5 pt-3.5 border-t border-slate-700/50 space-y-2">
                <div className="flex items-center justify-between text-xs text-slate-300 font-medium">
                  <span>Revision Papers Available</span>
                  <span className="text-slate-200 font-semibold font-mono">
                    {filteredExams.length}/{filteredExams.length} papers
                  </span>
                </div>
                <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
                  <div className="h-full bg-[#10b981] rounded-full shadow-[0_0_12px_rgba(16,185,129,0.7)] w-full" />
                </div>
              </div>
            </motion.div>

            {/* Filter and Search Box (Standard Theme) */}
            <Card className="border-border shadow-sm bg-card text-card-foreground">
              <CardContent className="p-4 sm:p-5 space-y-4">
                <div className="flex items-center justify-between text-xs font-bold text-muted-foreground uppercase tracking-wider">
                  <div className="flex items-center gap-2 text-foreground font-semibold">
                    <Filter className="h-4 w-4 text-primary" /> Filter Archive
                  </div>
                  <button
                    onClick={() => {
                      setSelectedSubject("all");
                      setSelectedSession("all");
                      setSelectedTerm("all");
                      setSelectedArm("all");
                      setQuestionTypeFilter("all");
                      setSearchQuery("");
                    }}
                    className="flex items-center gap-1 text-[11px] text-primary hover:underline normal-case font-semibold cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" /> Reset Filters
                  </button>
                </div>

                {/* Search Bar */}
                <div className="relative">
                  <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    type="text"
                    placeholder="Search by topic, comprehension passage keyword, or question prompt..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-9 h-9 text-xs bg-muted/40 dark:bg-muted/20 border-border text-foreground placeholder:text-muted-foreground"
                  />
                </div>

                {/* Dropdowns */}
                <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
                  <div>
                    <label className="text-[11px] font-semibold text-muted-foreground mb-1 block">Subject</label>
                    <Select value={selectedSubject} onValueChange={setSelectedSubject}>
                      <SelectTrigger className="h-9 text-xs border-border bg-card text-foreground">
                        <SelectValue placeholder="All Subjects" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Subjects ({availableSubjects.length})</SelectItem>
                        {availableSubjects.map((s) => (
                          <SelectItem key={s} value={s}>
                            {s}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold text-muted-foreground mb-1 block">Session</label>
                    <Select value={selectedSession} onValueChange={setSelectedSession}>
                      <SelectTrigger className="h-9 text-xs border-border bg-card text-foreground">
                        <SelectValue placeholder="All Sessions" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Sessions</SelectItem>
                        {availableSessions.map((sess) => (
                          <SelectItem key={sess} value={sess}>
                            {sess}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold text-muted-foreground mb-1 block">Term</label>
                    <Select value={selectedTerm} onValueChange={setSelectedTerm}>
                      <SelectTrigger className="h-9 text-xs border-border bg-card text-foreground">
                        <SelectValue placeholder="All Terms" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Terms</SelectItem>
                        <SelectItem value="First Term">First Term</SelectItem>
                        <SelectItem value="Second Term">Second Term</SelectItem>
                        <SelectItem value="Third Term">Third Term</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold text-muted-foreground mb-1 block">Arm / Department</label>
                    <Select value={selectedArm} onValueChange={setSelectedArm}>
                      <SelectTrigger className="h-9 text-xs border-border bg-card text-foreground">
                        <SelectValue placeholder="All Arms" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Arms</SelectItem>
                        <SelectItem value="Science">Science</SelectItem>
                        <SelectItem value="Arts">Arts</SelectItem>
                        <SelectItem value="Commercial">Commercial</SelectItem>
                        <SelectItem value="General">General</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold text-muted-foreground mb-1 block">Format</label>
                    <Select value={questionTypeFilter} onValueChange={(v: any) => setQuestionTypeFilter(v)}>
                      <SelectTrigger className="h-9 text-xs border-border bg-card text-foreground">
                        <SelectValue placeholder="All Formats" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Formats</SelectItem>
                        <SelectItem value="objective">Objective (CBT)</SelectItem>
                        <SelectItem value="theory">Theory & Practical</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Tabs / Switcher */}
                <div className="pt-2 border-t border-border flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
                  <div className="flex items-center gap-1 bg-muted p-1 rounded-lg">
                    <button
                      onClick={() => setViewMode("exams")}
                      className={cn(
                        "flex items-center gap-1.5 px-3 py-1.5 rounded-md font-semibold transition cursor-pointer",
                        viewMode === "exams"
                          ? "bg-card text-primary shadow-sm"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      <FileText className="h-3.5 w-3.5" /> Past Exam Papers ({filteredExams.length})
                    </button>
                    <button
                      onClick={() => setViewMode("questions")}
                      className={cn(
                        "flex items-center gap-1.5 px-3 py-1.5 rounded-md font-semibold transition cursor-pointer",
                        viewMode === "questions"
                          ? "bg-card text-primary shadow-sm"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      <Layers className="h-3.5 w-3.5" /> All Revision Questions ({filteredQuestions.length})
                    </button>
                  </div>

                  {Object.keys(userAnswers).length > 0 && viewMode === "questions" && (
                    <button
                      onClick={() => {
                        setUserAnswers({});
                        setRevealedSolutions({});
                        setStudentDrafts({});
                      }}
                      className="flex items-center gap-1 font-semibold text-muted-foreground hover:text-destructive cursor-pointer"
                    >
                      <Eraser className="h-3.5 w-3.5" /> Clear my practice answers
                    </button>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* TAB 1: PAST EXAM PAPERS */}
            {viewMode === "exams" && (
              <div className="space-y-4">
                {filteredExams.length === 0 ? (
                  <div className="text-center py-16 bg-card border border-border rounded-2xl p-6">
                    <FileText className="h-10 w-10 text-muted-foreground/60 mx-auto mb-3" />
                    <h3 className="text-sm font-bold text-foreground">
                      No concluded exam papers match your filter
                    </h3>
                    <p className="text-xs text-muted-foreground mt-1 max-w-md mx-auto">
                      Try selecting &quot;All Terms&quot;, &quot;All Sessions&quot;, or switch to &quot;All Revision Questions&quot; to practice questions directly.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {filteredExams.map((exam) => (
                      <div
                        key={exam.id}
                        className="bg-card border border-border rounded-2xl p-5 shadow-sm space-y-4 hover:border-primary/40 transition duration-200"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-[10px] font-bold bg-primary/10 text-primary px-2 py-0.5 rounded-full border border-primary/20">
                              {exam.subject}
                            </span>
                            <span className="text-[10px] font-semibold bg-muted text-muted-foreground px-2 py-0.5 rounded-full border border-border">
                              {normTermLabel(exam.term)}
                            </span>
                            <span className="text-[10px] bg-muted text-muted-foreground px-2 py-0.5 rounded-full border border-border">
                              {exam.session}
                            </span>
                            {exam.has_passage && (
                              <span className="text-[10px] bg-sky-500/10 text-sky-600 dark:text-sky-400 px-2 py-0.5 rounded-full font-bold border border-sky-500/20 inline-flex items-center gap-1">
                                <BookOpen className="w-2.5 h-2.5" /> Passage Included
                              </span>
                            )}
                          </div>
                          <h3 className="text-base font-bold text-foreground pt-1">
                            {exam.title}
                          </h3>
                        </div>

                        <div className="grid grid-cols-4 gap-2 py-2 border-y border-border text-center">
                          <div>
                            <p className="text-[10px] text-muted-foreground font-semibold uppercase">Total Qs</p>
                            <p className="text-xs font-bold text-foreground flex items-center justify-center gap-1 mt-0.5">
                              <Layers className="h-3 w-3 text-primary" /> {exam.questions_count}
                            </p>
                          </div>
                          <div>
                            <p className="text-[10px] text-muted-foreground font-semibold uppercase">Objective</p>
                            <p className="text-xs font-bold text-blue-600 dark:text-blue-400 mt-0.5">
                              {exam.obj_count}
                            </p>
                          </div>
                          <div>
                            <p className="text-[10px] text-muted-foreground font-semibold uppercase">Theory</p>
                            <p className="text-xs font-bold text-purple-600 dark:text-purple-400 mt-0.5">
                              {exam.theory_count}
                            </p>
                          </div>
                          <div>
                            <p className="text-[10px] text-muted-foreground font-semibold uppercase">Duration</p>
                            <p className="text-xs font-bold text-foreground flex items-center justify-center gap-1 mt-0.5">
                              <Clock className="h-3 w-3 text-amber-500" /> {exam.duration || 60}m
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center justify-end gap-2 pt-1">
                          <Button
                            size="sm"
                            onClick={() => handlePracticeExam(exam)}
                            className="h-8 text-xs font-semibold bg-primary hover:bg-primary/90 text-primary-foreground gap-1.5 cursor-pointer shadow-sm rounded-lg"
                          >
                            <BookOpen className="h-3.5 w-3.5" /> Practice This Paper
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: INTERACTIVE QUESTIONS BANK (WITH DEDUPLICATED PASSAGES) */}
            {viewMode === "questions" && (
              <div className="space-y-4">
                {displayQuestions.length === 0 ? (
                  <div className="text-center py-16 bg-card border border-border rounded-2xl p-6">
                    <BookOpen className="h-10 w-10 text-muted-foreground/60 mx-auto mb-3" />
                    <h3 className="text-sm font-bold text-foreground">
                      No revision questions match your filter
                    </h3>
                    <p className="text-xs text-muted-foreground mt-1">
                      Try selecting &quot;All Subjects&quot;, &quot;All Terms&quot;, or changing the Format filter to &quot;All Formats&quot;.
                    </p>
                  </div>
                ) : (
                  displayQuestions.map((q, idx) => {
                    const isRevealed = !!revealedSolutions[q.id];
                    const isDraftOpen = !!activeDraftBoxes[q.id];
                    const isPassageCollapsed = q.isFirstInPassageGroup
                      ? !!collapsedPassages[q.id]
                      : !collapsedPassages[q.id];
                    const draftText = studentDrafts[q.id] || "";
                    const chosen = userAnswers[q.id];

                    return (
                      <div
                        key={q.id}
                        className="bg-card border border-border rounded-2xl p-4 sm:p-6 shadow-sm space-y-4 transition-all"
                      >
                        {/* Meta Header */}
                        <div className="flex items-center justify-between gap-2 flex-wrap border-b border-border pb-3">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="h-6 w-6 rounded-full bg-primary/10 text-primary text-xs font-bold flex items-center justify-center border border-primary/20">
                              {idx + 1}
                            </span>
                            <span className="text-xs font-bold text-foreground">{q.subject}</span>
                            <span className="text-[10px] bg-muted text-muted-foreground px-2 py-0.5 rounded-full font-semibold border border-border">
                              {normTermLabel(q.term)}
                            </span>
                            <span className="text-[10px] bg-muted text-muted-foreground px-2 py-0.5 rounded-full border border-border">
                              {q.session_year}
                            </span>
                            {q.passage && (
                              <span className="text-[10px] bg-sky-500/10 text-sky-600 dark:text-sky-400 px-2 py-0.5 rounded-full font-bold border border-sky-500/20 inline-flex items-center gap-1">
                                <BookOpen className="w-2.5 h-2.5" /> Comprehension
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-2">
                            {q.marks && (
                              <span className="text-[10px] font-bold bg-amber-500/10 text-amber-700 dark:text-amber-300 px-2 py-0.5 rounded-md border border-amber-500/20">
                                [{q.marks} Marks]
                              </span>
                            )}
                            <span
                              className={cn(
                                "text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase border",
                                q.question_type === "objective"
                                  ? "bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/20"
                                  : "bg-purple-500/10 text-purple-700 dark:text-purple-300 border-purple-500/20"
                              )}
                            >
                              {q.question_type === "theory" ? "Theory & Practical" : "Objective"}
                            </span>
                          </div>
                        </div>

                        {/* ========================================================= */}
                        {/* COMPREHENSION / READING PASSAGE CARD                      */}
                        {/* ========================================================= */}
                        {q.passage && (
                          q.isFirstInPassageGroup ? (
                            /* First Question in Passage Group: Full Interactive Passage Box */
                            <div className="p-4 sm:p-5 rounded-xl border border-sky-500/30 bg-sky-50/70 dark:bg-sky-950/25 space-y-2 text-foreground">
                              <div className="flex items-center justify-between gap-2 border-b border-sky-500/15 pb-2">
                                <div className="flex items-center gap-2 text-xs font-bold text-sky-800 dark:text-sky-300 uppercase tracking-wider">
                                  <BookMarked className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                                  <span>
                                    {q.passage_title || "Reading Comprehension Passage"}
                                  </span>
                                </div>
                                <button
                                  onClick={() => togglePassageCollapse(q.id, true)}
                                  className="text-[11px] font-semibold text-sky-700 dark:text-sky-300 hover:underline inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <span>{isPassageCollapsed ? "Expand Passage" : "Minimize"}</span>
                                  {isPassageCollapsed ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
                                </button>
                              </div>
                              {!isPassageCollapsed && (
                                <div className="text-xs sm:text-sm text-foreground/95 leading-relaxed font-serif pl-3 border-l-2 border-sky-400 whitespace-pre-line pt-1">
                                  <QuestionContent text={q.passage} />
                                </div>
                              )}
                            </div>
                          ) : (
                            /* Subsequent Questions in Same Group: Compact Reference Bar with Quick-Toggle */
                            <div className="p-2.5 sm:p-3 rounded-xl border border-sky-500/20 bg-sky-50/40 dark:bg-sky-950/15 text-foreground">
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2 text-xs font-semibold text-sky-700 dark:text-sky-300">
                                  <BookMarked className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                                  <span>Based on the Comprehension Passage above</span>
                                </div>
                                <button
                                  onClick={() => togglePassageCollapse(q.id, false)}
                                  className="text-[11px] font-semibold text-sky-700 dark:text-sky-300 hover:underline inline-flex items-center gap-1 cursor-pointer bg-white/70 dark:bg-slate-900/60 px-2 py-0.5 rounded border border-sky-300/40 dark:border-sky-800/40"
                                >
                                  <span>{isPassageCollapsed ? "View Passage" : "Hide Passage"}</span>
                                  {isPassageCollapsed ? <ChevronDown className="w-3 h-3" /> : <ChevronUp className="w-3 h-3" />}
                                </button>
                              </div>
                              {!isPassageCollapsed && (
                                <div className="mt-2.5 pt-2 border-t border-sky-500/15 text-xs sm:text-sm text-foreground/95 leading-relaxed font-serif pl-3 border-l-2 border-sky-400 whitespace-pre-line">
                                  <QuestionContent text={q.passage} />
                                </div>
                              )}
                            </div>
                          )
                        )}

                        {/* Topic Reference */}
                        {q.topic && (
                          <div className="bg-primary/5 dark:bg-primary/10 border border-primary/15 rounded-xl p-2.5 flex items-start gap-2 text-xs text-foreground">
                            <Lightbulb className="w-4 h-4 text-primary mt-0.5 shrink-0" />
                            <div className="leading-relaxed">
                              <strong className="text-primary font-bold">Revision Topic:</strong> {q.topic}
                            </div>
                          </div>
                        )}

                        {/* Instructions */}
                        {q.instructions && (
                          <div className="text-xs italic text-muted-foreground bg-muted/40 p-2 rounded-lg border border-border">
                            <strong>Instructions:</strong> {q.instructions}
                          </div>
                        )}

                        {/* Question Text */}
                        <div className="text-sm text-foreground leading-relaxed font-medium">
                          <QuestionContent
                            text={q.question_text}
                            imageUrl={q.image_url}
                            imageCaption={q.image_caption}
                          />
                        </div>

                        {/* Objective Options */}
                        {q.question_type === "objective" && Array.isArray(q.options) && q.options.length > 0 && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2">
                            {q.options.map((opt, optIdx) => {
                              const letter = String.fromCharCode(65 + optIdx);
                              const optText = typeof opt === "string" ? opt : opt.text || "";
                              const isCorrect =
                                String(q.correct_answer).toUpperCase() === letter ||
                                String(q.correct_answer).trim() === optText.trim();
                              const isUserChoice = chosen === letter;

                              return (
                                <button
                                  key={optIdx}
                                  onClick={() => handleSelectAnswer(q.id, letter)}
                                  className={cn(
                                    "p-3 rounded-xl border text-xs sm:text-sm text-left flex items-start gap-2.5 transition cursor-pointer",
                                    isRevealed
                                      ? isCorrect
                                        ? "bg-emerald-500/15 dark:bg-emerald-500/20 border-emerald-500 text-emerald-950 dark:text-emerald-100 font-semibold"
                                        : isUserChoice
                                        ? "bg-rose-500/15 dark:bg-rose-500/20 border-rose-500 text-rose-950 dark:text-rose-100"
                                        : "bg-muted/20 border-border opacity-60 text-muted-foreground"
                                      : "bg-card dark:bg-muted/20 border-border hover:border-primary/50 text-foreground"
                                  )}
                                >
                                  <span
                                    className={cn(
                                      "h-5 w-5 rounded-md flex items-center justify-center font-bold text-xs flex-shrink-0",
                                      isRevealed && isCorrect
                                        ? "bg-emerald-600 text-white"
                                        : isRevealed && isUserChoice
                                        ? "bg-rose-600 text-white"
                                        : "bg-muted text-foreground"
                                    )}
                                  >
                                    {letter}
                                  </span>
                                  <span className="flex-1 min-w-0 pt-0.5">{optText}</span>
                                </button>
                              );
                            })}
                          </div>
                        )}

                        {/* Theory Sub-questions */}
                        {q.question_type === "theory" && Array.isArray(q.sub_questions) && q.sub_questions.length > 0 && (
                          <div className="pl-3 sm:pl-4 border-l-2 border-purple-400 dark:border-purple-600 space-y-3 mt-3 bg-purple-500/5 p-3 rounded-r-xl">
                            {q.sub_questions.map((sub: any, sIdx: number) => (
                              <div
                                key={sIdx}
                                className="text-xs sm:text-sm text-foreground flex items-start gap-2.5"
                              >
                                <span className="font-black text-purple-700 dark:text-purple-400 shrink-0">
                                  ({sub.label || String.fromCharCode(97 + sIdx)})
                                </span>
                                <div className="flex-1 space-y-1">
                                  <QuestionContent text={sub.text || sub.question_text || sub.question} />
                                  {sub.image_url && (
                                    <div className="mt-1">
                                      <QuestionContent imageUrl={sub.image_url} imageCaption={sub.image_caption} />
                                    </div>
                                  )}
                                </div>
                                {sub.marks && (
                                  <span className="text-[10px] font-bold bg-purple-500/10 text-purple-700 dark:text-purple-300 px-2 py-0.5 rounded-full shrink-0 border border-purple-500/20">
                                    {sub.marks} marks
                                  </span>
                                )}
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Scratchpad */}
                        {q.question_type === "theory" && (
                          <div className="pt-2 border-t border-border">
                            <div className="flex items-center justify-between mb-2">
                              <button
                                onClick={() => toggleDraftBox(q.id)}
                                className="text-xs font-bold text-purple-700 dark:text-purple-400 hover:underline inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                <span>{isDraftOpen ? "Hide Student Practice Scratchpad" : "✍️ Open Practice Scratchpad (Write your attempt first)"}</span>
                              </button>
                              {isDraftOpen && draftText && (
                                <button
                                  onClick={() => setStudentDraft(q.id, "")}
                                  className="text-[11px] text-muted-foreground hover:text-destructive"
                                >
                                  Clear
                                </button>
                              )}
                            </div>
                            {isDraftOpen && (
                              <div className="animate-fadeIn">
                                <textarea
                                  rows={3}
                                  value={draftText}
                                  onChange={(e) => setStudentDraft(q.id, e.target.value)}
                                  placeholder="Jot down keywords, steps, French vocabulary, or grammatical rules..."
                                  className="w-full text-xs p-3 rounded-xl border border-border bg-muted/40 focus:bg-card focus:outline-none focus:ring-2 focus:ring-primary text-foreground"
                                />
                              </div>
                            )}
                          </div>
                        )}

                        {/* Solution & Guide Reveal */}
                        <div className="pt-2 flex items-center justify-between">
                          <button
                            onClick={() => toggleSolution(q.id)}
                            className="text-xs font-semibold text-primary flex items-center gap-1 hover:underline cursor-pointer"
                          >
                            <HelpCircle className="h-3.5 w-3.5" />
                            {isRevealed
                              ? "Hide Marking Guide & Solution"
                              : q.question_type === "theory"
                              ? "💡 Check Model Solution & Marking Scheme"
                              : "Check Model Answer"}
                          </button>
                          {isRevealed && q.question_type === "objective" && (
                            <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                              <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                              Correct Answer: {q.correct_answer || "See explanation"}
                            </span>
                          )}
                        </div>

                        {/* Solution Body */}
                        {isRevealed && (
                          <div className="p-4 rounded-xl bg-emerald-500/10 dark:bg-emerald-950/30 border border-emerald-500/25 text-xs sm:text-sm text-foreground space-y-1.5 animate-fadeIn">
                            <p className="font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                              <Award className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                              Marking Guide & Model Solution:
                            </p>
                            <div className="leading-relaxed">
                              {q.explanation || q.correct_answer ? (
                                <QuestionContent text={q.explanation || q.correct_answer} />
                              ) : (
                                <p className="italic text-muted-foreground">
                                  Refer to your subject syllabus and lecture notes for the step-by-step working and full translation.
                                </p>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>
        </main>
      </div>

      {/* EXPORT DOCUMENT MODAL */}
      <ExportDocumentModal
        open={showExportModal}
        onOpenChange={setShowExportModal}
        questions={filteredQuestions}
        subject={selectedSubject === "all" ? "General Past Revision" : selectedSubject}
        classLevel={classInfo.fullLabel}
        term={selectedTerm === "all" ? "Full Session" : selectedTerm}
        sessionYear={selectedSession === "all" ? dynamicCurrentSession : selectedSession}
        role="student"
      />
    </div>
  );
}