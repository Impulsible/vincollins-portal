/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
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
import { motion, AnimatePresence } from "framer-motion";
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
  GraduationCap,
  Home,
  ArrowLeft,
  RefreshCw,
  Lightbulb,
  Edit3,
  Bookmark,
  Check,
  X,
  Eye,
  EyeOff,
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
  questions: any[];
}

const DEFAULT_SUBJECTS = [
  "Mathematics",
  "English Language",
  "Physics",
  "Chemistry",
  "Biology",
  "Economics",
  "Government",
  "Civic Education",
  "Literature in English",
  "Further Mathematics",
  "Agricultural Science",
  "Commerce",
  "Financial Accounting",
  "Christian Religious Studies",
  "Islamic Religious Studies",
  "Geography",
  "Computer Studies",
];

// Extract canonical level ("SS 2") and arm ("Science", "Arts", "Commercial", "General")
const extractClassDetails = (cls?: string, dept?: string) => {
  if (!cls) return { canonical: "SS 2", arm: "General", fullLabel: "SS 2" };
  const raw = cls.trim().toUpperCase().replace(/\s+/g, " ");

  let canonical = "SS 2";
  if (raw.includes("JSS 1") || raw.includes("JSS1")) canonical = "JSS 1";
  else if (raw.includes("JSS 2") || raw.includes("JSS2")) canonical = "JSS 2";
  else if (raw.includes("JSS 3") || raw.includes("JSS3")) canonical = "JSS 3";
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
  if (!examClass || !studentCanonical) return false;
  const ex = examClass.trim().toUpperCase();
  const tgt = studentCanonical.trim().toUpperCase();

  const isTgtJunior = tgt.includes("JSS");
  const isExJunior = ex.includes("JSS");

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

// Accurately detect if a question is Theory or Objective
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

  // If no options provided at all, classify as Theory
  if (!q.options || (Array.isArray(q.options) && q.options.length === 0)) {
    return "theory";
  }

  return "objective";
};

