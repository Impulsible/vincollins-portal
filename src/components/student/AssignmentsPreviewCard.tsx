"use client";

import React, { useMemo } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  FileText,
  ArrowRight,
  Calendar,
  Download,
  FolderOpen,
  Paperclip,
  Clock,
  AlertCircle,
  FileSpreadsheet,
  FileCode,
  Image as ImageIcon,
  CheckCircle2,
  Award,
  Sparkles,
  BookOpen,
} from "lucide-react";
import { Assignment } from "@/app/student/types";

// ============================================================================
// Types
// ============================================================================

export type ExtendedAssignment = Omit<
  Assignment,
  "total_marks" | "total_points"
> & {
  attachment_urls?: string[] | string | null;
  attachment_names?: string[] | string | null;
  file_url?: string | null;
  file_name?: string | null;
  total_marks?: number | string | null;
  total_points?: number | string | null;
  status?: "pending" | "submitted" | "graded" | string;
};

interface AssignmentsPreviewCardProps {
  assignments?: ExtendedAssignment[];
  allAssignmentsCount: number;
  onDownload: (fileUrl: string, title: string) => void;
  formatDate: (dateString?: string) => string;
  className?: string;
}

interface ParsedAttachment {
  url: string;
  name: string;
  extension: string;
}

// ============================================================================
// Helpers & Sanitizers
// ============================================================================

/** Strips internal system boilerplate delimiters & cleans text for preview */
function cleanDescription(desc?: string): string {
  if (!desc) return "No description provided.";

  const cleaned = desc
    .replace(/---+.*?---+/gi, "") // Remove --- ASSIGNMENT CONTENT ---
    .replace(/^INSTRUCTIONS\s*:\s*/i, "") // Remove leading INSTRUCTIONS:
    .replace(/\s+/g, " ")
    .trim();

  return cleaned || "No description provided.";
}

/** Formats title case if teacher wrote all lowercase (e.g. "time" -> "Time") */
function formatTitle(title?: string): string {
  if (!title) return "Untitled Assignment";
  const trimmed = title.trim();
  if (trimmed.length === 0) return "Untitled Assignment";
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

function parseStringArray(input: unknown): string[] {
  if (!input) return [];
  if (Array.isArray(input))
    return input.map((u) => String(u || "").trim()).filter(Boolean);

  if (typeof input === "string") {
    const trimmed = input.trim();
    if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          return parsed.map((u) => String(u || "").trim()).filter(Boolean);
        }
      } catch {}
    }
    if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
      return trimmed
        .slice(1, -1)
        .split(",")
        .map((s) => s.trim().replace(/^"|"$/g, ""))
        .filter(Boolean);
    }
    return [trimmed];
  }
  return [];
}

function parseAttachments(assignment: ExtendedAssignment): ParsedAttachment[] {
  if (!assignment) return [];

  const urls = parseStringArray(assignment.attachment_urls);
  const names = parseStringArray(assignment.attachment_names);

  if (
    urls.length === 0 &&
    assignment.file_url &&
    typeof assignment.file_url === "string"
  ) {
    urls.push(assignment.file_url);
    if (assignment.file_name) names.push(assignment.file_name);
  }

  return urls.map((url, index) => {
    let name = names[index];

    if (!name) {
      try {
        const decoded = decodeURIComponent(url);
        const parts = decoded.split("/");
        const raw = parts[parts.length - 1] || "";
        name = raw.replace(/^\d+_/, "");
      } catch {
        name = `Attachment ${index + 1}`;
      }
    }

    if (!name || name.trim() === "") {
      name = `Attachment ${index + 1}`;
    }

    const extension = name.split(".").pop()?.toLowerCase() || "";
    return { url, name, extension };
  });
}

function getFileIcon(extension: string) {
  switch (extension) {
    case "pdf":
      return <FileText className="h-3.5 w-3.5 text-rose-500 shrink-0" />;
    case "doc":
    case "docx":
    case "txt":
      return <FileText className="h-3.5 w-3.5 text-blue-500 shrink-0" />;
    case "xls":
    case "xlsx":
    case "csv":
      return (
        <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
      );
    case "jpg":
    case "jpeg":
    case "png":
    case "webp":
    case "gif":
      return <ImageIcon className="h-3.5 w-3.5 text-amber-500 shrink-0" />;
    case "zip":
    case "rar":
    case "tar":
    case "json":
    case "ts":
    case "js":
    case "py":
      return <FileCode className="h-3.5 w-3.5 text-purple-500 shrink-0" />;
    default:
      return (
        <Paperclip className="h-3.5 w-3.5 text-slate-400 dark:text-slate-500 shrink-0" />
      );
  }
}

