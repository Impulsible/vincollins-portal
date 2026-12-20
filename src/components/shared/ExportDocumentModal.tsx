// src/components/shared/ExportDocumentModal.tsx
'use client'

import { useState } from 'react'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter,
  DialogHeader, DialogTitle
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import {
  FileText, Printer, Download, CheckCircle2,
  BookOpen, Sparkles
} from 'lucide-react'
import {
  ExportQuestionItem,
  downloadAsWordDocument,
  printExamDocument
} from '@/lib/exam-document-generator'
import { toast } from 'sonner'

interface ExportDocumentModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  questions: ExportQuestionItem[]
  subject: string
  classLevel: string
  term: string
  sessionYear: string
  role?: 'student' | 'teacher' | 'admin'
}

export function ExportDocumentModal({
  open,
  onOpenChange,
  questions,
  subject,
  classLevel,
  term,
  sessionYear,
  role = 'student'
}: ExportDocumentModalProps) {
  const [includeAnswers, setIncludeAnswers] = useState(role !== 'student')
  const [includeExplanations, setIncludeExplanations] = useState(role !== 'student')

  const totalQuestions = questions.length

  const handleDownloadWord = () => {
    if (totalQuestions === 0) {
      toast.error('No questions available to export.')
      return
    }
    downloadAsWordDocument({
      subject,
      classLevel,
      term,
      sessionYear,
      questions,
      includeAnswers,
      includeExplanations,
    })
    toast.success('Word document downloaded successfully!')
    onOpenChange(false)
  }

  const handlePrintPdf = () => {
    if (totalQuestions === 0) {
      toast.error('No questions available to print.')
      return
    }
    printExamDocument({
      subject,
      classLevel,
      term,
      sessionYear,
      questions,
      includeAnswers,
      includeExplanations,
    })
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md dark:bg-slate-900 dark:border-slate-800">
        <DialogHeader>
          <div className="h-10 w-10 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-1">
            <FileText className="h-5 w-5" />
          </div>
          <DialogTitle className="text-base sm:text-lg">Download or Print Question Paper</DialogTitle>
          <DialogDescription className="text-xs">
            Export <strong>{totalQuestions} questions</strong> for <strong>{subject} ({classLevel})</strong> formatted with Vincollins Schools letterhead.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2 text-xs">
          {/* Options Selection */}
          <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl p-3.5 space-y-2.5">
            <p className="font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider text-[10px]">
              Document Configuration
            </p>

            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={includeAnswers}
                onChange={e => setIncludeAnswers(e.target.checked)}
                className="rounded text-emerald-600 w-4 h-4"
              />
              <span className="text-slate-700 dark:text-slate-300 font-medium">
                Include Answer Key / Marking Guide Appendix
              </span>
            </label>

            {includeAnswers && (
              <label className="flex items-center gap-2 cursor-pointer ml-5">
                <input
                  type="checkbox"
                  checked={includeExplanations}
                  onChange={e => setIncludeExplanations(e.target.checked)}
                  className="rounded text-emerald-600 w-4 h-4"
                />
                <span className="text-slate-600 dark:text-slate-400 text-[11px]">
                  Include detailed step-by-step explanations
                </span>
              </label>
            )}
          </div>

          {/* Format Choices */}
          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              onClick={handleDownloadWord}
              className="p-3.5 rounded-xl border border-blue-200 dark:border-blue-900/40 bg-blue-50/50 dark:bg-blue-950/20 hover:bg-blue-100/60 dark:hover:bg-blue-900/30 text-left transition flex flex-col justify-between gap-2"
            >
              <div className="flex items-center justify-between w-full">
                <div className="h-7 w-7 rounded-lg bg-blue-600 text-white flex items-center justify-center">
                  <Download className="h-4 w-4" />
                </div>
                <span className="text-[10px] font-bold text-blue-700 dark:text-blue-300 bg-blue-100 dark:bg-blue-900/60 px-1.5 py-0.5 rounded">.DOC</span>
              </div>
              <div>
                <p className="font-bold text-slate-800 dark:text-slate-100 text-xs">Microsoft Word</p>
                <p className="text-[10px] text-slate-500 mt-0.5">Editable document for offline typing</p>
              </div>
            </button>

            <button
              onClick={handlePrintPdf}
              className="p-3.5 rounded-xl border border-emerald-200 dark:border-emerald-900/40 bg-emerald-50/50 dark:bg-emerald-950/20 hover:bg-emerald-100/60 dark:hover:bg-emerald-900/30 text-left transition flex flex-col justify-between gap-2"
            >
              <div className="flex items-center justify-between w-full">
                <div className="h-7 w-7 rounded-lg bg-emerald-600 text-white flex items-center justify-center">
                  <Printer className="h-4 w-4" />
                </div>
                <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-900/60 px-1.5 py-0.5 rounded">A4 PDF</span>
              </div>
              <div>
                <p className="font-bold text-slate-800 dark:text-slate-100 text-xs">Print / Save as PDF</p>
                <p className="text-[10px] text-slate-500 mt-0.5">Formatted for standard paper</p>
              </div>
            </button>
          </div>
        </div>

        <DialogFooter className="pt-2">
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}