// src/components/shared/QuestionContent.tsx
'use client';

import React, { useMemo, useState } from 'react';
import katex from 'katex';
import { Eye, X } from 'lucide-react';

interface QuestionContentProps {
  text: string;
  imageUrl?: string | null;
  imageCaption?: string | null;
  className?: string;
}

/**
 * Pre-processes text pasted from AI to normalize delimiters and environments
 */
function cleanAiLatex(rawText: string): string {
  if (!rawText) return '';

  let cleaned = rawText;

  // 1. Strip markdown code fences like ```latex or ```math
  cleaned = cleaned.replace(/```(?:latex|math|tex)?\s*([\s\S]*?)\s*```/gi, (_, code) => {
    const trimmed = code.trim();
    return trimmed.startsWith('$') ? trimmed : `$$\n${trimmed}\n$$`;
  });

  // 2. Wrap standalone LaTeX environments (\begin{cases}, \begin{matrix}, \begin{aligned}, etc.) in $$ if not already wrapped
  const envRegex = /(?<!\$|\\\[)(\\begin\{(?:matrix|pmatrix|bmatrix|vmatrix|Vmatrix|cases|aligned|gathered|array|equation\*?)\}[\s\S]*?\\end\{(?:matrix|pmatrix|bmatrix|vmatrix|Vmatrix|cases|aligned|gathered|array|equation\*?)\})(?!\$|\\\])/g;
  cleaned = cleaned.replace(envRegex, '$$\n$1\n$$');

  return cleaned;
}

/**
 * Component to safely parse and render text with LaTeX formulas
 */
export const MathText: React.FC<{ content: string; className?: string }> = ({
  content,
  className = '',
}) => {
  const renderedContent = useMemo(() => {
    if (!content) return null;

    const normalizedText = cleanAiLatex(content);

    // Regex matching:
    // 1. $$ ... $$ (Display block)
    // 2. $ ... $   (Inline)
    // 3. \[ ... \] (Display block)
    // 4. \( ... \) (Inline)
    const mathRegex = /(\$\$[\s\S]*?\$\$|\$[^\$\n]+?\$|\\\[[\s\S]*?\\\]|\\\([\s\S]*?\\\))/g;

    const parts = normalizedText.split(mathRegex);

    return parts.map((part, index) => {
      if (!part) return null;

      // Double-dollar block: $$ ... $$
      if (part.startsWith('$$') && part.endsWith('$$')) {
        const math = part.slice(2, -2).trim();
        try {
          const html = katex.renderToString(math, {
            displayMode: true,
            throwOnError: false,
            output: 'htmlAndMathml',
          });
          return (
            <span
              key={index}
              className="my-2 block overflow-x-auto overflow-y-hidden py-1 text-center"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          );
        } catch {
          return (
            <code key={index} className="rounded bg-red-500/10 px-1 py-0.5 text-red-400">
              {part}
            </code>
          );
        }
      }

      // Bracket block: \[ ... \]
      if (part.startsWith('\\[') && part.endsWith('\\]')) {
        const math = part.slice(2, -2).trim();
        try {
          const html = katex.renderToString(math, {
            displayMode: true,
            throwOnError: false,
            output: 'htmlAndMathml',
          });
          return (
            <span
              key={index}
              className="my-2 block overflow-x-auto overflow-y-hidden py-1 text-center"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          );
        } catch {
          return (
            <code key={index} className="rounded bg-red-500/10 px-1 py-0.5 text-red-400">
              {part}
            </code>
          );
        }
      }

      // Single-dollar inline: $ ... $
      if (part.startsWith('$') && part.endsWith('$')) {
        const math = part.slice(1, -1).trim();
        try {
          const html = katex.renderToString(math, {
            displayMode: false,
            throwOnError: false,
            output: 'htmlAndMathml',
          });
          return (
            <span
              key={index}
              className="inline-block px-0.5 align-middle"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          );
        } catch {
          return (
            <code key={index} className="rounded bg-red-500/10 px-1 py-0.5 text-red-400">
              {part}
            </code>
          );
        }
      }

      // Parenthesis inline: \( ... \)
      if (part.startsWith('\\(') && part.endsWith('\\)')) {
        const math = part.slice(2, -2).trim();
        try {
          const html = katex.renderToString(math, {
            displayMode: false,
            throwOnError: false,
            output: 'htmlAndMathml',
          });
          return (
            <span
              key={index}
              className="inline-block px-0.5 align-middle"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          );
        } catch {
          return (
            <code key={index} className="rounded bg-red-500/10 px-1 py-0.5 text-red-400">
              {part}
            </code>
          );
        }
      }

      // Regular text (preserves line breaks)
      return (
        <span key={index} className="whitespace-pre-wrap">
          {part}
        </span>
      );
    });
  }, [content]);

  return <span className={className}>{renderedContent}</span>;
};