function getUrgencyBadge(dateString?: string) {
  if (!dateString) return null;
  const dueDate = new Date(dateString);
  if (isNaN(dueDate.getTime())) return null;

  const now = new Date();
  const diffHours = (dueDate.getTime() - now.getTime()) / (1000 * 60 * 60);

  if (diffHours < 0) {
    return (
      <Badge
        variant="outline"
        className="bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-200/80 dark:border-rose-900/50 text-[11px] font-medium gap-1 px-2 py-0.5"
      >
        <AlertCircle className="h-3 w-3" /> Overdue
      </Badge>
    );
  }

  if (diffHours <= 24) {
    return (
      <Badge
        variant="outline"
        className="bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-200/80 dark:border-amber-900/50 text-[11px] font-medium gap-1 px-2 py-0.5"
      >
        <Clock className="h-3 w-3" /> Due today
      </Badge>
    );
  }

  if (diffHours <= 48) {
    return (
      <Badge
        variant="outline"
        className="bg-orange-500/10 text-orange-600 dark:text-orange-400 border-orange-200/80 dark:border-orange-900/50 text-[11px] font-medium gap-1 px-2 py-0.5"
      >
        <Clock className="h-3 w-3" /> Due soon
      </Badge>
    );
  }

  return null;
}

// ============================================================================
// Main Component
// ============================================================================

