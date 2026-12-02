// src/components/shared/MathText.tsx
'use client';

import React, { useMemo } from 'react';
import katex from 'katex';

interface MathTextProps {
  content?: string;
  className?: string;
}

export function MathText({ content = '', className = '' }: MathTextProps) {
  const renderedElements = useMemo(() => {
    if (!content) return null;

    // Splits text by:
    // 1. Block math: $$ ... $$ or \[ ... \]
    // 2. Inline math: $ ... $ or \( ... \)
    const mathRegex = /(\$\$[\s\S]*?\$\$|\$[^\$\n]+?\$|\\\[[\s\S]*?\\\]|\\\([\s\S]*?\\\))/g;
    const parts = content.split(mathRegex);

    return parts.map((part, index) => {
      if (!part) return null;

      const isBlockMath =
        (part.startsWith('$$') && part.endsWith('$$')) ||
        (part.startsWith('\\[') && part.endsWith('\\]'));

      const isInlineMath =
        (part.startsWith('$') && part.endsWith('$')) ||
        (part.startsWith('\\(') && part.endsWith('\\)'));

      if (isBlockMath || isInlineMath) {
        let formula = '';
        if (isBlockMath) {
          formula = part.startsWith('$$') ? part.slice(2, -2) : part.slice(2, -2);
        } else {
          formula = part.startsWith('$') ? part.slice(1, -1) : part.slice(2, -2);
        }

        try {
          const html = katex.renderToString(formula.trim(), {
            displayMode: isBlockMath,
            throwOnError: false,
            output: 'htmlAndMathml',
          });

          return (
            <span
              key={index}
              className={
                isBlockMath
                  ? 'block my-2 overflow-x-auto py-1 text-center font-normal'
                  : 'inline-block px-0.5 align-baseline font-normal'
              }
              dangerouslySetInnerHTML={{ __html: html }}
            />
          );
        } catch {
          return (
            <code key={index} className="text-amber-600 bg-amber-50 px-1 rounded text-xs">
              {part}
            </code>
          );
        }
      }

      return (
        <span key={index} className="whitespace-pre-wrap">
          {part}
        </span>
      );
    });
  }, [content]);

  return <div className={`inline-block leading-relaxed ${className}`}>{renderedElements}</div>;
}