// Check if text has markdown table
export const hasTable = (text: string): boolean => {
  if (!text) return false;
  return /\|(.+)\|/.test(text) && /\|[-:\s|]+\|/.test(text);
};

// Render markdown tables with math support inside cells
export const MarkdownTable: React.FC<{ content: string }> = ({ content }) => {
  const rows = content.trim().split('\n').filter((row) => row.trim().startsWith('|'));
  if (rows.length < 2) return <MathText content={content} />;

  const headers = rows[0]
    .split('|')
    .slice(1, -1)
    .map((c) => c.trim());
  const dataRows = rows.slice(2).map((row) =>
    row
      .split('|')
      .slice(1, -1)
      .map((c) => c.trim())
  );

  return (
    <div className="my-3 overflow-x-auto rounded-lg border border-border">
      <table className="min-w-full divide-y divide-border text-sm">
        <thead className="bg-muted/50">
          <tr>
            {headers.map((h, i) => (
              <th key={i} className="px-3 py-2 text-left font-semibold text-foreground">
                <MathText content={h} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border bg-background">
          {dataRows.map((row, ri) => (
            <tr key={ri} className="hover:bg-muted/20">
              {row.map((cell, ci) => (
                <td key={ci} className="px-3 py-2 text-foreground">
                  <MathText content={cell} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export const QuestionContent: React.FC<QuestionContentProps> = ({
  text,
  imageUrl,
  imageCaption,
  className = '',
}) => {
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const containsTable = hasTable(text);

  return (
    <div className={`space-y-3 ${className}`}>
      {containsTable ? (
        <div>
          {text.split(/(\|[^\n]+\|\n\|[-:\s|]+\|\n(?:\|[^\n]+\|\n?)*)/g).map((segment, idx) => {
            if (hasTable(segment)) {
              return <MarkdownTable key={idx} content={segment} />;
            }
            return <MathText key={idx} content={segment} />;
          })}
        </div>
      ) : (
        <div className="leading-relaxed">
          <MathText content={text} />
        </div>
      )}

      {imageUrl && (
        <div className="my-2">
          <div
            onClick={() => setLightboxOpen(true)}
            className="group relative inline-block cursor-pointer overflow-hidden rounded-lg border border-border"
          >
            <img
              src={imageUrl}
              alt={imageCaption || 'Question Diagram'}
              className="max-h-64 max-w-full object-contain transition-transform duration-200 group-hover:scale-105"
            />
            <div className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition-opacity group-hover:opacity-100">
              <Eye className="h-6 w-6 text-white" />
            </div>
          </div>
          {imageCaption && (
            <p className="mt-1 text-xs italic text-muted-foreground">
              <MathText content={imageCaption} />
            </p>
          )}
        </div>
      )}

      {lightboxOpen && imageUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setLightboxOpen(false)}
        >
          <div className="relative max-h-[90vh] max-w-[90vw]" onClick={(e) => e.stopPropagation()}>
            <button
              onClick={() => setLightboxOpen(false)}
              className="absolute -right-3 -top-3 rounded-full bg-red-600 p-1 text-white shadow-lg transition-transform hover:scale-110"
              aria-label="Close"
            >
              <X className="h-5 w-5" />
            </button>
            <img
              src={imageUrl}
              alt={imageCaption || 'Diagram Fullscreen'}
              className="max-h-[85vh] max-w-full rounded-lg object-contain shadow-2xl"
            />
            {imageCaption && (
              <p className="mt-2 text-center text-sm text-white/90">
                <MathText content={imageCaption} />
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default QuestionContent;