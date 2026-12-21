import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { MathFormula, MathText } from '../../src/components/MathText';
import { latexToSpokenText, splitTextAndMath, toLatex } from '../../src/math/latex';

describe('LaTeX Math Formatter & Screen-Reader Accessibility', () => {
  it('converts limits, integrals, sigma sums, derivatives, roots, and fractions into LaTeX', () => {
    expect(toLatex('lim (x→2) (x² − 4)/(x − 2)')).toContain('\\lim_{x \\to 2}');
    expect(toLatex('lim (x→3⁺) 2/(x − 3)')).toContain('\\lim_{x \\to 3^{+}}');
    expect(toLatex('∫₀⁴ 3 dx')).toContain('\\int_{0}^{4}');
    expect(toLatex('Σ (k=1 to 4) (2k + 1)')).toContain('\\sum_{k=1}^{4}');
    expect(toLatex('dy/dx')).toBe('\\frac{dy}{dx}');
    expect(toLatex('sqrt(x)')).toBe('\\sqrt{x}');
    expect(toLatex('-1/4')).toBe('-\\frac{1}{4}');
    expect(toLatex('\\frac{1}{2}')).toBe('\\frac{1}{2}');
  });

  it('produces readable screen-reader spoken English with zero raw backslashes', () => {
    const cases = [
      'lim (x→2) f(x)',
      '∫₀⁴ 3x² dx',
      "f'(x) = 2x",
      "f''(x) = 6x - 8",
      'sqrt(x)',
      '-1/4',
      'sin(x)/x',
      'Σ (k=1 to n) a_k',
    ];
    for (const c of cases) {
      const spoken = latexToSpokenText(c);
      expect(spoken.length).toBeGreaterThan(2);
      expect(spoken).not.toContain('\\');
    }
    expect(latexToSpokenText('∫₀⁴ 3x² dx')).toContain('the integral from 0 to 4 of');
    expect(latexToSpokenText("f''(x)")).toContain('f double prime of x');
    expect(latexToSpokenText('lim (x→3⁺) f(x)')).toContain('3 from the right');
  });

  it('keeps currency values and ordinary English slash pairs out of math segmentation', () => {
    const moneySegs = splitTextAndMath('You earn $32,000 per year and save $5,000.');
    expect(moneySegs.every((s) => s.type === 'text')).toBe(true);

    const calcSegs = splitTextAndMath('Evaluate lim (x→2) (x² + 1) and check f′(x).');
    expect(calcSegs.some((s) => s.type === 'math')).toBe(true);
  });

  it('handles full limit fractions, ∫ₐᵇ bounds, and does not swallow trailing English words', () => {
    expect(toLatex('∫ₐᵇ f(x) dx')).toContain('\\int_{a}^{b}');
    expect(latexToSpokenText('∫ₐᵇ f(x) dx')).toContain('the integral from a to b of');

    const proseSegs = splitTextAndMath('Keep writing lim (x→a) until you plug in.');
    expect(proseSegs.some((s) => s.type === 'math' && s.content.includes('until'))).toBe(false);

    const fracSegs = splitTextAndMath('Evaluate lim (x→4) (x² − 16)/(x − 4).');
    const limSeg = fracSegs.find((s) => s.type === 'math');
    expect(limSeg?.content).toBe('lim (x→4) (x² − 16)/(x − 4)');
  });

  it('renders MathFormula and MathText with KaTeX HTML, aria-label, and sr-only spoken text', () => {
    const { container } = render(<MathFormula value="∫₀⁴ 3x² dx" displayMode />);
    expect(container.querySelector('.katex')).not.toBeNull();
    const imgEl = container.querySelector('[role="img"]');
    expect(imgEl).not.toBeNull();
    expect(imgEl?.getAttribute('aria-label')).toContain('the integral from 0 to 4 of');
    expect(container.querySelector('.sr-only')?.textContent).toContain('the integral from 0 to 4 of');

    const mixed = render(<MathText text="Remember that f′(x) measures slope and -1/4 is negative." />);
    expect(mixed.container.querySelectorAll('.katex').length).toBeGreaterThanOrEqual(2);
    expect(mixed.container.querySelectorAll('[role="img"]').length).toBeGreaterThanOrEqual(2);
  });
});
