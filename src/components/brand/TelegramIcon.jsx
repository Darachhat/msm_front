/** Official Telegram paper-plane logo SVG (colored #229ED9 circle by default, or monochrome when mono=true). */
export default function TelegramIcon({ className = 'h-4 w-4', mono = false }) {
  if (mono) {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
        <path d="M21.93 3.47a1.15 1.15 0 0 0-1.18-.2L2.45 10.35a1.15 1.15 0 0 0 .06 2.15l4.46 1.54 1.72 5.44a1.05 1.05 0 0 0 1.78.41l2.47-2.48 4.4 3.24a1.2 1.2 0 0 0 1.88-.7l3.08-15.2a1.15 1.15 0 0 0-.37-1.28ZM9.6 14.37l-.34 3.36-1.13-3.57 9.9-6.64-8.43 6.85Z" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 240 240" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="tg-brand-grad" x1="0.6667" y1="0.1667" x2="0.4167" y2="0.75">
          <stop offset="0" stopColor="#37AEE2" />
          <stop offset="1" stopColor="#1E96C8" />
        </linearGradient>
      </defs>
      <circle cx="120" cy="120" r="120" fill="url(#tg-brand-grad)" />
      <path
        fill="#FFFFFF"
        d="M54.2 118.4c35-15.2 58.3-25.3 70-30.1 33.3-13.9 40.3-16.3 44.8-16.4 1 0 3.2.2 4.7 1.4 1.2 1 1.5 2.3 1.7 3.3.2 1 .4 3.1.2 4.8-1.8 19-9.6 65.1-13.6 86.4-1.7 9-5 12-8.2 12.3-7 .6-12.3-4.6-19-9-10.6-6.9-16.5-11.2-26.8-18-11.8-7.8-4.2-12.1 2.6-19.1 1.8-1.8 32.5-29.8 33.1-32.3.1-.3.1-1.5-.6-2.1-.7-.6-1.7-.4-2.5-.2-1.1.2-17.9 11.4-50.6 33.5-4.8 3.3-9.1 4.9-13 4.8-4.3-.1-12.5-2.4-18.7-4.4-7.5-2.4-13.5-3.7-13-7.9.3-2.2 3.2-4.4 8.9-6.6Z"
      />
    </svg>
  );
}
