'use client'

import { useState, useEffect, useMemo, useCallback } from 'react'
import 'katex/dist/katex.min.css'
import { Badge } from '@/components/ui/badge'
import { Label } from '@/components/ui/label'
import { 
  CheckCircle, 
  AlertCircle, 
  Brain, 
  Minimize2, 
  Maximize2, 
  PenLine,
  FileText
} from 'lucide-react'
import { RichTextEditor } from '@/components/ui/rich-text-editor'
import { supabase } from '@/lib/supabase'
import { QuestionContent, MathText } from '@/components/shared/QuestionContent'
import { cn } from '@/lib/utils'

export interface TheorySubQuestion {
  text?: string
  question?: string
  question_text?: string
  marks?: number | string
  sub_sub_questions?: TheorySubQuestion[]
}

export interface TheoryQuestion {
  id: string
  question?: string
  question_text?: string
  marks?: number | string
  points?: number | string
  section_header?: string
  sub_questions?: TheorySubQuestion[]
  image_url?: string
  image_caption?: string
}

interface TheoryAnswerProps {
  answer: string
  onChange: (content: string) => void
  examId: string
  studentId?: string
  question?: TheoryQuestion
  questionNumber?: number
}

// ── Helpers ─────────────────────────────────────────────────────────────────

const removeMarksFromText = (text: string): string => {
  if (!text) return ''
  return text
    .replace(/Marks?\s*:\s*\d+(?:\.\d+)?/gi, '')
    .replace(/\[\s*\d+(?:\.\d+)?\s*marks?\s*\]/gi, '')
    .replace(/\(\s*\d+(?:\.\d+)?\s*marks?\s*\)/gi, '')
    .replace(/\s*\d+(?:\.\d+)?\s*marks?\s*$/gi, '')
    .replace(/\n\s*\d+(?:\.\d+)?\s*marks?\s*\n/gi, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

/**
 * Strips redundant prefixes from sub-questions like "(a) ", "a. ", "1. ", "(i) "
 */
const stripSubQuestionPrefix = (text: string): string => {
  if (!text) return ''
  return removeMarksFromText(text)
    .replace(/^(?:\(?[a-z0-9ivx]+\)[\.\:\s]+|[a-z0-9ivx]+[\.\:\-][\s]+)/i, '')
    .trim()
}

const toRoman = (num: number): string => {
  const romanMap: [number, string][] = [
    [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']
  ]
  let result = ''
  let n = num
  for (const [val, roman] of romanMap) {
    while (n >= val) {
      result += roman
      n -= val
    }
  }
  return result || 'i'
}

// ── Math-Enabled Markdown Table ─────────────────────────────────────────────

function MarkdownTableBlock({ tableMarkdown }: { tableMarkdown: string }) {
  const lines = tableMarkdown.split('\n').map((l) => l.trim()).filter(Boolean)
  if (lines.length === 0) return null

  const rows: string[][] = []
  for (const line of lines) {
    if (/^\|?[-:\s|]+\|?$/.test(line)) {
      continue // Skip separator line
    }
    if (line.startsWith('|')) {
      const cells = line
        .split('|')
        .slice(1, -1) // Discard outer empty edge splits
        .map((c) => c.trim())
      if (cells.length > 0) {
        rows.push(cells)
      }
    }
  }

  if (rows.length === 0) return null
  const [headerRow, ...bodyRows] = rows

  return (
    <div className="overflow-x-auto my-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
      <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800 text-sm">
        <thead className="bg-slate-100/90 dark:bg-slate-800/80">
          <tr>
            {headerRow.map((cell, idx) => (
              <th
                key={idx}
                className="px-4 py-2.5 text-left font-semibold text-slate-800 dark:text-slate-200 border-r border-slate-200 dark:border-slate-800 last:border-r-0"
              >
                <MathText content={cell} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200 dark:divide-slate-800 bg-white dark:bg-slate-900">
          {bodyRows.map((row, rIdx) => (
            <tr
              key={rIdx}
              className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
            >
              {row.map((cell, cIdx) => (
                <td
                  key={cIdx}
                  className="px-4 py-2.5 text-slate-700 dark:text-slate-300 border-r border-slate-200 dark:border-slate-800 last:border-r-0"
                >
                  <MathText content={cell} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/**
 * Renders question content combining KaTeX math equations with markdown tables
 */
function QuestionBody({ text }: { text: string }) {
  if (!text) return null

  const tableRegex = /(\n?\|[^\n]+\|\n\|[-:\s|]+\|\n(?:\|[^\n]+\|\n?)+)/g
  const parts: React.ReactNode[] = []
  let lastIndex = 0
  let match: RegExpExecArray | null

  while ((match = tableRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      const beforeText = text.substring(lastIndex, match.index).trim()
      if (beforeText) {
        parts.push(
          <div key={`text-${lastIndex}`} className="text-sm leading-relaxed">
            <QuestionContent text={beforeText} />
          </div>
        )
      }
    }

    parts.push(
      <MarkdownTableBlock
        key={`table-${match.index}`}
        tableMarkdown={match[0]}
      />
    )
    lastIndex = match.index + match[0].length
  }

  if (lastIndex < text.length) {
    const afterText = text.substring(lastIndex).trim()
    if (afterText) {
      parts.push(
        <div key="text-after" className="text-sm leading-relaxed">
          <QuestionContent text={afterText} />
        </div>
      )
    }
  }

  if (parts.length === 0) {
    return <QuestionContent text={text} />
  }

  return <div className="space-y-3">{parts}</div>
}

// ── Sub-Questions Recursive Renderer ────────────────────────────────────────

function SubQuestionsList({
  subQuestions,
  level = 0,
}: {
  subQuestions: TheorySubQuestion[]
  level?: number
}) {
  if (!subQuestions || subQuestions.length === 0) return null
  const startCharCode = level === 0 ? 97 : 105 // 'a' or 'i'

  return (
    <div className={cn('space-y-3', level > 0 ? 'ml-5 mt-2.5' : 'mt-4')}>
      <p className="text-xs font-bold uppercase tracking-wider text-purple-700 dark:text-purple-400">
        {level === 0 ? 'Sub-questions / Parts:' : 'Sub-parts:'}
      </p>

      {subQuestions.map((sq, idx) => {
        const rawText = sq.text || sq.question || sq.question_text || ''
        const cleanedText = stripSubQuestionPrefix(rawText)
        const label =
          level === 0
            ? `(${String.fromCharCode(startCharCode + idx)})`
            : `(${toRoman(idx + 1)})`
        const marks = Number(sq.marks || 0)

        return (
          <div
            key={idx}
            className="pl-3.5 border-l-2 border-purple-300 dark:border-purple-800 space-y-1.5"
          >
            <div className="flex items-start gap-2 text-sm">
              <span className="font-bold text-purple-700 dark:text-purple-300 shrink-0 select-none pt-0.5">
                {label}
              </span>
              <div className="flex-1 min-w-0 text-slate-800 dark:text-slate-200">
                <QuestionBody text={cleanedText} />
              </div>
              {marks > 0 && (
                <Badge
                  variant="outline"
                  className="shrink-0 text-[10px] font-mono text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800 bg-purple-50/60 dark:bg-purple-950/40"
                >
                  {marks} {marks === 1 ? 'mark' : 'marks'}
                </Badge>
              )}
            </div>

            {sq.sub_sub_questions && sq.sub_sub_questions.length > 0 && (
              <SubQuestionsList
                subQuestions={sq.sub_sub_questions}
                level={level + 1}
              />
            )}
          </div>
        )
      })}
    </div>
  )
}

// ── Theory Question Display Header ──────────────────────────────────────────

function TheoryQuestionDisplay({
  question,
  questionNumber,
}: {
  question: TheoryQuestion
  questionNumber: number
}) {
  const rawText = question?.question || question?.question_text || ''
  const questionText = removeMarksFromText(rawText)
  const marks = Number(question?.marks || question?.points || 10)

  if (!questionText) {
    return (
      <div className="mb-6 p-5 bg-amber-50 dark:bg-amber-950/30 rounded-2xl border border-amber-200 dark:border-amber-900/50">
        <p className="text-amber-700 dark:text-amber-400 text-sm font-medium">
          Loading question details…
        </p>
      </div>
    )
  }

  return (
    <div className="mb-6 p-5 sm:p-6 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm transition-colors duration-300">
      <div className="flex justify-between items-center gap-3 mb-4">
        <div className="flex items-center gap-2">
          <Badge className="bg-purple-100 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border-0 text-xs font-semibold">
            <Brain className="h-3.5 w-3.5 mr-1" /> Theory Section
          </Badge>
          <span className="text-xs text-muted-foreground dark:text-slate-400 font-medium">
            {marks} {marks === 1 ? 'mark' : 'marks'}
          </span>
        </div>
        <Badge
          variant="outline"
          className="text-xs font-mono font-bold dark:border-slate-700 dark:text-slate-300"
        >
          Q{questionNumber}
        </Badge>
      </div>

      {question?.section_header && (
        <div className="mb-4 px-3.5 py-2 rounded-xl bg-purple-50/80 dark:bg-purple-950/30 border-l-4 border-purple-600 text-purple-950 dark:text-purple-200 text-xs font-bold uppercase tracking-wider">
          {question.section_header}
        </div>
      )}

      {question?.image_url && (
        <div className="mb-5">
          <img
            src={question.image_url}
            alt={question.image_caption || 'Question diagram'}
            className="max-w-full max-h-[300px] rounded-2xl border border-slate-200 dark:border-slate-700 object-contain mx-auto shadow-sm"
          />
          {question.image_caption && (
            <p className="text-xs text-center text-muted-foreground dark:text-slate-500 mt-2 italic">
              {question.image_caption}
            </p>
          )}
        </div>
      )}

      <div className="mb-4">
        <div className="text-sm font-semibold text-purple-700 dark:text-purple-400 mb-2 flex items-center gap-2">
          <span className="bg-purple-100 dark:bg-purple-950/60 w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold">
            ?
          </span>
          Question {questionNumber}:
        </div>
        <div className="pl-1 text-slate-800 dark:text-slate-200">
          <QuestionBody text={questionText} />
        </div>
      </div>

      {question?.sub_questions && question.sub_questions.length > 0 && (
        <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
          <SubQuestionsList subQuestions={question.sub_questions} level={0} />
        </div>
      )}
    </div>
  )
}

// ── Theory Answer Component ─────────────────────────────────────────────────

export function TheoryAnswer({
  answer,
  onChange,
  examId,
  studentId,
  question,
  questionNumber = 1,
}: TheoryAnswerProps) {
  const [localAnswer, setLocalAnswer] = useState(answer || '')
  const [isMinimized, setIsMinimized] = useState(false)

  const storageKey = useMemo(() => {
    const qKey = question?.id || `q_index_${questionNumber}`
    return `cbt_theory_min_${examId}_${qKey}`
  }, [examId, question?.id, questionNumber])

  useEffect(() => {
    setLocalAnswer(answer || '')
  }, [answer, question?.id])

  useEffect(() => {
    if (typeof window === 'undefined') return
    try {
      const stored = localStorage.getItem(storageKey)
      if (stored !== null) {
        setIsMinimized(JSON.parse(stored) === true)
      } else {
        setIsMinimized(false)
      }
    } catch {
      setIsMinimized(false)
    }
  }, [storageKey])

  const toggleMinimize = useCallback((targetState?: boolean) => {
    setIsMinimized((prev) => {
      const next = typeof targetState === 'boolean' ? targetState : !prev
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem(storageKey, JSON.stringify(next))
        } catch (err) {
          console.warn('Could not persist minimize state to localStorage:', err)
        }
      }
      return next
    })
  }, [storageKey])

  const plainText = useMemo(() => {
    if (!localAnswer) return ''
    return localAnswer
      .replace(/<[^>]*>/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/\s+/g, ' ')
      .trim()
  }, [localAnswer])

  const wordCount = useMemo(() => {
    if (!plainText) return 0
    return plainText.split(/\s+/).filter(Boolean).length
  }, [plainText])

  const handleImageUpload = async (file: File): Promise<string> => {
    const fileName = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9.]/g, '_')}`
    const filePath = `${examId}/${studentId || 'anonymous'}/${fileName}`

    const { error } = await supabase.storage
      .from('exam-answers')
      .upload(filePath, file)

    if (error) {
      console.error('Image upload failed:', error)
      throw error
    }

    const {
      data: { publicUrl },
    } = supabase.storage.from('exam-answers').getPublicUrl(filePath)

    return publicUrl
  }

  const handleChange = (value: string) => {
    setLocalAnswer(value)
    onChange(value)
  }

  return (
    <div className="space-y-4">
      {question && (
        <TheoryQuestionDisplay
          question={question}
          questionNumber={questionNumber}
        />
      )}

      <div className="space-y-3">
        {/* Answer Bar Header with Minimize/Expand Toggle */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Label className="text-slate-800 dark:text-slate-200 text-sm font-semibold flex items-center gap-1.5">
              <FileText className="w-4 h-4 text-purple-600 dark:text-purple-400" />
              Your Written Answer
            </Label>
            {wordCount > 0 ? (
              <Badge
                variant="secondary"
                className="text-xs bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"
              >
                {wordCount} {wordCount === 1 ? 'word' : 'words'}
              </Badge>
            ) : (
              <Badge variant="outline" className="text-xs text-slate-400 dark:text-slate-500">
                Not answered
              </Badge>
            )}
          </div>

          <button
            type="button"
            onClick={() => toggleMinimize()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors cursor-pointer"
            title={isMinimized ? 'Expand answer box' : 'Minimize answer box'}
          >
            {isMinimized ? (
              <>
                <Maximize2 className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                <span>Expand Answer Area</span>
              </>
            ) : (
              <>
                <Minimize2 className="w-3.5 h-3.5 text-slate-500" />
                <span>Minimize Box</span>
              </>
            )}
          </button>
        </div>

        {/* Minimized Compact Bar View */}
        {isMinimized ? (
          <div
            onClick={() => toggleMinimize(false)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') toggleMinimize(false)
            }}
            className="p-4 rounded-2xl border-2 border-dashed border-purple-200 dark:border-purple-900/60 bg-purple-50/50 dark:bg-purple-950/20 hover:bg-purple-50 dark:hover:bg-purple-950/40 hover:border-purple-400 dark:hover:border-purple-700 transition-all cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3 group"
          >
            <div className="flex items-start sm:items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-purple-100 dark:bg-purple-900/50 text-purple-600 dark:text-purple-300 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                <PenLine className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-purple-900 dark:text-purple-200">
                    Answer Area Minimized
                  </span>
                  <span className="text-[11px] text-slate-400 dark:text-slate-500">
                    • Click to resume writing
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 truncate mt-0.5 max-w-xl">
                  {plainText
                    ? `Draft: "${plainText.slice(0, 140)}${plainText.length > 140 ? '…' : ''}"`
                    : 'No answer entered yet. Click to open editor.'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                toggleMinimize(false)
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-purple-600 hover:bg-purple-700 text-white shadow-sm transition-colors shrink-0 self-start sm:self-center"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              Expand & Write
            </button>
          </div>
        ) : (
          /* Expanded Full Editor View */
          <div className="space-y-3 transition-opacity duration-200">
            <RichTextEditor
              content={localAnswer}
              onChange={handleChange}
              placeholder="Type your answer here... You can write equations, insert tables, and upload diagrams."
              minHeight="240px"
              maxHeight="500px"
              bucketName="exam-answers"
              folderPath={`${examId}/${studentId || 'anonymous'}`}
              onImageUpload={handleImageUpload}
              key={question?.id}
            />

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 pt-1">
              <div className="flex items-center gap-4">
                <span className="flex items-center gap-1">
                  <CheckCircle className="h-3.5 w-3.5 text-emerald-500 dark:text-emerald-400" />
                  Auto-saved in real-time
                </span>
                <span className="flex items-center gap-1">
                  <AlertCircle className="h-3.5 w-3.5 text-amber-500 dark:text-amber-400" />
                  Graded by instructor
                </span>
              </div>
              <span className="text-slate-400 text-[11px]">
                Tip: You can minimize this box anytime to view passages and charts.
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}