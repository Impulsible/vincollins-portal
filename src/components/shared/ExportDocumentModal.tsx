// src/components/shared/ExportDocumentModal.tsx
'use client'

import { useMemo, useState } from 'react'
import {
  Dialog, DialogContent, DialogDescription,
  DialogFooter, DialogHeader, DialogTitle
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Printer, Shuffle, KeyRound } from 'lucide-react'

interface ExportDocumentModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  questions: any[]
  subject: string
  classLevel: string
  term: string
  sessionYear: string
  role: 'student' | 'teacher' | 'admin'
}

const escapeHtml = (value: any): string =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

const shuffleArray = <T,>(arr: T[]): T[] => {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export function ExportDocumentModal({
  open, onOpenChange, questions,
  subject, classLevel, term, sessionYear, role
}: ExportDocumentModalProps) {
  const [paperTitle, setPaperTitle] = useState(
    role === 'student' ? 'Past Questions — Revision Pack' : 'Examination Paper'
  )
  const [includeAnswers, setIncludeAnswers] = useState(role === 'student')
  const [includeExplanations, setIncludeExplanations] = useState(role === 'student')
  const [shuffleQuestions, setShuffleQuestions] = useState(false)

  // Re-shuffle whenever the modal opens or shuffle is toggled
  const printableQuestions = useMemo(
    () => (shuffleQuestions ? shuffleArray(questions) : questions),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [questions, shuffleQuestions, open]
  )

  const handlePrint = () => {
    const printWindow = window.open('', '_blank')
    if (!printWindow) {
      alert('Please allow pop-ups to print your document.')
      return
    }

    const objectiveQs = printableQuestions.filter(q => q.question_type === 'objective')

    const bodyHtml = printableQuestions.map((q, idx) => {
      const marks = q.marks
        ? `[${q.marks} mark${Number(q.marks) === 1 ? '' : 's'}]`
        : ''

      const optionsHtml =
        q.question_type === 'objective' && Array.isArray(q.options)
          ? `<div class="opts">${q.options.map((opt: any, i: number) => {
              const letter = String.fromCharCode(65 + i)
              const text = typeof opt === 'string' ? opt : opt?.text ?? ''
              return `<div><b>${letter}.</b> ${escapeHtml(text)}</div>`
            }).join('')}</div>`
          : ''

      const subsHtml =
        q.question_type === 'theory' && Array.isArray(q.sub_questions)
          ? `<div class="subs">${q.sub_questions.map((sub: any, i: number) => {
              const text = sub?.text ?? sub?.question_text ?? ''
              const subMarks = sub?.marks ? ` <i>[${sub.marks}m]</i>` : ''
              return `<div>(${String.fromCharCode(97 + i)}) ${escapeHtml(text)}${subMarks}</div>`
            }).join('')}</div>`
          : ''

      const imageHtml = q.image_url
        ? `<div class="img"><img src="${escapeHtml(q.image_url)}" alt="question image"/>${
            q.image_caption ? `<div class="cap">${escapeHtml(q.image_caption)}</div>` : ''
          }</div>`
        : ''

      const solutionHtml =
        includeAnswers && (q.correct_answer || (includeExplanations && q.explanation))
          ? `<div class="sol"><b>Answer:</b> ${escapeHtml(q.correct_answer ?? 'See explanation')}${
              includeExplanations && q.explanation ? `<br/><i>${escapeHtml(q.explanation)}</i>` : ''
            }</div>`
          : ''

      return `
        <div class="q">
          <div class="stem"><b>${idx + 1}.</b> ${escapeHtml(q.question_text)} <span class="marks">${marks}</span></div>
          ${imageHtml}${optionsHtml}${subsHtml}${solutionHtml}
        </div>`
    }).join('')

    const answerKeyHtml =
      includeAnswers && objectiveQs.length > 0
        ? `<div class="key"><b>ANSWER KEY (Objective)</b><div>${objectiveQs
            .map(q => {
              const globalIdx = printableQuestions.indexOf(q) + 1
              return `<span>${globalIdx}. ${escapeHtml(q.correct_answer ?? '—')}</span>`
            })
            .join(' ')}</div></div>`
        : ''

    printWindow.document.write(`<!DOCTYPE html>
<html>
<head>
  <title>${escapeHtml(paperTitle)} — ${escapeHtml(subject)}</title>
  <style>
    @page { size: A4; margin: 18mm; }
    body { font-family: Georgia, 'Times New Roman', serif; color:#111; font-size:13px; line-height:1.55; }
    .header { text-align:center; border-bottom:3px double #047857; padding-bottom:10px; margin-bottom:18px; }
    .school { font-size:20px; font-weight:bold; letter-spacing:1px; text-transform:uppercase; color:#047857; }
    .subtitle { font-size:13px; margin-top:4px; font-weight:bold; }
    .meta { display:flex; justify-content:space-between; font-size:12px; margin-top:6px; color:#374151; }
    .q { margin-bottom:16px; page-break-inside:avoid; }
    .stem { font-weight:600; }
    .marks { float:right; color:#6b7280; font-weight:normal; font-size:11px; }
    .opts { display:grid; grid-template-columns:1fr 1fr; gap:3px 18px; margin:5px 0 0 14px; }
    .subs { margin:4px 0 0 16px; }
    .img img { max-width:100%; max-height:300px; object-fit:contain; margin-top:4px; }
    .cap { font-size:10px; color:#6b7280; font-style:italic; }
    .sol { margin-top:5px; background:#f0fdf4; border-left:3px solid #10b981; padding:5px 8px; font-size:11px; }
    .key { margin-top:24px; border-top:1px solid #d1d5db; padding-top:8px; font-size:11px; page-break-before:always; }
    .key span { margin-right:10px; }
    .footer { margin-top:26px; text-align:center; font-size:10px; color:#9ca3af; border-top:1px solid #e5e7eb; padding-top:6px; }
  </style>
</head>
<body>
  <div class="header">
    <div class="school">Vincollins Schools</div>
    <div class="subtitle">${escapeHtml(paperTitle)} — ${escapeHtml(subject)}</div>
    <div class="meta">
      <span><b>Class:</b> ${escapeHtml(classLevel)}</span>
      <span><b>Term:</b> ${escapeHtml(term)}</span>
      <span><b>Session:</b> ${escapeHtml(sessionYear)}</span>
      <span><b>Questions:</b> ${printableQuestions.length}</span>
    </div>
  </div>
  ${bodyHtml}
  ${answerKeyHtml}
  <div class="footer">Generated from the Vincollins Question Bank · ${new Date().toLocaleDateString()}</div>
  <script>window.onload = function(){ window.print(); }</script>
</body>
</html>`)
    printWindow.document.close()
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <Printer className="h-5 w-5 text-emerald-600" /> Export Document & Print
          </DialogTitle>
          <DialogDescription className="text-xs">
            Prepare a clean printable document with {questions.length} question(s) from {subject}.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 py-2 text-xs">
          <div>
            <label className="font-semibold block mb-1">Document Heading Title</label>
            <input
              value={paperTitle}
              onChange={e => setPaperTitle(e.target.value)}
              className="w-full h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
            />
          </div>

          <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800 space-y-2.5 border border-slate-200 dark:border-slate-700">
            <label className="flex items-center justify-between cursor-pointer">
              <span className="flex items-center gap-1.5">
                <KeyRound className="h-3.5 w-3.5 text-emerald-600" /> Include Answer Keys
              </span>
              <input
                type="checkbox"
                checked={includeAnswers}
                onChange={e => setIncludeAnswers(e.target.checked)}
                className="h-4 w-4 rounded text-emerald-600"
              />
            </label>

            {includeAnswers && (
              <label className="flex items-center justify-between cursor-pointer pt-2 border-t border-slate-200 dark:border-slate-700">
                <span>Include Model Solutions & Explanations</span>
                <input
                  type="checkbox"
                  checked={includeExplanations}
                  onChange={e => setIncludeExplanations(e.target.checked)}
                  className="h-4 w-4 rounded text-emerald-600"
                />
              </label>
            )}

            <label className="flex items-center justify-between cursor-pointer pt-2 border-t border-slate-200 dark:border-slate-700">
              <span className="flex items-center gap-1.5">
                <Shuffle className="h-3.5 w-3.5 text-blue-600" /> Shuffle Question Order
              </span>
              <input
                type="checkbox"
                checked={shuffleQuestions}
                onChange={e => setShuffleQuestions(e.target.checked)}
                className="h-4 w-4 rounded text-emerald-600"
              />
            </label>
          </div>

          <p className="text-[11px] text-slate-400 leading-relaxed">
            The print dialog includes a &quot;Save as PDF&quot; option — no extra libraries needed.
          </p>
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)} className="text-xs">
            Cancel
          </Button>
          <Button size="sm" onClick={handlePrint} className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs gap-1.5">
            <Printer className="h-3.5 w-3.5" /> Print / Save as PDF
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}