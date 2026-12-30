import React from 'react';

/** Modern OpenFi brand mark — geometric open-ring Wi-Fi symbol. */
export function OpenFiLogo({ size = 32 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="OpenFi logo"
      className="shrink-0"
    >
      <defs>
        <linearGradient id="ofBg" x1="6" y1="6" x2="58" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1f85ff" />
          <stop offset="100%" stopColor="#0050d8" />
        </linearGradient>
        <linearGradient id="ofRing" x1="16" y1="16" x2="48" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#bfe0ff" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#ofBg)" />
      <path d="M44.7 19.3A18 18 0 1 0 44.7 44.7" stroke="url(#ofRing)" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M38.4 25.6A9 9 0 1 0 38.4 38.4" stroke="#ffffff" strokeWidth="4" strokeLinecap="round" opacity="0.92" />
      <circle cx="32" cy="32" r="4" fill="#ffffff" />
      <circle cx="48.5" cy="32" r="2.8" fill="#63bde3" />
    </svg>
  );
}
