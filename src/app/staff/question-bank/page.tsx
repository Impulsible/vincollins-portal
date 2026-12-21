// src/app/teacher/question-bank/page.tsx
"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { supabase } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { QuestionContent } from "@/components/shared/QuestionContent";
import { ExportDocumentModal } from "@/components/shared/ExportDocumentModal";
import {
  getDynamicCurrentSession,
  getSessionOptions,
  getCurrentTerm,
} from "@/lib/academic-session";
import {
  Library,
  Plus,
  Search,
  RefreshCw,
  BookOpen,
  Trash2,
  Printer,
  ShieldCheck,
  Layers,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

const CLASS_OPTIONS = ["JSS 1", "JSS 2", "JSS 3", "SS 1", "SS 2", "SS 3"];
const TERMS = [
  { value: "first", label: "1st Term" },
  { value: "second", label: "2nd Term" },
  { value: "third", label: "3rd Term" },
];
const TERM_LABELS: Record<string, string> = {
  first: "1st Term",
  second: "2nd Term",
  third: "3rd Term",
};

export default function TeacherQuestionBankPage() {
  const [questions, setQuestions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [harvesting, setHarvesting] = useState(false);
  const [search, setSearch] = useState("");
  const [classFilter, setClassFilter] = useState("all");
  const [termFilter, setTermFilter] = useState("all");
  const [sessionFilter, setSessionFilter] = useState("all");

  // Dynamic sessions — never hardcoded
  const currentDynamicSession = useMemo(() => getDynamicCurrentSession(), []);
  const sessionChoices = useMemo(() => getSessionOptions(5, 1), []);

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);

  // Add Question State (dynamic defaults)
  const [newSubj, setNewSubj] = useState("");
  const [newClass, setNewClass] = useState("SS 1");
  const [newTerm, setNewTerm] = useState(getCurrentTerm());
  const [newSession, setNewSession] = useState(currentDynamicSession);
  const [newType, setNewType] = useState<"objective" | "theory">("objective");
  const [newQText, setNewQText] = useState("");
  const [optA, setOptA] = useState("");
  const [optB, setOptB] = useState("");
  const [optC, setOptC] = useState("");
  const [optD, setOptD] = useState("");
  const [newCorrect, setNewCorrect] = useState("A");
  const [newExplanation, setNewExplanation] = useState("");

  const loadBank = useCallback(async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from("question_bank")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      setQuestions(data || []);
    } catch (err: any) {
      toast.error("Failed to load bank: " + err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBank();
  }, [loadBank]);

  // Manual re-check — respects the 12–24h anti-leak cooldown server-side
  const handleHarvestPastExams = async () => {
    setHarvesting(true);
    try {
      const { data, error } = await supabase.rpc(
        "harvest_exams_to_question_bank",
      );
      if (error) throw error;

      const added = data?.transferred_questions || 0;
      const locked = data?.locked_exams || 0;
      const cooldown = data?.cooldown_hours || 24;

      if (added > 0) {
        toast.success(
          `Transferred ${added} question(s) from finished exams into the bank.`,
        );
      } else {
        toast.info(
          "All eligible past exams are already up to date in the bank.",
        );
      }

      if (locked > 0) {
        toast.message(
          `🛡 Anti-Leak Protection: ${locked} exam(s) are inside the ${cooldown}-hour cooldown window ` +
            `(someone may still be writing, or makeup tests pending). They will transfer automatically once unlocked.`,
          { duration: 7000 },
        );
      }

      await loadBank();
    } catch (err: any) {
      toast.error("Transfer failed: " + err.message);
    } finally {
      setHarvesting(false);
    }
  };

  const handleDeleteQuestion = async (id: string) => {
    if (!confirm("Remove this question from the bank?")) return;
    try {
      const { error } = await supabase
        .from("question_bank")
        .delete()
        .eq("id", id);
      if (error) throw error;
      setQuestions((prev) => prev.filter((q) => q.id !== id));
      toast.success("Question removed.");
    } catch (err: any) {
      toast.error("Failed to delete: " + err.message);
    }
  };

  const handleCreateQuestion = async () => {
    if (!newSubj.trim() || !newQText.trim()) {
      toast.error("Subject and question text are required.");
      return;
    }

    try {
      const payload: any = {
        subject: newSubj.trim(),
        class_level: newClass,
        term: newTerm,
        session_year: newSession || currentDynamicSession,
        question_type: newType,
        question_text: newQText.trim(),
        explanation: newExplanation.trim() || null,
      };

      if (newType === "objective") {
        payload.options = [optA, optB, optC, optD].filter(Boolean);
        payload.correct_answer = newCorrect;
      }

      const { error } = await supabase.from("question_bank").insert(payload);
      if (error) throw error;

      toast.success("Question added to the Bank!");
      setShowAddModal(false);
      setNewQText("");
      setOptA("");
      setOptB("");
      setOptC("");
      setOptD("");
      setNewExplanation("");
      loadBank();
    } catch (err: any) {
      toast.error(err.message || "Failed to save question");
    }
  };

  const filtered = useMemo(() => {
    return questions.filter((q) => {
      if (classFilter !== "all" && q.class_level !== classFilter) return false;
      if (termFilter !== "all" && q.term !== termFilter) return false;
      if (sessionFilter !== "all" && q.session_year !== sessionFilter)
        return false;
      if (search) {
        const query = search.toLowerCase();
        return (
          q.subject?.toLowerCase().includes(query) ||
          q.question_text?.toLowerCase().includes(query)
        );
      }
      return true;
    });
  }, [questions, classFilter, termFilter, sessionFilter, search]);

  const stats = useMemo(
    () => ({
      total: questions.length,
      subjects: new Set(questions.map((q) => q.subject)).size,
      classes: new Set(questions.map((q) => q.class_level)).size,
    }),
    [questions],
  );

  // Union of dynamic options + sessions actually present in the bank
  const sessionOptions = useMemo(() => {
    const inBank = questions.map((q) => q.session_year).filter(Boolean);
    return Array.from(
      new Set([currentDynamicSession, ...sessionChoices, ...inBank]),
    );
  }, [questions, currentDynamicSession, sessionChoices]);

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 space-y-6">
      {/* HEADER */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="h-9 w-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-md">
              <Library className="h-5 w-5" />
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
              Staff Question Bank
            </h1>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Curate exam questions by Class, Term, Subject & Session — transfers
            from finished exams are protected by a {`12–24h`} anti-leak
            cooldown.
          </p>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto flex-wrap sm:flex-nowrap">
          <Button
            size="sm"
            variant="outline"
            onClick={() => setShowExportModal(true)}
            disabled={filtered.length === 0}
            className="text-xs font-semibold gap-1.5"
          >
            <Printer className="h-3.5 w-3.5" /> Export / Print Exam Paper
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={handleHarvestPastExams}
            disabled={harvesting}
            className="text-xs"
          >
            <RefreshCw
              className={cn("h-3.5 w-3.5 mr-1.5", harvesting && "animate-spin")}
            />
            {harvesting ? "Transferring..." : "Transfer Past Exam Questions"}
          </Button>

          <Button
            size="sm"
            onClick={() => setShowAddModal(true)}
            className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
          >
            <Plus className="h-4 w-4 mr-1.5" /> Add Question
          </Button>
        </div>
      </div>

      {/* STATS */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { icon: Layers, label: "Total Questions", value: stats.total },
          { icon: BookOpen, label: "Subjects", value: stats.subjects },
          { icon: Library, label: "Classes Covered", value: stats.classes },
          {
            icon: ShieldCheck,
            label: "Showing (filtered)",
            value: filtered.length,
          },
        ].map((s, i) => (
          <div
            key={i}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 flex items-center gap-3"
          >
            <div className="h-8 w-8 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-300 flex items-center justify-center">
              <s.icon className="h-4 w-4" />
            </div>
            <div>
              <p className="text-lg font-bold text-slate-900 dark:text-white leading-none">
                {s.value}
              </p>
              <p className="text-[10px] text-slate-500 uppercase font-semibold tracking-wide mt-0.5">
                {s.label}
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* FILTERS */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 flex flex-col lg:flex-row gap-2">
        <div className="flex-1 flex items-center gap-2 bg-slate-50 dark:bg-slate-800 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700">
          <Search className="h-4 w-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search questions by topic, text, or subject..."
            className="bg-transparent text-xs w-full outline-none"
          />
        </div>

        <select
          value={classFilter}
          onChange={(e) => setClassFilter(e.target.value)}
          className="text-xs h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
        >
          <option value="all">All Classes</option>
          {CLASS_OPTIONS.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          value={termFilter}
          onChange={(e) => setTermFilter(e.target.value)}
          className="text-xs h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
        >
          <option value="all">All Terms</option>
          {TERMS.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>

        <select
          value={sessionFilter}
          onChange={(e) => setSessionFilter(e.target.value)}
          className="text-xs h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
        >
          <option value="all">All Sessions</option>
          {sessionOptions.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {/* QUESTION LIST */}
      <div className="space-y-3">
        {loading ? (
          <div className="py-16 text-center text-slate-400">
            <RefreshCw className="h-6 w-6 animate-spin mx-auto mb-2 text-blue-500" />
            <p className="text-xs">Loading question bank...</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center text-slate-500">
            <BookOpen className="h-8 w-8 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-semibold">No questions found.</p>
            <p className="text-xs mt-1">
              Click &quot;Transfer Past Exam Questions&quot; — finished exams
              import automatically (12–24h after the last student submits, or
              instantly for older exams).
            </p>
          </div>
        ) : (
          filtered.map((q) => (
            <div
              key={q.id}
              className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl space-y-2 hover:border-blue-300 transition"
            >
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-slate-800 dark:text-slate-100">
                    {q.subject}
                  </span>
                  <span className="bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 font-bold px-2 py-0.5 rounded-full text-[10px]">
                    {q.class_level}
                  </span>
                  <span className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-2 py-0.5 rounded-full text-[10px]">
                    {TERM_LABELS[q.term] || q.term} · {q.session_year}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-[10px] uppercase font-bold text-slate-400">
                    {q.question_type}
                  </span>
                  <button
                    onClick={() => handleDeleteQuestion(q.id)}
                    className="text-slate-400 hover:text-rose-600 transition"
                    title="Delete Question"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                <QuestionContent
                  text={q.question_text}
                  imageUrl={q.image_url}
                  imageCaption={q.image_caption}
                />
              </div>

              {q.question_type === "objective" && Array.isArray(q.options) && (
                <div className="grid grid-cols-2 gap-1 text-[11px] text-slate-500 pt-1">
                  {q.options.map((opt: any, i: number) => (
                    <div key={i} className="truncate">
                      <strong>{String.fromCharCode(65 + i)}:</strong>{" "}
                      {typeof opt === "string" ? opt : opt.text}
                    </div>
                  ))}
                </div>
              )}

              {q.correct_answer && (
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] font-semibold text-emerald-600">
                  Key Answer: {q.correct_answer}
                  {q.explanation && (
                    <span className="text-slate-500 font-normal ml-2">
                      ({q.explanation})
                    </span>
                  )}
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* ADD QUESTION MODAL */}
      <Dialog open={showAddModal} onOpenChange={setShowAddModal}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Add Question to Central Bank</DialogTitle>
            <DialogDescription>
              This question will be archived for future tests and student
              revision.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2 text-xs">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="font-semibold block mb-1">Subject</label>
                <Input
                  value={newSubj}
                  onChange={(e) => setNewSubj(e.target.value)}
                  placeholder="e.g. Mathematics"
                />
              </div>
              <div>
                <label className="font-semibold block mb-1">Class Level</label>
                <select
                  value={newClass}
                  onChange={(e) => setNewClass(e.target.value)}
                  className="w-full h-9 rounded-md border border-slate-200 dark:border-slate-700 px-2 bg-transparent"
                >
                  {CLASS_OPTIONS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="font-semibold block mb-1">Term</label>
                <select
                  value={newTerm}
                  onChange={(e) => setNewTerm(e.target.value as typeof newTerm)}
                  className="w-full h-9 rounded-md border border-slate-200 dark:border-slate-700 px-2 bg-transparent"
                >
                  {TERMS.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-semibold block mb-1">Session</label>
                <select
                  value={newSession}
                  onChange={(e) => setNewSession(e.target.value)}
                  className="w-full h-9 rounded-md border border-slate-200 dark:border-slate-700 px-2 bg-transparent"
                >
                  {sessionOptions.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-semibold block mb-1">Format</label>
                <select
                  value={newType}
                  onChange={(e) => setNewType(e.target.value as any)}
                  className="w-full h-9 rounded-md border border-slate-200 dark:border-slate-700 px-2 bg-transparent"
                >
                  <option value="objective">Objective</option>
                  <option value="theory">Theory</option>
                </select>
              </div>
            </div>

            <div>
              <label className="font-semibold block mb-1">
                Question Content
              </label>
              <Textarea
                value={newQText}
                onChange={(e) => setNewQText(e.target.value)}
                placeholder="Type question stem..."
                rows={3}
              />
            </div>

            {newType === "objective" && (
              <div className="space-y-1.5 pt-1">
                <label className="font-semibold block">
                  Options & Key Answer
                </label>
                <Input
                  value={optA}
                  onChange={(e) => setOptA(e.target.value)}
                  placeholder="Option A"
                />
                <Input
                  value={optB}
                  onChange={(e) => setOptB(e.target.value)}
                  placeholder="Option B"
                />
                <Input
                  value={optC}
                  onChange={(e) => setOptC(e.target.value)}
                  placeholder="Option C"
                />
                <Input
                  value={optD}
                  onChange={(e) => setOptD(e.target.value)}
                  placeholder="Option D"
                />

                <div className="flex items-center gap-2 pt-2">
                  <span className="font-semibold">Correct Option:</span>
                  {["A", "B", "C", "D"].map((l) => (
                    <button
                      key={l}
                      type="button"
                      onClick={() => setNewCorrect(l)}
                      className={cn(
                        "h-7 w-7 rounded-md font-bold text-xs",
                        newCorrect === l
                          ? "bg-emerald-600 text-white"
                          : "bg-slate-100 dark:bg-slate-800",
                      )}
                    >
                      {l}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <label className="font-semibold block mb-1">
                Model Solution / Explanation (Optional)
              </label>
              <Textarea
                value={newExplanation}
                onChange={(e) => setNewExplanation(e.target.value)}
                placeholder="Working or explanation for students..."
                rows={2}
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowAddModal(false)}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={handleCreateQuestion}
              className="bg-blue-600 hover:bg-blue-700 text-white"
            >
              Save to Question Bank
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* EXAM PAPER PRINT & EXPORT MODAL */}
      <ExportDocumentModal
        open={showExportModal}
        onOpenChange={setShowExportModal}
        questions={filtered}
        subject={search || "Question Bank Compendium"}
        classLevel={classFilter === "all" ? "All Classes" : classFilter}
        term={
          termFilter === "all"
            ? "All Terms"
            : TERM_LABELS[termFilter] || termFilter
        }
        sessionYear={
          sessionFilter === "all" ? currentDynamicSession : sessionFilter
        }
        role="teacher"
      />
    </div>
  );
}
