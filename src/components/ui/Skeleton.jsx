/** Base animated skeleton bar. Respects dark mode & prefers-reduced-motion. */
export function Skeleton({ className = '', style }) {
  return <div aria-hidden="true" style={style} className={`skeleton-shimmer rounded-md bg-slate-200/80 dark:bg-slate-700/70 ${className}`} />;
}

/** Full-screen login skeleton when booting on /login without an active session. */
export function LoginSkeleton() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#E9EFF6] p-4 dark:bg-slate-950">
      <div className="w-full max-w-[420px] rounded-2xl bg-white p-6 shadow-xl dark:bg-slate-900">
        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Skeleton className="h-11 w-11 rounded-xl" />
            <div className="space-y-2">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-3 w-24" />
            </div>
          </div>
          <Skeleton className="h-7 w-9 rounded-lg" />
        </div>
        <div className="space-y-4">
          <Skeleton className="h-11 w-full rounded-xl" />
          <Skeleton className="h-11 w-full rounded-xl" />
          <div className="flex justify-end">
            <Skeleton className="h-3.5 w-28" />
          </div>
          <Skeleton className="h-11 w-full rounded-xl" />
        </div>
        <div className="mt-6 grid grid-cols-3 gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
          <Skeleton className="mx-auto h-4 w-20" />
          <Skeleton className="mx-auto h-4 w-20" />
          <Skeleton className="mx-auto h-4 w-20" />
        </div>
      </div>
    </div>
  );
}

/** Full-screen app shell skeleton during initial session refresh & reference load. */
export function AppShellSkeleton() {
  return (
    <div className="flex h-screen overflow-hidden bg-[#E9EFF6] dark:bg-slate-950">
      {/* Sidebar skeleton */}
      <aside className="hidden w-60 shrink-0 flex-col bg-[#1D2971] p-4 lg:flex">
        <div className="mb-6 flex items-center gap-3 px-1">
          <div className="h-10 w-10 shrink-0 animate-pulse rounded-xl bg-white/15" />
          <div className="flex-1 space-y-2">
            <div className="h-3.5 w-28 animate-pulse rounded bg-white/20" />
            <div className="h-2.5 w-20 animate-pulse rounded bg-white/10" />
          </div>
        </div>
        <div className="space-y-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="flex items-center gap-3 rounded-xl px-3 py-2.5">
              <div className="h-4.5 w-4.5 animate-pulse rounded bg-white/15" />
              <div className="h-3.5 animate-pulse rounded bg-white/15" style={{ width: `${55 + ((i * 17) % 35)}%` }} />
            </div>
          ))}
        </div>
      </aside>

      {/* Main area skeleton */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4 dark:border-slate-800 dark:bg-slate-900">
          <Skeleton className="h-4 w-56" />
          <div className="flex items-center gap-3">
            <Skeleton className="h-8 w-8 rounded-full" />
            <Skeleton className="h-8 w-8 rounded-full" />
            <Skeleton className="h-6 w-8 rounded" />
            <Skeleton className="h-8 w-8 rounded-full" />
          </div>
        </header>
        <main className="flex-1 overflow-hidden p-3 lg:p-4">
          <div className="h-full rounded-xl bg-white p-4 lg:p-5 dark:bg-slate-900">
            <PageSkeleton />
          </div>
        </main>
      </div>
    </div>
  );
}

/** Generic page skeleton (header + toolbar + table) for route Suspense fallbacks. */
export function PageSkeleton() {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-2">
          <Skeleton className="h-6 w-44" />
          <Skeleton className="h-3.5 w-64" />
        </div>
        <div className="flex items-center gap-2">
          <Skeleton className="h-9 w-28 rounded-lg" />
          <Skeleton className="h-9 w-32 rounded-lg" />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2.5">
        <Skeleton className="h-9 w-60 rounded-lg" />
        <Skeleton className="h-9 w-36 rounded-lg" />
        <Skeleton className="h-9 w-32 rounded-lg" />
      </div>
      <TableSkeleton rows={7} cols={6} />
    </div>
  );
}

