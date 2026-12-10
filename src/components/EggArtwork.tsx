import React from 'react';
import { CellPattern, EggId } from '../types/game';
import { EGG_MAP } from '../constants/gameData';

interface PatternIconProps {
  pattern: CellPattern;
  className?: string;
}

export const PatternArtwork: React.FC<PatternIconProps> = ({
  pattern,
  className = 'w-14 h-14',
}) => {
  if (pattern === 'lucky-watch') {
    return <LuckyWatchArtwork className={className} />;
  }
  return <EggArtwork eggId={pattern} className={className} />;
};

export const LuckyWatchArtwork: React.FC<{ className?: string }> = ({
  className = 'w-14 h-14',
}) => {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="幸运怀表"
    >
      {/* Top bow ring */}
      <circle cx="32" cy="9" r="5" stroke="#F59E0B" strokeWidth="2.8" fill="none" />
      <rect x="28.5" y="12" width="7" height="5" rx="1.5" fill="#D97706" />
      {/* Watch outer casing */}
      <circle cx="32" cy="37" r="21" fill="#F59E0B" />
      <circle cx="32" cy="37" r="18.5" fill="#FEF3C7" stroke="#B45309" strokeWidth="1.8" />
      {/* Dial markings */}
      <circle cx="32" cy="22" r="1.3" fill="#78350F" />
      <circle cx="47" cy="37" r="1.3" fill="#78350F" />
      <circle cx="32" cy="52" r="1.3" fill="#78350F" />
      <circle cx="17" cy="37" r="1.3" fill="#78350F" />
      {/* Inner decorative ring */}
      <circle
        cx="32"
        cy="37"
        r="12"
        stroke="#D97706"
        strokeWidth="1"
        strokeDasharray="2 2"
      />
      {/* Clock hands */}
      <path
        d="M32 37V26.5M32 37L39.5 41.5"
        stroke="#78350F"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <circle cx="32" cy="37" r="2.4" fill="#B45309" />
      {/* Highlight crescent */}
      <path
        d="M19.5 26.5C22 23 26.5 20.8 31.5 20.5"
        stroke="#FFFFFF"
        strokeWidth="2"
        strokeLinecap="round"
        opacity="0.7"
      />
    </svg>
  );
};