export function AssignmentsPreviewCard({
  assignments = [],
  allAssignmentsCount = 0,
  onDownload,
  formatDate,
  className = "",
}: AssignmentsPreviewCardProps) {
  const router = useRouter();

  const safeAssignments = useMemo(
    () => (Array.isArray(assignments) ? assignments : []),
    [assignments],
  );
  const recentAssignments = useMemo(
    () => safeAssignments.slice(0, 3),
    [safeAssignments],
  );

  return (
    <TooltipProvider delayDuration={150}>
      <Card
        className={`w-full rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm transition-all duration-200 ${className}`}
      >
        {/* Header */}
        <CardHeader className="p-4 sm:p-5 pb-3 sm:pb-4 border-b border-slate-100 dark:border-slate-800/80 flex flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500/10 text-blue-600 dark:bg-blue-500/20 dark:text-blue-400 border border-blue-500/15">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <CardTitle className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
                  Recent Assignments
                </CardTitle>
                <span className="inline-flex items-center justify-center px-2 py-0.5 text-xs font-semibold rounded-full bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  {allAssignmentsCount}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Tasks pending or recently assigned by teachers
              </p>
            </div>
          </div>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => router.push("/student/assignments")}
            className="text-xs sm:text-sm font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-950/50 h-8.5 px-3 transition-colors cursor-pointer group"
          >
            <span>View All</span>
            <ArrowRight className="ml-1.5 h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
          </Button>
        </CardHeader>

        {/* Content Body */}
        <CardContent className="p-4 sm:p-5">
          {recentAssignments.length === 0 ? (
            /* Empty State */
            <div className="text-center py-8 sm:py-10 px-4 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40">
              <div className="w-11 h-11 rounded-full bg-blue-50 dark:bg-blue-950/40 flex items-center justify-center mx-auto mb-2.5">
                <FolderOpen className="h-5 w-5 text-blue-500/70 dark:text-blue-400" />
              </div>
              <h4 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                No assignments yet
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto mt-1">
                You are all caught up! Assignments from your teachers will
                appear here.
              </p>
            </div>
          ) : (
            <div className="space-y-3" role="list">
              {recentAssignments.map((assignment) => {
                const attachments = parseAttachments(assignment);
                const urgency = getUrgencyBadge(assignment.due_date);
                const points =
                  assignment.total_marks || assignment.total_points;
                const title = formatTitle(assignment.title);
                const description = cleanDescription(assignment.description);

                return (
                  <div
                    key={assignment.id}
                    role="listitem"
                    tabIndex={0}
                    onClick={() =>
                      router.push(`/student/assignments?id=${assignment.id}`)
                    }
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        router.push(`/student/assignments?id=${assignment.id}`);
                      }
                    }}
                    className="group relative flex flex-col justify-between p-4 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-900/60 hover:bg-white dark:hover:bg-slate-800/60 hover:border-blue-300 dark:hover:border-blue-800 hover:shadow-xs transition-all duration-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                  >
                    {/* Top Row: Subject pill & Status */}
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {assignment.subject ? (
                          <Badge
                            variant="secondary"
                            className="bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-100 dark:border-blue-900/60 text-[11px] font-medium px-2 py-0.5 gap-1"
                          >
                            <BookOpen className="h-3 w-3" />
                            {assignment.subject}
                          </Badge>
                        ) : (
                          <Badge
                            variant="secondary"
                            className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 text-[11px] font-medium px-2 py-0.5"
                          >
                            General
                          </Badge>
                        )}
                        {urgency}
                      </div>

                      {assignment.status === "submitted" && (
                        <Badge
                          variant="outline"
                          className="text-[11px] bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800 flex items-center gap-1 py-0.5 px-2 font-medium"
                        >
                          <CheckCircle2 className="h-3 w-3" /> Submitted
                        </Badge>
                      )}
                    </div>

                    {/* Middle: Title & Description */}
                    <div className="space-y-1 mb-3">
                      <h4 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors line-clamp-1">
                        {title}
                      </h4>
                      <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                        {description}
                      </p>
                    </div>

                    {/* Attachments Section (if present) */}
                    {attachments.length > 0 && (
                      <div className="mb-3 pt-2.5 border-t border-slate-200/60 dark:border-slate-800 flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 mr-1 flex items-center gap-1">
                          <Paperclip className="h-3 w-3" /> Files:
                        </span>
                        {attachments.slice(0, 2).map((file, idx) => (
                          <Tooltip key={idx}>
                            <TooltipTrigger asChild>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onDownload(file.url, file.name);
                                }}
                                className="flex items-center gap-1.5 bg-white dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/60 border border-slate-200 dark:border-slate-700/80 hover:border-blue-300 dark:hover:border-blue-700 rounded-lg px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 transition-all cursor-pointer shadow-2xs group/btn"
                              >
                                {getFileIcon(file.extension)}
                                <span className="truncate max-w-[120px] sm:max-w-[150px]">
                                  {file.name}
                                </span>
                                <Download className="h-3 w-3 text-slate-400 group-hover/btn:text-blue-600 dark:group-hover/btn:text-blue-400 transition-colors" />
                              </button>
                            </TooltipTrigger>
                            <TooltipContent side="top">
                              <p className="text-xs">Download {file.name}</p>
                            </TooltipContent>
                          </Tooltip>
                        ))}
                        {attachments.length > 2 && (
                          <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500 bg-slate-100 dark:bg-slate-800 rounded-md px-1.5 py-0.5">
                            +{attachments.length - 2} more
                          </span>
                        )}
                      </div>
                    )}

                    {/* Footer Row: Due Date & Points */}
                    <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-200/60 dark:border-slate-800">
                      <div className="flex items-center gap-1.5 font-medium text-slate-600 dark:text-slate-300">
                        <Calendar className="h-3.5 w-3.5 text-slate-400 dark:text-slate-500" />
                        <span>
                          Due:{" "}
                          {formatDate(assignment.due_date) || "No due date"}
                        </span>
                      </div>

                      {points && (
                        <div className="flex items-center gap-1 font-semibold text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-900/50 px-2 py-0.5 rounded-full text-[11px]">
                          <Award className="h-3 w-3 text-amber-500" />
                          <span>{points} pts</span>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Bottom Card Footer Action (if more than 3) */}
          {allAssignmentsCount > 3 && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => router.push("/student/assignments")}
              className="w-full mt-3 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border-slate-200 dark:border-slate-800 h-9 transition-colors cursor-pointer"
            >
              View all {allAssignmentsCount} assignments
              <ArrowRight className="ml-1.5 h-3.5 w-3.5 text-slate-400" />
            </Button>
          )}
        </CardContent>
      </Card>
    </TooltipProvider>
  );
}
