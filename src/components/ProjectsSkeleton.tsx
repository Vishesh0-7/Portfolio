const CARD_COUNT = 6;
const TAG_WIDTHS = ["w-20", "w-24", "w-16", "w-28", "w-20", "w-24"];

// Not bg-gray-*/bg-white: ThemeSlider repaints those to the page background,
// which would make the bars invisible.
const bar = "bg-slate-500/25";

function ProjectCardSkeleton() {
  return (
    <div className="h-full overflow-hidden rounded-3xl border border-gray-200/80 dark:border-gray-800 bg-white/95 dark:bg-gray-950/90 shadow-sm">
      <div className="border-b border-gray-200/70 dark:border-gray-800 px-6 py-5 bg-gradient-to-br from-gray-50 to-white dark:from-gray-900 dark:to-gray-950">
        <div className="mb-4 flex items-start justify-between gap-4">
          <div className="flex-1">
            <div className={`mb-3 h-6 w-16 rounded-full ${bar}`} />
            <div className={`h-6 w-3/4 rounded ${bar}`} />
          </div>
          <div className={`h-11 w-11 shrink-0 rounded-full ${bar}`} />
        </div>
        <div className="space-y-3">
          <div className={`h-3.5 w-full rounded ${bar}`} />
          <div className={`h-3.5 w-full rounded ${bar}`} />
          <div className={`h-3.5 w-full rounded ${bar}`} />
          <div className={`h-3.5 w-full rounded ${bar}`} />
          <div className={`h-3.5 w-full rounded ${bar}`} />
          <div className={`h-3.5 w-2/3 rounded ${bar}`} />
        </div>
      </div>
      <div className="space-y-5 px-6 py-5">
        <div className="flex items-center justify-between">
          <div className={`h-4 w-28 rounded ${bar}`} />
          <div className={`h-4 w-16 rounded ${bar}`} />
        </div>
        <div className="flex flex-wrap gap-2">
          <div className={`h-7 w-20 rounded-full ${bar}`} />
          <div className={`h-7 w-24 rounded-full ${bar}`} />
          <div className={`h-7 w-16 rounded-full ${bar}`} />
        </div>
        <div className="flex items-center justify-between pt-2">
          <div className={`h-4 w-16 rounded ${bar}`} />
          <div className={`h-4 w-20 rounded ${bar}`} />
        </div>
      </div>
    </div>
  );
}

/**
 * Placeholder for the tag filters and project grid while projects load.
 * Mirrors the ProjectCard layout so the page barely shifts when data arrives.
 */
export function ProjectsSkeleton() {
  return (
    <div role="status">
      <span className="sr-only">Loading GitHub repositories...</span>
      <div aria-hidden="true" className="animate-pulse motion-reduce:animate-none">
        <div className="mb-8 flex flex-wrap justify-center gap-3">
          {TAG_WIDTHS.map((width, index) => (
            <div key={index} className={`h-9 rounded-full ${width} ${bar}`} />
          ))}
        </div>
        <div className={`mx-auto mb-6 h-5 w-48 rounded ${bar}`} />
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-8">
          {Array.from({ length: CARD_COUNT }, (_, index) => (
            <ProjectCardSkeleton key={index} />
          ))}
        </div>
      </div>
    </div>
  );
}
