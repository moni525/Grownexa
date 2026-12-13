import React from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 'md',
  showTagline = false,
}) => {
  const iconDim = size === 'sm' ? 'h-7 w-7' : size === 'lg' ? 'h-10 w-10' : 'h-8 w-8';
  const textSize =
    size === 'sm' ? 'text-base' : size === 'lg' ? 'text-2xl' : 'text-lg';

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div
        className={`${iconDim} relative flex items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400/20 via-blue-500/20 to-violet-500/25 border border-cyan-400/35 shadow-lg shadow-blue-500/10`}
      >
        <svg viewBox="0 0 32 32" className="h-5 w-5" fill="none">
          <defs>
            <linearGradient id="gn-mark" x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
              <stop stopColor="#22D3EE" />
              <stop offset="0.55" stopColor="#3B82F6" />
              <stop offset="1" stopColor="#8B5CF6" />
            </linearGradient>
          </defs>
          <path
            d="M16 3L27 9.5V22.5L16 29L5 22.5V9.5L16 3Z"
            stroke="url(#gn-mark)"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M16 10V22M10 13.5L16 17L22 13.5"
            stroke="#22D3EE"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="16" cy="17" r="2.2" fill="#F8FAFC" />
        </svg>
      </div>
      <div className="flex flex-col leading-none">
        <span
          className={`${textSize} font-bold tracking-tight text-white`}
          style={{ fontFamily: 'var(--font-display)' }}
        >
          GROW<span className="bg-gradient-to-r from-cyan-400 via-blue-400 to-violet-400 bg-clip-text text-transparent">NEXA</span>
        </span>
        {showTagline && (
          <span className="text-[10px] tracking-wider uppercase text-slate-400 mt-1">
            Intelligence That Empowers Growth
          </span>
        )}
      </div>
    </div>
  );
};
