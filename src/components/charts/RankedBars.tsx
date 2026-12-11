import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { cn } from "cn";
import { barGrow } from "@/lib/motion";

export interface RankedBarDatum {
  key: string;
  label: string;
  value: number;
}

interface RankedBarsProps {
  data: RankedBarDatum[];
  /** Rows past this fold into a single "Other" row rather than getting their own bar. */
  maxRows?: number;
  emptyText?: string;
  /** When given, each named row links to the list filtered to it (the "Other" row never does). */
  rowHref?: (key: string) => string;
}

/**
 * Horizontal bars ranked largest first, drawn as plain HTML: the category name sits above its bar,
 * so long names never collide with an axis and the layout is identical on a phone. Single series,
 * so every bar is the series color and the value is printed at the end of the row. Bars grow to
 * their length once, when the card first draws.
 */
export function RankedBars({ data, maxRows = 6, emptyText = "Nothing to show yet.", rowHref }: RankedBarsProps) {
  const sorted = [...data].filter((d) => d.value > 0).sort((a, b) => b.value - a.value);
  if (sorted.length === 0) return <p className="py-8 text-center text-sm text-muted-foreground">{emptyText}</p>;

  const rows =
    sorted.length > maxRows
      ? [
          ...sorted.slice(0, maxRows - 1),
          {
            key: "__other",
            label: `Other (${sorted.length - maxRows + 1})`,
            value: sorted.slice(maxRows - 1).reduce((sum, d) => sum + d.value, 0),
          },
        ]
      : sorted;
  const total = sorted.reduce((sum, d) => sum + d.value, 0);
  const max = Math.max(...rows.map((r) => r.value));

  return (
    <ul className="-mx-2 space-y-1">
      {rows.map((row, index) => {
        const share = Math.round((row.value / total) * 100);
        const isOther = row.key === "__other";
        const href = !isOther && rowHref ? rowHref(row.key) : null;
        const body = (
          <>
            <div className="mb-1.5 flex items-baseline justify-between gap-3 text-[13px]">
              <span className={cn("truncate font-medium text-foreground", href && "group-hover:underline")}>{row.label}</span>
              <span className="shrink-0 text-muted-foreground tabular-nums">
                <span className="font-semibold text-foreground">{row.value.toLocaleString()}</span>
                <span className="ml-1.5 text-xs">{share}%</span>
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-muted">
              <motion.div
                className={isOther ? "h-full rounded-full bg-muted-foreground/40" : "h-full rounded-full bg-(--viz-series)"}
                initial={{ width: 0 }}
                animate={{ width: `${Math.max(2, (row.value / max) * 100)}%` }}
                transition={{ ...barGrow, delay: index * 0.04 }}
              />
            </div>
          </>
        );
        const rowClass = "group block rounded-lg px-2 py-1.5";
        return (
          <li key={row.key} title={`${row.label}: ${row.value.toLocaleString()} (${share}%)`}>
            {href ? (
              <Link
                to={href}
                className={cn(rowClass, "transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none")}
              >
                {body}
              </Link>
            ) : (
              <div className={rowClass}>{body}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