export const EggArtwork: React.FC<{ eggId: EggId; className?: string }> = ({
  eggId,
  className = 'w-14 h-14',
}) => {
  const def = EGG_MAP[eggId];

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label={def.name}
    >
      <defs>
        <linearGradient id={`grad-${eggId}`} x1="16" y1="8" x2="48" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={def.secondaryColor} />
          <stop offset="32%" stopColor={def.primaryColor} />
          <stop offset="100%" stopColor={def.accentColor} />
        </linearGradient>
        <clipPath id={`clip-${eggId}`}>
          <path d="M32 6C20.5 6 12 22.5 12 37.5C12 50 20.8 58 32 58C43.2 58 52 50 52 37.5C52 22.5 43.5 6 32 6Z" />
        </clipPath>
      </defs>

      {/* Egg base body */}
      <path
        d="M32 6C20.5 6 12 22.5 12 37.5C12 50 20.8 58 32 58C43.2 58 52 50 52 37.5C52 22.5 43.5 6 32 6Z"
        fill={`url(#grad-${eggId})`}
      />

      {/* Motif layer clipped inside egg */}
      <g clipPath={`url(#clip-${eggId})`}>
        {eggId === 'golden-crown' && (
          <>
            <path d="M10 47H54V59H10V47Z" fill="#78350F" opacity="0.28" />
            <path
              d="M21 38L23.5 27L28.5 32L32 24L35.5 32L40.5 27L43 38H21Z"
              fill="#FFFBEB"
              stroke="#78350F"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <rect x="21" y="40" width="22" height="3.2" rx="1.5" fill="#FFFBEB" />
          </>
        )}

        {eggId === 'sakura-blossom' && (
          <>
            <path d="M10 46Q32 41 54 46V60H10V46Z" fill="#831843" opacity="0.24" />
            <g transform="translate(32 34)">
              {[0, 72, 144, 216, 288].map((angle) => (
                <ellipse
                  key={angle}
                  cx="0"
                  cy="-7.5"
                  rx="4.2"
                  ry="6.5"
                  fill="#FFF1F2"
                  transform={`rotate(${angle})`}
                />
              ))}
              <circle cx="0" cy="0" r="3.4" fill="#F43F5E" />
            </g>
          </>
        )}

        {eggId === 'ocean-wave' && (
          <>
            <path
              d="M10 31C16 27 22 35 28 31C34 27 40 35 46 31C50 28.5 52 30 54 31V60H10V31Z"
              fill="#ECFEFF"
              opacity="0.35"
            />
            <path
              d="M10 39C16 35 22 43 28 39C34 35 40 43 46 39C50 36.5 52 38 54 39"
              stroke="#FFFFFF"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <path
              d="M10 47C16 43 22 51 28 47C34 43 40 51 46 47C50 44.5 52 46 54 47"
              stroke="#ECFEFF"
              strokeWidth="2.4"
              strokeLinecap="round"
              opacity="0.8"
            />
          </>
        )}

        {eggId === 'emerald-clover' && (
          <>
            <path d="M10 48H54V60H10V48Z" fill="#064E3B" opacity="0.25" />
            <g transform="translate(32 33)">
              <circle cx="-4.8" cy="-4.8" r="5" fill="#ECFDF5" />
              <circle cx="4.8" cy="-4.8" r="5" fill="#ECFDF5" />
              <circle cx="-4.8" cy="4.2" r="5" fill="#ECFDF5" />
              <circle cx="4.8" cy="4.2" r="5" fill="#ECFDF5" />
              <path d="M0 4V14" stroke="#ECFDF5" strokeWidth="2.5" strokeLinecap="round" />
            </g>
          </>
        )}

        {eggId === 'crimson-flame' && (
          <>
            <path d="M10 18H54V22H10V18Z" fill="#FFFFFF" opacity="0.22" />
            <path
              d="M32 21L41 34L32 47L23 34L32 21Z"
              fill="#FFF1F2"
              stroke="#7F1D1D"
              strokeWidth="1.6"
            />
            <path d="M32 26.5L36.8 34L32 41.5L27.2 34L32 26.5Z" fill="#EF4444" />
          </>
        )}

        {eggId === 'indigo-moon' && (
          <>
            <path
              d="M36 22C29.5 22 24.5 27.2 24.5 33.8C24.5 40.4 29.5 45.5 36 45.5C38.6 45.5 41 44.6 42.8 43.1C37.2 42.6 32.8 38.5 32.8 33.5C32.8 28.5 37.2 24.4 42.8 23.9C41 22.7 38.6 22 36 22Z"
              fill="#FEF08A"
            />
            <circle cx="42" cy="29" r="1.8" fill="#FFFFFF" />
            <circle cx="22" cy="24" r="1.5" fill="#E0E7FF" />
            <circle cx="44" cy="40" r="1.4" fill="#E0E7FF" />
          </>
        )}

        {eggId === 'amber-sun' && (
          <>
            <circle cx="32" cy="34" r="7.5" fill="#FFFBEB" />
            {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
              <line
                key={deg}
                x1="32"
                y1="21"
                x2="32"
                y2="24"
                stroke="#FFFBEB"
                strokeWidth="2.4"
                strokeLinecap="round"
                transform={`rotate(${deg} 32 34)`}
              />
            ))}
          </>
        )}

        {eggId === 'violet-gem' && (
          <>
            <polygon
              points="32,20 43,31 39,46 25,46 21,31"
              fill="#FAF5FF"
              stroke="#581C87"
              strokeWidth="1.5"
            />
            <polygon points="32,20 43,31 32,34 21,31" fill="#E9D5FF" />
            <polygon points="32,34 43,31 39,46 32,46" fill="#C084FC" opacity="0.6" />
          </>
        )}

        {eggId === 'pearl-bamboo' && (
          <>
            <rect x="10" y="16" width="44" height="5" fill="#FFFFFF" opacity="0.28" />
            <rect x="10" y="45" width="44" height="5" fill="#FFFFFF" opacity="0.28" />
            <path d="M28 24V44M36 24V44" stroke="#F0FDFA" strokeWidth="3" strokeLinecap="round" />
            <path d="M28 31L22 27M36 36L42 32" stroke="#CCFBF1" strokeWidth="2.4" strokeLinecap="round" />
          </>
        )}
      </g>

      {/* Glossy rim highlight */}
      <path
        d="M21 17C17.5 22 16 28.5 16 34.5"
        stroke="#FFFFFF"
        strokeWidth="2.6"
        strokeLinecap="round"
        opacity="0.55"
      />
      <path
        d="M32 6C20.5 6 12 22.5 12 37.5C12 50 20.8 58 32 58C43.2 58 52 50 52 37.5C52 22.5 43.5 6 32 6Z"
        stroke="#0F172A"
        strokeOpacity="0.2"
        strokeWidth="1.5"
      />
    </svg>
  );
};