// Canonical fingerprint signature for questions to eliminate duplicates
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

  // Dynamic academic session calculated from system time (e.g. "2025/2026")
  const dynamicCurrentSession = useMemo(() => getDynamicCurrentSession(), []);

  // Data states
  const [dbSubjects, setDbSubjects] = useState<string[]>([]);
  const [dbSessions, setDbSessions] = useState<string[]>([]);
  const [pastExams, setPastExams] = useState<PastExamPaper[]>([]);
  const [questions, setQuestions] = useState<BankQuestion[]>([]);

  // View Mode: 'exams' vs 'questions'
  const [viewMode, setViewMode] = useState<"exams" | "questions">("exams");

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSubject, setSelectedSubject] = useState<string>("all");
  const [selectedSession, setSelectedSession] = useState<string>("all");
  const [selectedTerm, setSelectedTerm] = useState<string>("all");
  const [selectedArm, setSelectedArm] = useState<string>("all");
  const [questionTypeFilter, setQuestionTypeFilter] = useState<"all" | "objective" | "theory">("all");

  // Interactive Self-Study State
  const [userAnswers, setUserAnswers] = useState<Record<string, string>>({});
  const [revealedSolutions, setRevealedSolutions] = useState<Record<string, boolean>>({});
  const [studentDrafts, setStudentDrafts] = useState<Record<string, string>>({});
  const [activeDraftBoxes, setActiveDraftBoxes] = useState<Record<string, boolean>>({});

  // Export Modal
  const [showExportModal, setShowExportModal] = useState(false);

  // 1. Fetch Subjects Safely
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

  // 2. Compute Sessions Dynamically (Zero 400 Bad Requests)
  const loadSessions = useCallback(() => {
    const sessionSet = new Set<string>();
    sessionSet.add(dynamicCurrentSession);

    // Build rolling academic session window based on current dynamic session
    try {
      const startYear = parseInt(dynamicCurrentSession.split("/")[0], 10);
      if (!isNaN(startYear)) {
        for (let offset = -4; offset <= 1; offset++) {
          const y1 = startYear + offset;
          const y2 = y1 + 1;
          sessionSet.add(`${y1}/${y2}`);
        }
      }
    } catch (e) {
      console.warn("Could not calculate dynamic session window:", e);
    }

    setDbSessions(Array.from(sessionSet).filter(Boolean).sort().reverse());
  }, [dynamicCurrentSession]);

  // 3. Fetch Profile, Concluded Exams & Question Bank (with strict Deduplication)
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

        // Block archived/inactive students
        if (prof.is_active === false) {
          toast.error("Past Questions are disabled for archived student accounts.");
          router.replace("/student");
          return;
        }

        setProfile(prof);

        const { canonical } = extractClassDetails(prof.class, prof.department);

        // A. Query Question Bank
        const { data: qData } = await supabase
          .from("question_bank")
          .select("*")
          .order("created_at", { ascending: false });

        const seenGlobalSignatures = new Set<string>();
        const bankQuestions: BankQuestion[] = [];

        (qData || []).forEach((q: any) => {
          if (!isClassLevelMatch(q.class_level, canonical)) return;

          const signature = getQuestionSignature(q);
          if (seenGlobalSignatures.has(signature)) return; // Deduplicate
          seenGlobalSignatures.add(signature);

          bankQuestions.push({
            ...q,
            term: normTermLabel(q.term),
            session_year: q.session_year || dynamicCurrentSession,
            question_type: detectQuestionType(q, q.question_type?.toLowerCase() === "theory" ? "theory" : undefined),
            topic: q.topic || `${q.subject || "General"} Core Curriculum`,
          });
        });

        // B. Query All Exams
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

            if (!isClassLevelMatch(ex.class, canonical)) continue;

            // Deduplicate questions WITHIN the same exam
            const seenInExam = new Set<string>();
            const rawQuestionItems: { raw: any; defaultType?: "objective" | "theory" }[] = [];

            const appendRaw = (rawItem: any, defType?: "objective" | "theory") => {
              if (!rawItem) return;
              const sig = getQuestionSignature({ ...rawItem, subject: ex.subject, question_type: defType });
              if (seenInExam.has(sig)) return;
              seenInExam.add(sig);
              rawQuestionItems.push({ raw: rawItem, defaultType: defType });
            };

            // 1. Direct array in ex.questions
            if (Array.isArray(ex.questions)) {
              ex.questions.forEach((q: any) => appendRaw(q));
            } else if (ex.questions && typeof ex.questions === "object") {
              if (Array.isArray(ex.questions.objective)) {
                ex.questions.objective.forEach((q: any) => appendRaw(q, "objective"));
              }
              if (Array.isArray(ex.questions.theory)) {
                ex.questions.theory.forEach((q: any) => appendRaw(q, "theory"));
              }
              if (Array.isArray(ex.questions.essay)) {
                ex.questions.essay.forEach((q: any) => appendRaw(q, "theory"));
              }
              if (Array.isArray(ex.questions.section_a)) {
                ex.questions.section_a.forEach((q: any) => appendRaw(q, "objective"));
              }
              if (Array.isArray(ex.questions.section_b)) {
                ex.questions.section_b.forEach((q: any) => appendRaw(q, "theory"));
              }
              if (Array.isArray(ex.questions.questions)) {
                ex.questions.questions.forEach((q: any) => appendRaw(q));
              }
            }

            // 2. ex.theory_questions column (only appends if not already present)
            if (Array.isArray(ex.theory_questions)) {
              ex.theory_questions.forEach((q: any) => appendRaw(q, "theory"));
            }

            // 3. ex.essay_questions column
            if (Array.isArray(ex.essay_questions)) {
              ex.essay_questions.forEach((q: any) => appendRaw(q, "theory"));
            }

            // 4. ex.sections column
            if (Array.isArray(ex.sections)) {
              ex.sections.forEach((sec: any) => {
                const isSecTheory =
                  (sec.title || sec.name || sec.type || "").toLowerCase().includes("theory") ||
                  (sec.title || sec.name || sec.type || "").toLowerCase().includes("essay") ||
                  (sec.title || sec.name || sec.type || "").toLowerCase().includes("section b");
                const secQs = Array.isArray(sec.questions) ? sec.questions : [];
                secQs.forEach((q: any) => appendRaw(q, isSecTheory ? "theory" : undefined));
              });
            }

            if (rawQuestionItems.length === 0) {
              examsNeedingQuestionsFetch.push(ex.id);
            }

            const examSession = ex.session_year || ex.academic_year || ex.session || dynamicCurrentSession;
            const examTerm = normTermLabel(ex.term);

            let objCount = 0;
            let theoryCount = 0;

            // Normalize each raw question and check against global bank questions
            rawQuestionItems.forEach((item, idx) => {
              const rq = item.raw;
              const text = rq.question_text || rq.question || rq.text || "";
              if (!text && (!rq.sub_questions || rq.sub_questions.length === 0)) return;

              const qType = detectQuestionType(rq, item.defaultType);
              if (qType === "theory") theoryCount++;
              else objCount++;

              const globalSig = getQuestionSignature({ ...rq, subject: ex.subject, question_type: qType });
              if (seenGlobalSignatures.has(globalSig)) return; // Stop cross-table duplication
              seenGlobalSignatures.add(globalSig);

              examQuestionsFallback.push({
                id: rq.id || `${ex.id}-${idx}`,
                subject: ex.subject || "General",
                class_level: canonical,
                department: ex.department,
                term: examTerm,
                session_year: examSession,
                question_type: qType,
                question_text: text || "Refer to the sub-questions below:",
                options: rq.options || [],
                correct_answer: rq.correct_answer || rq.answer || "",
                explanation:
                  rq.explanation || rq.marking_guide || rq.rubric || rq.solution || rq.marking_scheme || "",
                marks: rq.marks || (qType === "theory" ? 10 : 1),
                sub_questions: rq.sub_questions || [],
                image_url: rq.image_url || rq.imageUrl,
                image_caption: rq.image_caption,
                source_exam_id: ex.id,
                topic: rq.topic || ex.topic || `${ex.subject || "Subject"} Topic`,
                instructions: ex.instructions,
              });
            });

            validPastExams.push({
              id: ex.id,
              title: ex.title || `${ex.subject} ${examTerm} Exam`,
              subject: ex.subject || "General Subject",
              class: ex.class || canonical,
              department: ex.department,
              term: examTerm,
              session: examSession,
              duration: ex.duration || 60,
              total_marks: ex.total_marks || rawQuestionItems.length || 100,
              questions_count: rawQuestionItems.length,
              obj_count: objCount,
              theory_count: theoryCount,
              end_date: ex.end_date,
              questions: rawQuestionItems.map((i) => i.raw),
            });
          }
        }

        // C. Query relational `questions` table if present
        if (examsNeedingQuestionsFetch.length > 0) {
          try {
            const { data: relationalQs } = await supabase
              .from("questions")
              .select("*")
              .in("exam_id", examsNeedingQuestionsFetch);

            if (relationalQs && relationalQs.length > 0) {
              relationalQs.forEach((rq: any) => {
                const matchedExam = validPastExams.find((e) => e.id === rq.exam_id);
                const qType = detectQuestionType(rq);

                if (matchedExam) {
                  matchedExam.questions.push(rq);
                  matchedExam.questions_count = matchedExam.questions.length;
                  if (qType === "theory") matchedExam.theory_count++;
                  else matchedExam.obj_count++;
                }

                const text = rq.question_text || rq.question || rq.text || "";
                if (text || rq.sub_questions) {
                  const globalSig = getQuestionSignature({
                    ...rq,
                    subject: matchedExam?.subject,
                    question_type: qType,
                  });
                  if (seenGlobalSignatures.has(globalSig)) return;
                  seenGlobalSignatures.add(globalSig);

                  examQuestionsFallback.push({
                    id: rq.id,
                    subject: matchedExam?.subject || "General",
                    class_level: canonical,
                    department: matchedExam?.department,
                    term: matchedExam?.term || "Third Term",
                    session_year: matchedExam?.session || dynamicCurrentSession,
                    question_type: qType,
                    question_text: text || "Refer to sub-questions below:",
                    options: rq.options || [],
                    correct_answer: rq.correct_answer || rq.answer || "",
                    explanation:
                      rq.explanation || rq.marking_guide || rq.rubric || rq.solution || rq.marking_scheme || "",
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

        if (showToast) toast.success("Past questions and theory bank refreshed!");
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

  // Dynamically combined subjects
  const availableSubjects = useMemo(() => {
    const set = new Set<string>(dbSubjects);
    questions.forEach((q) => q.subject && set.add(q.subject));
    pastExams.forEach((e) => e.subject && set.add(e.subject));
    return Array.from(set).filter(Boolean).sort();
  }, [dbSubjects, questions, pastExams]);

  // Dynamically combined sessions (from dynamic generator + real exam data)
  const availableSessions = useMemo(() => {
    const set = new Set<string>(dbSessions);
    questions.forEach((q) => q.session_year && set.add(q.session_year));
    pastExams.forEach((e) => e.session && set.add(e.session));
    return Array.from(set).filter(Boolean).sort().reverse();
  }, [dbSessions, questions, pastExams]);

  // Filtered Exam Papers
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

  // Filtered Question Bank (Objective + Theory)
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
        const matchSubj = (q.subject || "").toLowerCase().includes(qStr);
        const matchTopic = (q.topic || "").toLowerCase().includes(qStr);
        if (!matchText && !matchSubj && !matchTopic) return false;
      }
      return true;
    });
  }, [questions, selectedSubject, selectedSession, selectedTerm, questionTypeFilter, selectedArm, searchQuery]);

  const classInfo = extractClassDetails(profile?.class, profile?.department);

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
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50/30 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 overflow-x-hidden transition-colors duration-300">
        <Header user={formatProfileForHeader(profile)} onLogout={handleLogout} />
        <div className="flex items-center justify-center min-h-[calc(100vh-64px)]">
          <div className="text-center space-y-3">
            <div className="relative w-fit mx-auto">
              <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center shadow-xl shadow-emerald-500/25">
                <Library className="h-7 w-7 text-white" />
              </div>
              <Loader2 className="h-4 w-4 animate-spin text-emerald-600 dark:text-emerald-400 absolute -bottom-1 -right-1 bg-white dark:bg-slate-800 rounded-full p-0.5" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
                Loading Past Exam Archive & Revision Bank
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Fetching objective and theory questions for {classInfo.fullLabel}...
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50/20 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 transition-colors duration-300 overflow-x-hidden">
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
            {/* Top Navigation Breadcrumbs & Actions */}
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex flex-wrap items-center justify-between gap-2"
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
                  Past Questions & Revision
                </span>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => loadArchive(true)}
                  className="h-8 text-xs gap-1 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg font-semibold px-2 sm:px-3 shrink-0 cursor-pointer"
                >
                  <RefreshCw className={cn("h-3 w-3", refreshing && "animate-spin")} />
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

            {/* Hero Banner */}
            <motion.div
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              className="relative rounded-2xl overflow-hidden shadow-xl border border-transparent dark:border-slate-800 isolate"
            >
              <div className="absolute inset-0 bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-700 dark:from-emerald-950 dark:via-slate-900 dark:to-slate-950" />
              <div className="relative p-5 sm:p-7 text-white">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div className="space-y-1.5 max-w-2xl">
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 backdrop-blur-md text-xs font-semibold">
                      <Library className="h-3.5 w-3.5" /> Vincollins Academic Archive
                    </div>
                    <h1 className="text-xl sm:text-2xl lg:text-3xl font-black tracking-tight">
                      {classInfo.fullLabel} Past Exam & Revision Bank
                    </h1>
                    <p className="text-xs sm:text-sm text-emerald-50/90 leading-relaxed">
                      Practice past CBT, Theory, and Practical questions. Read the question, write your points in the scratchpad, consult your class note, and then check the teacher&apos;s model marking scheme.
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      size="sm"
                      onClick={() => setShowExportModal(true)}
                      disabled={filteredQuestions.length === 0}
                      className="bg-white hover:bg-slate-100 text-emerald-800 font-bold text-xs h-9 gap-1.5 shadow-md cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" /> Print / Export PDF
                    </Button>
                  </div>
                </div>
              </div>
            </motion.div>

            {/* Filter and Search Box */}
            <Card className="border-slate-200/80 dark:border-slate-800 shadow-sm bg-white dark:bg-slate-900">
              <CardContent className="p-4 sm:p-5 space-y-4">
                <div className="flex items-center justify-between text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
                  <div className="flex items-center gap-2">
                    <Filter className="h-4 w-4 text-emerald-600 dark:text-emerald-400" /> Filter Archive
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
                    className="flex items-center gap-1 text-[11px] text-emerald-600 dark:text-emerald-400 hover:underline normal-case font-semibold cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" /> Reset Filters
                  </button>
                </div>

                {/* Search Bar */}
                <div className="relative">
                  <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <Input
                    type="text"
                    placeholder="Search by topic, keyword, or question formula..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-9 h-9 text-xs bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700"
                  />
                </div>

                {/* Dropdowns */}
                <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
                  <div>
                    <label className="text-[11px] font-semibold text-slate-500 mb-1 block">Subject</label>
                    <Select value={selectedSubject} onValueChange={setSelectedSubject}>
                      <SelectTrigger className="h-9 text-xs border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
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
                    <label className="text-[11px] font-semibold text-slate-500 mb-1 block">Session</label>
                    <Select value={selectedSession} onValueChange={setSelectedSession}>
                      <SelectTrigger className="h-9 text-xs border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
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
                    <label className="text-[11px] font-semibold text-slate-500 mb-1 block">Term</label>
                    <Select value={selectedTerm} onValueChange={setSelectedTerm}>
                      <SelectTrigger className="h-9 text-xs border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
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
                    <label className="text-[11px] font-semibold text-slate-500 mb-1 block">Arm / Department</label>
                    <Select value={selectedArm} onValueChange={setSelectedArm}>
                      <SelectTrigger className="h-9 text-xs border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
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
                    <label className="text-[11px] font-semibold text-slate-500 mb-1 block">Format</label>
                    <Select value={questionTypeFilter} onValueChange={(v: any) => setQuestionTypeFilter(v)}>
                      <SelectTrigger className="h-9 text-xs border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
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
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
                  <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg">
                    <button
                      onClick={() => setViewMode("exams")}
                      className={cn(
                        "flex items-center gap-1.5 px-3 py-1 rounded-md font-semibold transition cursor-pointer",
                        viewMode === "exams"
                          ? "bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-300 shadow-sm"
                          : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                      )}
                    >
                      <FileText className="h-3.5 w-3.5" /> Past Exam Papers ({filteredExams.length})
                    </button>

                    <button
                      onClick={() => setViewMode("questions")}
                      className={cn(
                        "flex items-center gap-1.5 px-3 py-1 rounded-md font-semibold transition cursor-pointer",
                        viewMode === "questions"
                          ? "bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-300 shadow-sm"
                          : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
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
                      className="flex items-center gap-1 font-semibold text-slate-500 hover:text-rose-600 cursor-pointer"
                    >
                      <Eraser className="h-3.5 w-3.5" /> Clear my practice answers
                    </button>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* TAB 1: CONCLUDED PAST EXAM PAPERS */}
            {viewMode === "exams" && (
              <div className="space-y-4">
                {filteredExams.length === 0 ? (
                  <div className="text-center py-16 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
                    <FileText className="h-10 w-10 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
                    <h3 className="text-sm font-bold text-slate-700 dark:text-slate-200">
                      No concluded exam papers match your filter
                    </h3>
                    <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
                      Try selecting &quot;All Terms&quot;, &quot;All Sessions&quot;, or &quot;All Arms&quot; above, or switch to &quot;All Revision Questions&quot; to practice questions directly.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {filteredExams.map((exam) => (
                      <div
                        key={exam.id}
                        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-4 hover:border-emerald-400 dark:hover:border-emerald-600 transition"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 px-2 py-0.5 rounded-full">
                              {exam.subject}
                            </span>
                            <span className="text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-2 py-0.5 rounded-full">
                              {normTermLabel(exam.term)}
                            </span>
                            <span className="text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-500 px-2 py-0.5 rounded-full">
                              {exam.session}
                            </span>
                            {exam.department && (
                              <span className="text-[10px] bg-purple-50 dark:bg-purple-950 text-purple-700 dark:text-purple-300 px-2 py-0.5 rounded-full font-semibold">
                                {exam.department}
                              </span>
                            )}
                          </div>
                          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 pt-1">
                            {exam.title}
                          </h3>
                        </div>

                        <div className="grid grid-cols-4 gap-2 py-2 border-y border-slate-100 dark:border-slate-800 text-center">
                          <div>
                            <p className="text-[10px] text-slate-400 font-semibold uppercase">Total Qs</p>
                            <p className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center justify-center gap-1 mt-0.5">
                              <Layers className="h-3 w-3 text-emerald-600" /> {exam.questions_count}
                            </p>
                          </div>
                          <div>
                            <p className="text-[10px] text-slate-400 font-semibold uppercase">Objective</p>
                            <p className="text-xs font-bold text-blue-600 dark:text-blue-400 mt-0.5">
                              {exam.obj_count}
                            </p>
                          </div>
                          <div>
                            <p className="text-[10px] text-slate-400 font-semibold uppercase">Theory</p>
                            <p className="text-xs font-bold text-purple-600 dark:text-purple-400 mt-0.5">
                              {exam.theory_count}
                            </p>
                          </div>
                          <div>
                            <p className="text-[10px] text-slate-400 font-semibold uppercase">Duration</p>
                            <p className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center justify-center gap-1 mt-0.5">
                              <Clock className="h-3 w-3 text-amber-600" /> {exam.duration || 60}m
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center justify-end gap-2 pt-1">
                          <Button
                            size="sm"
                            onClick={() => handlePracticeExam(exam)}
                            className="h-8 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 cursor-pointer"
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

            {/* TAB 2: INTERACTIVE QUESTIONS BANK (OBJECTIVE + THEORY) */}
            {viewMode === "questions" && (
              <div className="space-y-4">
                {filteredQuestions.length === 0 ? (
                  <div className="text-center py-16 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
                    <BookOpen className="h-10 w-10 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
                    <h3 className="text-sm font-bold text-slate-700 dark:text-slate-200">
                      No revision questions match your filter
                    </h3>
                    <p className="text-xs text-slate-400 mt-1">
                      Try selecting &quot;All Subjects&quot;, &quot;All Terms&quot;, or changing the Format filter to &quot;All Formats&quot;.
                    </p>
                  </div>
                ) : (
                  filteredQuestions.map((q, idx) => {
                    const isRevealed = !!revealedSolutions[q.id];
                    const isDraftOpen = !!activeDraftBoxes[q.id];
                    const draftText = studentDrafts[q.id] || "";
                    const chosen = userAnswers[q.id];

                    return (
                      <div
                        key={q.id}
                        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-6 shadow-sm space-y-4 transition-all"
                      >
                        {/* Meta Header */}
                        <div className="flex items-center justify-between gap-2 flex-wrap border-b border-slate-100 dark:border-slate-800 pb-3">
                          <div className="flex items-center gap-2">
                            <span className="h-6 w-6 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 text-xs font-bold flex items-center justify-center">
                              {idx + 1}
                            </span>
                            <span className="text-xs font-bold text-slate-800 dark:text-slate-100">{q.subject}</span>
                            <span className="text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-2 py-0.5 rounded-full font-semibold">
                              {normTermLabel(q.term)}
                            </span>
                            <span className="text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-500 px-2 py-0.5 rounded-full">
                              {q.session_year}
                            </span>
                            {q.department && (
                              <span className="text-[10px] bg-purple-50 dark:bg-purple-950 text-purple-700 dark:text-purple-300 px-2 py-0.5 rounded-full font-semibold">
                                {q.department}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-2">
                            {q.marks && (
                              <span className="text-[10px] font-bold bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 px-2 py-0.5 rounded-md border border-amber-200 dark:border-amber-800">
                                [{q.marks} Marks]
                              </span>
                            )}
                            <span
                              className={cn(
                                "text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase",
                                q.question_type === "objective"
                                  ? "bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300"
                                  : "bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300 border border-purple-200 dark:border-purple-800"
                              )}
                            >
                              {q.question_type === "theory" ? "Theory & Practical" : "Objective"}
                            </span>
                          </div>
                        </div>

                        {/* Active Recall Note Reference */}
                        {q.topic && (
                          <div className="bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200/80 dark:border-emerald-900/40 rounded-xl p-2.5 flex items-start gap-2 text-xs text-emerald-900 dark:text-emerald-300">
                            <Lightbulb className="w-4 h-4 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" />
                            <div className="leading-relaxed">
                              <strong>Revision Topic:</strong> {q.topic} — <em>Check your class notebook and textbook chapter before revealing the solution.</em>
                            </div>
                          </div>
                        )}

                        {/* Question Instructions if any */}
                        {q.instructions && (
                          <div className="text-xs italic text-slate-500 bg-slate-50 dark:bg-slate-800/40 p-2 rounded-lg border border-slate-100 dark:border-slate-800">
                            <strong>Instructions:</strong> {q.instructions}
                          </div>
                        )}

                        {/* Question Content */}
                        <div className="text-sm text-slate-900 dark:text-slate-100 leading-relaxed font-medium">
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
                                        ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 text-emerald-900 dark:text-emerald-200 font-semibold"
                                        : isUserChoice
                                        ? "bg-rose-50 dark:bg-rose-950/40 border-rose-400 text-rose-900 dark:text-rose-200"
                                        : "bg-slate-50/50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800 opacity-60"
                                      : "bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 hover:border-emerald-400"
                                  )}
                                >
                                  <span
                                    className={cn(
                                      "h-5 w-5 rounded-md flex items-center justify-center font-bold text-xs flex-shrink-0",
                                      isRevealed && isCorrect
                                        ? "bg-emerald-600 text-white"
                                        : isRevealed && isUserChoice
                                        ? "bg-rose-600 text-white"
                                        : "bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200"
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

                        {/* Theory Sub-questions (e.g. 1a, 1b, 1c) */}
                        {q.question_type === "theory" && Array.isArray(q.sub_questions) && q.sub_questions.length > 0 && (
                          <div className="pl-3 sm:pl-4 border-l-2 border-purple-400 dark:border-purple-700 space-y-3 mt-3 bg-purple-50/30 dark:bg-purple-950/10 p-3 rounded-r-xl">
                            {q.sub_questions.map((sub: any, sIdx: number) => (
                              <div
                                key={sIdx}
                                className="text-xs sm:text-sm text-slate-800 dark:text-slate-200 flex items-start gap-2.5"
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
                                  <span className="text-[10px] font-bold bg-purple-100 dark:bg-purple-950 text-purple-800 dark:text-purple-300 px-2 py-0.5 rounded-full shrink-0">
                                    {sub.marks} marks
                                  </span>
                                )}
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Theory Practice Scratchpad */}
                        {q.question_type === "theory" && (
                          <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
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
                                  className="text-[11px] text-slate-400 hover:text-red-500"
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
                                  placeholder="Jot down formulas, keywords, steps, or definitions from your notes before checking the guide..."
                                  className="w-full text-xs p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-500 text-slate-800 dark:text-slate-100"
                                />
                              </div>
                            )}
                          </div>
                        )}

                        {/* Solution Reveal & Marking Scheme */}
                        <div className="pt-2 flex items-center justify-between">
                          <button
                            onClick={() => toggleSolution(q.id)}
                            className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1 hover:underline cursor-pointer"
                          >
                            <HelpCircle className="h-3.5 w-3.5" />
                            {isRevealed
                              ? "Hide Marking Guide & Solution"
                              : q.question_type === "theory"
                              ? "💡 Check Model Solution & Marking Scheme"
                              : "Check Model Answer"}
                          </button>

                          {isRevealed && q.question_type === "objective" && (
                            <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
                              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                              Correct Answer: {q.correct_answer || "See explanation"}
                            </span>
                          )}
                        </div>

                        {/* Model Marking Guide Card */}
                        {isRevealed && (
                          <div className="p-4 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-800/50 text-xs sm:text-sm text-emerald-950 dark:text-emerald-200 space-y-1.5 animate-fadeIn">
                            <p className="font-bold text-emerald-900 dark:text-emerald-300 flex items-center gap-1.5">
                              <Award className="h-4 w-4 text-emerald-600" />
                              Vincollins Marking Guide & Solution:
                            </p>
                            <div className="leading-relaxed">
                              {q.explanation || q.correct_answer ? (
                                <QuestionContent text={q.explanation || q.correct_answer} />
                              ) : (
                                <p className="italic text-slate-500 dark:text-slate-400">
                                  Refer to your subject syllabus and class lecture notes for the step-by-step mathematical working and detailed marking scheme.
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