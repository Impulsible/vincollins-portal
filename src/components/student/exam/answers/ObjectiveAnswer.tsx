'use client'

import 'katex/dist/katex.min.css'
import { cn } from '@/lib/utils'
import { MathText } from '@/components/shared/QuestionContent'

interface ObjectiveAnswerProps {
  options: string[]
  selectedValue: string
  onChange: (value: string) => void
}

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']

/**
 * Strips redundant leading option letters like "A. ", "A) ", "(A) ", "A: "
 * so the option button doesn't show duplicate indicators: "[ A ]  A. 45 m/s"
 */
function stripOptionPrefix(text: string): string {
  if (!text) return ''
  const trimmed = text.trim()
  if (trimmed.length <= 2 || /^[A-Ha-h]\s*[\=\<\>\in\cup\cap]/.test(trimmed)) {
    return trimmed
  }
  const match = trimmed.match(/^(?:[A-Ha-h]\s*[\.\)\:\-]\s*|\([A-Ha-h]\)\s*)(.*)$/)
  if (match && match[1].trim().length > 0) {
    return match[1].trim()
  }
  return trimmed
}

export function ObjectiveAnswer({
  options = [],
  selectedValue,
  onChange,
}: ObjectiveAnswerProps) {
  const validOptions = (options || []).filter(
    (opt) => opt !== null && opt !== undefined && String(opt).trim() !== ''
  )

  if (validOptions.length === 0) {
    return (
      <div className="p-4 text-xs text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/30 rounded-2xl border border-amber-200 dark:border-amber-900/40">
        No options available for this question.
      </div>
    )
  }

  return (
    <div className="space-y-2.5">
      {validOptions.map((opt, idx) => {
        const optionStr = String(opt).trim()
        const displayOptionText = stripOptionPrefix(optionStr)
        const letter = LETTERS[idx] || String.fromCharCode(65 + idx)

        // Resilient selection matching (exact, letter "A", stripped text, "A.")
        const isSelected = (() => {
          if (!selectedValue) return false
          const val = String(selectedValue).trim()

          if (val === optionStr) return true
          if (val.toUpperCase() === letter.toUpperCase()) return true

          const cleanVal = stripOptionPrefix(val).toLowerCase()
          const cleanOpt = displayOptionText.toLowerCase()
          if (cleanVal && cleanOpt && cleanVal === cleanOpt) return true

          if (
            val.toUpperCase() === `${letter}.` ||
            val.toUpperCase() === `${letter})` ||
            val.toUpperCase() === `(${letter})`
          ) {
            return true
          }

          return false
        })()

        return (
          <button
            key={idx}
            type="button"
            onClick={() => onChange(optionStr)}
            className={cn(
              'w-full flex items-start sm:items-center gap-3.5 p-3.5 sm:p-4 rounded-2xl border-2 text-left transition-all duration-150 select-none group cursor-pointer active:scale-[0.99]',
              isSelected
                ? 'border-indigo-500 dark:border-indigo-400 bg-gradient-to-br from-indigo-50/90 to-blue-50/50 dark:from-indigo-950/40 dark:to-blue-950/30 shadow-md shadow-indigo-500/10'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-indigo-300 dark:hover:border-indigo-600 hover:bg-indigo-50/30 dark:hover:bg-indigo-950/20'
            )}
          >
            {/* Letter Badge */}
            <div
              className={cn(
                'h-7 w-7 min-w-[28px] rounded-lg flex items-center justify-center text-xs font-bold shrink-0 transition-colors mt-0.5 sm:mt-0',
                isSelected
                  ? 'bg-gradient-to-br from-indigo-500 to-blue-500 text-white shadow-sm'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 group-hover:bg-indigo-100 dark:group-hover:bg-indigo-950/50 group-hover:text-indigo-600 dark:group-hover:text-indigo-400'
              )}
            >
              {letter}
            </div>

            {/* LaTeX-Rendered Choice Text */}
            <div
              className={cn(
                'text-sm leading-relaxed flex-1 min-w-0 pt-0.5 sm:pt-0',
                isSelected
                  ? 'text-indigo-950 dark:text-indigo-200 font-semibold'
                  : 'text-slate-700 dark:text-slate-300 font-medium'
              )}
            >
              <MathText content={displayOptionText} />
            </div>
          </button>
        )
      })}
    </div>
  )
}