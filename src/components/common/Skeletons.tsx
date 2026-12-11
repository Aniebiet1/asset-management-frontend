import { cn } from "cn";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * Skeletons shaped like the content they stand in for. The rule inside the shell: a region that
 * knows its final layout shows that layout in grey, never a spinner, so nothing jumps when the
 * data lands. (BrandedLoader stays for app boot, where there is no layout yet.)
 */

/** Table-like rows: a square thumbnail, two text lines, a couple of trailing pills. */
export function TableRowsSkeleton({ rows = 6, className }: { rows?: number; className?: string }) {
  return (
    <div className={cn("divide-y divide-border", className)} aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 px-4 py-3">
          <Skeleton className="size-9 shrink-0 rounded-md" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <Skeleton className="h-3.5 w-[min(14rem,45%)]" />
            <Skeleton className="h-3 w-[min(9rem,30%)]" />
          </div>
          <Skeleton className="hidden h-5 w-20 rounded-full sm:block" />
          <Skeleton className="hidden h-5 w-16 rounded-full md:block" />
          <Skeleton className="hidden h-3.5 w-24 lg:block" />
        </div>
      ))}
    </div>
  );
}

/** Stacked phone cards. */
export function CardRowsSkeleton({ rows = 4, className }: { rows?: number; className?: string }) {
  return (
    <div className={cn("space-y-3", className)} aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="rounded-xl bg-card p-4 ring-1 ring-foreground/10">
          <div className="flex items-center gap-3">
            <Skeleton className="size-10 shrink-0 rounded-md" />
            <div className="min-w-0 flex-1 space-y-1.5">
              <Skeleton className="h-3.5 w-3/5" />
              <Skeleton className="h-3 w-2/5" />
            </div>
            <Skeleton className="h-5 w-16 rounded-full" />
          </div>
          <div className="mt-3 flex items-center justify-between">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-5 w-14 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Compact list inside a card: avatar circle plus two lines, as the activity feed renders. */
export function ActivityListSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <ul className="space-y-0.5" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => (
        <li key={i} className="flex items-center gap-3 px-2 py-2.5">
          <Skeleton className="size-9 shrink-0 rounded-full" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <Skeleton className="h-3.5 w-3/4" />
            <Skeleton className="h-3 w-1/2" />
          </div>
          <Skeleton className="h-3 w-10" />
        </li>
      ))}
    </ul>
  );
}

/** The donut and its legend, laid out as DonutChart lays them out. */
export function DonutSkeleton() {
  return (
    <div className="@container" aria-busy="true" aria-label="Loading">
      <div className="flex flex-col items-center gap-5 @[22rem]:flex-row @[22rem]:gap-6">
        <div className="relative size-40 shrink-0">
          <Skeleton className="size-full rounded-full" />
          <div className="absolute inset-[15%] rounded-full bg-card" />
        </div>
        <ul className="grid w-full flex-1 grid-cols-2 gap-x-4 gap-y-3 @[22rem]:grid-cols-1">
          {Array.from({ length: 4 }).map((_, i) => (
            <li key={i} className="flex items-center gap-2">
              <Skeleton className="size-2.5 shrink-0 rounded-full" />
              <Skeleton className="h-3 flex-1" />
              <Skeleton className="h-3 w-6" />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

const BAR_WIDTHS = ["92%", "74%", "58%", "41%", "27%", "18%"];

/** Ranked bars: label line, then the bar. */
export function BarsSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <ul className="space-y-4" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => (
        <li key={i}>
          <div className="mb-1.5 flex items-baseline justify-between gap-3">
            <Skeleton className="h-3 w-28" />
            <Skeleton className="h-3 w-12" />
          </div>
          <Skeleton className="h-2 rounded-full" style={{ width: BAR_WIDTHS[i % BAR_WIDTHS.length] }} />
        </li>
      ))}
    </ul>
  );
}

/** A number-shaped bar for a KPI tile, sized to a 3-digit figure. */
export function StatValueSkeleton({ className }: { className?: string }) {
  return <Skeleton className={cn("my-1 h-7 w-16 rounded-md", className)} aria-label="Loading" />;
}

/** Inline text-line skeleton (a page description that prints a count, a label waiting on data).
 * A span, so it can sit inside a paragraph. */
export function TextLineSkeleton({ className }: { className?: string }) {
  return <span aria-hidden className={cn("inline-block h-3.5 w-40 animate-pulse rounded-md bg-muted align-middle", className)} />;
}

/** Tabbed table rows inside a card: a thinner version for dashboard cards. */
export function CardTableSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="divide-y divide-border" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 py-3">
          <div className="min-w-0 flex-1 space-y-1.5">
            <Skeleton className="h-3.5 w-2/5" />
            <Skeleton className="h-3 w-1/4" />
          </div>
          <Skeleton className="hidden h-3.5 w-24 md:block" />
          <Skeleton className="hidden h-2 w-28 rounded-full md:block" />
          <Skeleton className="h-5 w-16 rounded-full" />
        </div>
      ))}
    </div>
  );
}
