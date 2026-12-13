import React from 'react';

interface BrandLogoProps {
  size?: number;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ size = 20 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
  >
    <rect x="3.5" y="4.5" width="17" height="3" rx="1.5" fill="currentColor" />
    <rect x="3.5" y="10.5" width="12.5" height="3" rx="1.5" fill="currentColor" />
    <path
      d="M5 18.5H12.5L19.5 11.5"
      stroke="currentColor"
      strokeWidth="2.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M16 11.5H19.5V15"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);
