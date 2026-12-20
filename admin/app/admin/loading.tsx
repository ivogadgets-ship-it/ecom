export default function AdminLoading() {
  return (
    <div className="mx-auto max-w-7xl animate-pulse space-y-4 sm:space-y-6 lg:space-y-8" role="status" aria-label="Loading">
      <div className="space-y-2 pt-1">
        <div className="h-4 w-32 rounded bg-gray-200" />
        <div className="h-7 w-48 rounded-lg bg-gray-200" />
      </div>

      <div className="flex gap-2 overflow-hidden">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div key={idx} className="h-11 w-28 shrink-0 rounded-full bg-gray-200" />
        ))}
      </div>

      <div className="h-36 rounded-3xl bg-gray-300" />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-6">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div key={idx} className="space-y-3 rounded-2xl border border-gray-100 bg-white p-4 sm:p-5 lg:p-6">
            <div className="h-3.5 w-20 rounded bg-gray-200" />
            <div className="h-7 w-24 rounded bg-gray-200" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:gap-6 xl:grid-cols-3 xl:gap-8">
        <div className="h-64 rounded-2xl border border-gray-100 bg-white xl:col-span-2 sm:h-80" />
        <div className="space-y-4 rounded-2xl border border-gray-100 bg-white p-4 sm:p-6">
          <div className="h-5 w-32 rounded bg-gray-200" />
          {Array.from({ length: 5 }).map((_, idx) => (
            <div key={idx} className="flex items-center gap-3">
              <div className="h-10 w-10 shrink-0 rounded-full bg-gray-200" />
              <div className="flex-1 space-y-1.5">
                <div className="h-3.5 w-3/4 rounded bg-gray-200" />
                <div className="h-3 w-1/2 rounded bg-gray-100" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
