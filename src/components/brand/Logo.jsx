import { useSystemAsset } from '@/lib/assets';

export const APP_NAME = 'ប្រព័ន្ធគ្រប់គ្រងឱសថ';

// App logo (API / R2 with built-in /logo.png fallback).
export default function Logo({ className = 'h-12 w-12' }) {
  const src = useSystemAsset('APP_LOGO', '/logo.png');
  return <img src={src} alt={APP_NAME} className={`bg-white object-contain ${className}`} />;
}

// App name next to the logo.
export function Wordmark({ className = 'text-2xl' }) {
  return <span className={`font-bold tracking-tight text-[#2E3192] ${className}`}>{APP_NAME}</span>;
}
