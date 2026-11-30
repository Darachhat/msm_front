export const APP_NAME = 'ប្រព័ន្ធគ្រប់គ្រងឱសថ - SICU';

// App logo (public/logo.jpg).
export default function Logo({ className = 'h-12 w-12' }) {
  return <img src="/logo.jpg" alt={APP_NAME} className={`bg-white object-contain ${className}`} />;
}

// App name next to the logo.
export function Wordmark({ className = 'text-2xl' }) {
  return <span className={`font-bold tracking-tight text-[#2E3192] ${className}`}>{APP_NAME}</span>;
}