/** Reusable table skeleton matching `.card` + `.table` layout. */
export function TableSkeleton({ rows = 6, cols = 6, className = '' }) {
  return (
    <div className={`card overflow-hidden ${className}`}>
      <div className="border-b border-slate-200 bg-slate-50/80 px-4 py-3 dark:border-slate-800 dark:bg-slate-800/40">
        <div className="grid gap-4" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
          {Array.from({ length: cols }).map((_, c) => (
            <Skeleton key={c} className="h-3.5 w-3/4" />
          ))}
        </div>
      </div>
      <div className="divide-y divide-slate-100 dark:divide-slate-800">
        {Array.from({ length: rows }).map((_, r) => (
          <div
            key={r}
            className="grid items-center gap-4 px-4 py-3.5"
            style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: cols }).map((_, c) => (
              <Skeleton
                key={c}
                className="h-3.5"
                style={{ width: `${c === 0 ? 45 : 55 + (((r + 1) * (c + 2) * 13) % 40)}%` }}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Dashboard skeleton: header + 6 KPI cards + 2 chart cards + 3 bottom list cards. */
export function DashboardSkeleton() {
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-2">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-3.5 w-52" />
        </div>
        <div className="flex items-center gap-2">
          <Skeleton className="h-9 w-28 rounded-lg" />
          <Skeleton className="h-9 w-28 rounded-lg" />
          <Skeleton className="h-9 w-32 rounded-lg" />
        </div>
      </div>

      {/* 6 KPI stat cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="card p-4">
            <div className="flex items-center gap-2.5">
              <Skeleton className="h-9 w-9 shrink-0 rounded-xl" />
              <Skeleton className="h-3.5 w-20" />
            </div>
            <Skeleton className="mt-3 h-7 w-16" />
            <Skeleton className="mt-2 h-3 w-24" />
          </div>
        ))}
      </div>

      {/* 2 Chart cards */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="card p-4 lg:col-span-2">
          <Skeleton className="mb-4 h-4 w-48" />
          <div className="flex h-52 items-end gap-2 pt-4">
            {Array.from({ length: 14 }).map((_, i) => (
              <Skeleton key={i} className="flex-1 rounded-t-md" style={{ height: `${25 + ((i * 29) % 70)}%` }} />
            ))}
          </div>
        </div>
        <div className="card p-4">
          <Skeleton className="mb-4 h-4 w-36" />
          <div className="space-y-4 pt-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="space-y-1.5">
                <div className="flex justify-between">
                  <Skeleton className="h-3 w-24" />
                  <Skeleton className="h-3 w-10" />
                </div>
                <Skeleton className="h-3 w-full rounded-full" />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 3 Bottom summary cards */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="card p-4">
            <Skeleton className="mb-3 h-4 w-40" />
            <div className="space-y-3">
              {Array.from({ length: 4 }).map((_, r) => (
                <div key={r} className="flex items-center justify-between gap-3">
                  <Skeleton className="h-3.5 w-36" />
                  <Skeleton className="h-3.5 w-12" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Printed A4 report sheet skeleton. */
export function ReportSheetSkeleton({ rows = 8, cols = 7 }) {
  return (
    <div className="card mx-auto max-w-full p-6">
      <div className="mb-6 flex flex-col items-center space-y-2">
        <Skeleton className="h-4 w-48" />
        <Skeleton className="h-3.5 w-56" />
        <Skeleton className="mt-2 h-5 w-72" />
        <Skeleton className="h-3.5 w-44" />
      </div>
      <TableSkeleton rows={rows} cols={cols} className="shadow-none" />
    </div>
  );
}

/** Detail drawer / form card skeleton. */
export function DetailSkeleton({ rows = 5 }) {
  return (
    <div className="space-y-4">
      <div className="card space-y-3 p-4">
        <div className="flex items-center justify-between">
          <Skeleton className="h-5 w-44" />
          <Skeleton className="h-7 w-20 rounded-lg" />
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="space-y-1.5">
              <Skeleton className="h-3 w-16" />
              <Skeleton className="h-4 w-28" />
            </div>
          ))}
        </div>
      </div>
      <div className="card divide-y divide-slate-100 dark:divide-slate-800">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="flex items-center justify-between gap-4 px-4 py-3">
            <div className="space-y-1.5">
              <Skeleton className="h-3.5 w-40" />
              <Skeleton className="h-3 w-28" />
            </div>
            <Skeleton className="h-3.5 w-16" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Card grid skeleton (e.g. System Assets / media cards). */
export function CardGridSkeleton({ count = 3 }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <Skeleton className="h-36 w-full rounded-none" />
          <div className="space-y-2.5 p-3">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-3 w-24" />
            <Skeleton className="mt-2 h-8 w-full rounded-lg" />
          </div>
        </div>
      ))}
    </div>
  );
}
