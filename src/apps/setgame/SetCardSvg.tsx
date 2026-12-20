import React from 'react';
import { decodeCard } from './engine';

const COLOR_HEX = {
  teal: '#0d9488',
  coral: '#e11d48',
  purple: '#7c3aed',
} as const;

interface SetCardSvgProps {
  cardId: number;
  selected?: boolean;
  hinted?: boolean;
  compact?: boolean;
  onClick?: () => void;
}

export const SetCardSvg: React.FC<SetCardSvgProps> = ({
  cardId,
  selected = false,
  hinted = false,
  compact = false,
  onClick,
}) => {
  const card = decodeCard(cardId);
  const stroke = COLOR_HEX[card.color];
  const patternId = `stripe-${card.color}-${cardId}`;

  const fill =
    card.shading === 'solid'
      ? stroke
      : card.shading === 'striped'
        ? `url(#${patternId})`
        : 'none';

  const renderShape = (key: number) => {
    if (card.shape === 'oval') {
      return (
        <rect
          key={key}
          x="10"
          y="6"
          width="60"
          height="24"
          rx="12"
          ry="12"
          fill={fill}
          stroke={stroke}
          strokeWidth="3.5"
        />
      );
    }
    if (card.shape === 'diamond') {
      return (
        <polygon
          key={key}
          points="40,4 72,18 40,32 8,18"
          fill={fill}
          stroke={stroke}
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
      );
    }
    // Squiggle
    return (
      <path
        key={key}
        d="M12,24 C8,14 16,6 28,10 C38,13 44,6 56,8 C68,10 72,22 64,26 C54,32 44,24 34,27 C24,30 16,30 12,24 Z"
        fill={fill}
        stroke={stroke}
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
    );
  };

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${card.count} ${card.shading} ${card.color} ${card.shape}`}
      aria-pressed={selected}
      className={`group w-full rounded-xl bg-white border-2 transition flex flex-col items-center justify-center cursor-pointer ${
        compact ? 'py-2 px-2 min-h-[76px]' : 'py-3 px-2 min-h-[112px]'
      } ${
        selected
          ? 'border-indigo-600 ring-2 ring-indigo-300 shadow-md -translate-y-0.5 bg-indigo-50/40'
          : hinted
            ? 'border-amber-400 ring-2 ring-amber-200 bg-amber-50/30'
            : 'border-slate-200 hover:border-slate-400 shadow-xs'
      }`}
    >
      <svg
        viewBox="0 0 80 36"
        className={`w-full max-w-[92px] ${compact ? 'h-5 my-0.5' : 'h-7 my-0.5'} overflow-visible`}
      >
        <defs>
          <pattern id={patternId} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="6" stroke={stroke} strokeWidth="2.8" />
          </pattern>
        </defs>
      </svg>
      <div className="flex flex-col items-center justify-center w-full -mt-6">
        {Array.from({ length: card.count }, (_, idx) => (
          <svg
            key={idx}
            viewBox="0 0 80 36"
            className={`w-full ${compact ? 'max-w-[74px] h-5' : 'max-w-[92px] h-7'}`}
          >
            {renderShape(idx)}
          </svg>
        ))}
      </div>
    </button>
  );
};
