import React from 'react';

interface BrandLogoProps {
  size?: number;
  showText?: boolean;
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 34,
  showText = false,
  className = '',
}) => {
  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 128 128"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0 drop-shadow-sm"
      >
        <defs>
          <linearGradient id="vela-logo-bg" x1="0" y1="0" x2="128" y2="128" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1E3A8A" />
            <stop offset="100%" stopColor="#0F172A" />
          </linearGradient>
          <linearGradient id="vela-logo-sail" x1="36" y1="24" x2="94" y2="100" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#5EEAD4" />
            <stop offset="100%" stopColor="#14B8A6" />
          </linearGradient>
        </defs>
        <rect width="128" height="128" rx="30" fill="url(#vela-logo-bg)" />
        <path d="M36 92L64 24L92 92C78 82 50 82 36 92Z" fill="url(#vela-logo-sail)" />
        <path d="M64 24L96 86C85 77 73 73 64 73V24Z" fill="#FFFFFF" fillOpacity="0.22" />
        <path d="M32 100C49 91 79 91 96 100" stroke="#5EEAD4" strokeWidth="6" strokeLinecap="round" />
      </svg>
      {showText && (
        <div className="flex flex-col leading-none">
          <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
            Vela
          </span>
          <span className="text-[10px] font-medium uppercase tracking-widest text-[#14B8A6]">
            Super-App
          </span>
        </div>
      )}
    </div>
  );
};

export default BrandLogo;