export const ChestArtwork: React.FC<{
  tier: 'blue' | 'purple' | 'gold';
  className?: string;
}> = ({ tier, className = 'w-8 h-8' }) => {
  const palette = {
    blue: {
      body: '#2563EB',
      lid: '#3B82F6',
      trim: '#DBEAFE',
      dark: '#1E3A8A',
      gem: '#60A5FA',
    },
    purple: {
      body: '#7C3AED',
      lid: '#8B5CF6',
      trim: '#EDE9FE',
      dark: '#4C1D95',
      gem: '#C084FC',
    },
    gold: {
      body: '#D97706',
      lid: '#F59E0B',
      trim: '#FEF3C7',
      dark: '#78350F',
      gem: '#FDE68A',
    },
  }[tier];

  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
      {/* Lid */}
      <path
        d="M8 18C8 12.5 12.5 9 18 9H30C35.5 9 40 12.5 40 18V22H8V18Z"
        fill={palette.lid}
        stroke={palette.dark}
        strokeWidth="2"
      />
      {/* Body */}
      <rect
        x="8"
        y="22"
        width="32"
        height="17"
        rx="3"
        fill={palette.body}
        stroke={palette.dark}
        strokeWidth="2"
      />
      {/* Straps */}
      <rect x="13" y="9.5" width="4" height="29" fill={palette.trim} opacity="0.9" />
      <rect x="31" y="9.5" width="4" height="29" fill={palette.trim} opacity="0.9" />
      {/* Lock plate */}
      <rect
        x="20"
        y="19"
        width="8"
        height="9"
        rx="2"
        fill={palette.trim}
        stroke={palette.dark}
        strokeWidth="1.6"
      />
      <circle cx="24" cy="23.5" r="2" fill={palette.gem} />
    </svg>
  );
};

export const EggCoinArtwork: React.FC<{ className?: string }> = ({
  className = 'w-8 h-8',
}) => {
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
      {/* Scalloped gold coin rim */}
      <path
        d="M24 3C26.7 3 28.4 4.8 30.8 5.5C33.3 6.2 35.6 5.4 37.8 7.1C40 8.8 39.8 11.3 41.3 13.4C42.8 15.5 45 16.5 45 19.2C45 21.8 43.3 23.8 43.3 26.3C43.3 28.8 45 30.8 44.3 33.4C43.6 36 41.2 36.4 39.5 38.4C37.8 40.4 37.7 42.8 35.1 43.8C32.5 44.8 30.5 43.3 27.9 43.8C25.3 44.3 23.6 46 21 45.2C18.4 44.4 17.3 42.2 14.9 41.1C12.5 40 10.1 40.6 8.3 38.6C6.5 36.6 7.1 34.1 5.8 31.8C4.5 29.5 2.8 28.1 3.1 25.4C3.4 22.7 5.2 21.1 5.3 18.5C5.4 15.9 3.7 13.9 4.7 11.4C5.7 8.9 8.2 8.7 10.1 7C12 5.3 12.4 3.1 15 2.7C17.6 2.3 19.3 4 21.8 3.6C22.6 3.4 23.3 3 24 3Z"
        fill="#F59E0B"
        stroke="#92400E"
        strokeWidth="2"
      />
      <circle cx="24" cy="24" r="16" fill="#FDE047" stroke="#D97706" strokeWidth="1.6" />
      <circle cx="24" cy="24" r="13" fill="#B91C1C" stroke="#7F1D1D" strokeWidth="1.4" />
      {/* Mini golden egg inside coin */}
      <path
        d="M24 14.5C19.8 14.5 17 20.5 17 25.5C17 30 20 33 24 33C28 33 31 30 31 25.5C31 20.5 28.2 14.5 24 14.5Z"
        fill="#FACC15"
        stroke="#92400E"
        strokeWidth="1.2"
      />
      <path
        d="M24 19.2L25.1 21.9L28 22.1L25.7 23.9L26.5 26.8L24 25.1L21.5 26.8L22.3 23.9L20 22.1L22.9 21.9L24 19.2Z"
        fill="#FEF9C3"
      />
      {/* Rim shine */}
      <path
        d="M14 14C16.5 11.2 20 9.8 23.5 9.8"
        stroke="#FEF9C3"
        strokeWidth="2"
        strokeLinecap="round"
        opacity="0.85"
      />
    </svg>
  );
};

