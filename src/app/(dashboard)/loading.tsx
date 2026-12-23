export default function Loading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Cargando">
      {/* Header skeleton */}
      <div className="flex items-center justify-between gap-4">
        <div className="space-y-2.5 min-w-0 flex-1">
          <div className="h-8 w-44 sm:w-56 rounded-xl skeleton-shimmer" />
          <div className="h-4 w-56 sm:w-72 rounded-lg skeleton-shimmer" />
        </div>
        <div className="h-10 w-10 sm:w-36 rounded-xl skeleton-shimmer shrink-0" />
      </div>

      {/* KPI cards skeleton */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="bg-white border border-slate-200/75 rounded-2xl p-4 sm:p-5 space-y-4 shadow-2xs"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="h-3 w-20 rounded-md skeleton-shimmer" />
              <div className="w-8 h-8 rounded-xl skeleton-shimmer shrink-0" />
            </div>
            <div className="space-y-2">
              <div className="h-7 w-14 rounded-lg skeleton-shimmer" />
              <div className="h-3 w-24 rounded-md skeleton-shimmer" />
            </div>
          </div>
        ))}
      </div>

      {/* Search / filter bar skeleton */}
      <div className="bg-white border border-slate-200/75 rounded-2xl p-2.5 flex flex-col sm:flex-row gap-2.5 shadow-2xs">
        <div className="h-10 flex-1 rounded-xl skeleton-shimmer" />
        <div className="h-10 w-full sm:w-44 rounded-xl skeleton-shimmer shrink-0" />
      </div>

      {/* List rows skeleton */}
      <div className="space-y-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="bg-white border border-slate-200/75 rounded-2xl p-4 flex items-center gap-3.5 shadow-2xs"
          >
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl skeleton-shimmer shrink-0" />
            <div className="flex-1 min-w-0 space-y-2">
              <div className="h-4 w-2/5 min-w-[120px] rounded-md skeleton-shimmer" />
              <div className="h-3 w-3/5 min-w-[160px] rounded-md skeleton-shimmer" />
            </div>
            <div className="hidden sm:block h-7 w-24 rounded-full skeleton-shimmer shrink-0" />
          </div>
        ))}
      </div>
    </div>
  );
}
