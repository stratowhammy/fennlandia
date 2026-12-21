import React, { useMemo } from 'react';
import katex from 'katex';
import { latexToSpokenText, splitTextAndMath, toLatex } from '../math/latex';

export interface MathFormulaProps {
  value: string;
  displayMode?: boolean;
  spokenText?: string;
  className?: string;
}

/**
 * Renders a mathematical formula in crisp KaTeX LaTeX with a plain-English
 * screen-reader description (`aria-label` + `.sr-only`) and hover tooltip.
 */
export const MathFormula: React.FC<MathFormulaProps> = ({
  value,
  displayMode = false,
  spokenText,
  className = '',
}) => {
  const { html, spoken } = useMemo(() => {
    const latex = toLatex(value);
    const rendered = katex.renderToString(latex, {
      displayMode,
      output: 'html',
      throwOnError: false,
      strict: false,
    });
    const description = spokenText?.trim() || latexToSpokenText(latex);
    return { html: rendered, spoken: description };
  }, [value, displayMode, spokenText]);

  if (displayMode) {
    return (
      <div
        role="img"
        aria-label={spoken}
        title={spoken}
        className={`overflow-x-auto max-w-full ${className}`}
      >
        <span aria-hidden="true" dangerouslySetInnerHTML={{ __html: html }} />
        <span className="sr-only">{spoken}</span>
      </div>
    );
  }

  return (
    <span
      role="img"
      aria-label={spoken}
      title={spoken}
      className={`inline-block align-middle ${className}`}
    >
      <span aria-hidden="true" dangerouslySetInnerHTML={{ __html: html }} />
      <span className="sr-only">{spoken}</span>
    </span>
  );
};

export interface MathTextProps {
  text: string;
  className?: string;
}

/**
 * Renders mixed English prose and inline mathematical notation using KaTeX
 * while preserving natural screen-reader descriptions for every formula.
 */
export const MathText: React.FC<MathTextProps> = ({ text, className = '' }) => {
  const segments = useMemo(() => splitTextAndMath(text), [text]);
  return (
    <span className={className}>
      {segments.map((seg, i) =>
        seg.type === 'math' ? (
          <MathFormula key={i} value={seg.content} className="mx-0.5" />
        ) : (
          <React.Fragment key={i}>{seg.content}</React.Fragment>
        )
      )}
    </span>
  );
};
