import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { cn } from "cn";
import { ChartTooltip } from "./ChartTooltip";

export interface DonutSegment {
  key: string;
  label: string;
  value: number;
  /** A fixed per-entity color (index.css --viz-*), never assigned by position. */
  color: string;
}

interface DonutChartProps {
  segments: DonutSegment[];
  centerValue: string;
  centerLabel: string;
  emptyText?: string;
  /** When given, legend rows become links to the list filtered to that segment. */
  segmentHref?: (key: string) => string;
}

/**
 * Donut with its total in the middle and a labeled legend (count + share) beside it, or under it
 * when the card is narrow (container query, so it adapts to the card, not the viewport). The
 * legend always prints values: two of the status hues sit under 3:1 contrast on the light
 * surface, so identity and amount can't depend on reading the ring's color alone. Hovering a
 * legend row dims every other segment; clicking one opens that slice of the list.
 */
export function DonutChart({ segments, centerValue, centerLabel, emptyText = "No data yet.", segmentHref }: DonutChartProps) {
  const [hoverKey, setHoverKey] = useState<string | null>(null);
  // Stable across hover re-renders, so recharts doesn't treat every highlight as new data and
  // replay the draw-in sweep.
  const visible = useMemo(() => segments.filter((s) => s.value > 0), [segments]);
  const total = useMemo(() => visible.reduce((sum, s) => sum + s.value, 0), [visible]);

  if (total === 0) {
    return (
      <div className="flex flex-col items-center gap-3 py-6">
        <div className="relative size-28">
          <div className="size-full rounded-full border-[14px] border-muted" />
          <div className="absolute inset-0 flex items-center justify-center text-lg font-semibold text-muted-foreground tabular-nums">0</div>
        </div>
        <p className="text-sm text-muted-foreground">{emptyText}</p>
      </div>
    );
  }

  return (
    <div className="@container">
      <div className="flex flex-col items-center gap-5 @[22rem]:flex-row @[22rem]:gap-6">
        <div className="relative size-40 shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={visible}
                dataKey="value"
                nameKey="label"
                innerRadius="70%"
                outerRadius="100%"
                stroke="var(--card)"
                strokeWidth={2}
                cornerRadius={4}
                startAngle={90}
                endAngle={-270}
                // Draws in once on mount; data refreshes after that don't re-sweep the ring.
                isAnimationActive
                animationBegin={0}
                animationDuration={500}
                animationEasing="ease-out"
                onMouseEnter={(_, index) => setHoverKey(visible[index]?.key ?? null)}
                onMouseLeave={() => setHoverKey(null)}
              >
                {visible.map((s) => (
                  <Cell key={s.key} fill={s.color} fillOpacity={hoverKey && hoverKey !== s.key ? 0.35 : 1} />
                ))}
              </Pie>
              <Tooltip content={<ChartTooltip />} />
            </PieChart>
          </ResponsiveContainer>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-2xl font-semibold tracking-tight text-foreground tabular-nums">{centerValue}</span>
            <span className="text-[11px] text-muted-foreground">{centerLabel}</span>
          </div>
        </div>

        <ul className="grid w-full flex-1 grid-cols-2 gap-x-3 gap-y-1 @[22rem]:grid-cols-1">
          {visible.map((s) => {
            const href = segmentHref?.(s.key);
            const rowClass = cn(
              "flex w-full items-center gap-2 rounded-md px-1.5 py-1 text-[13px] transition-opacity",
              hoverKey && hoverKey !== s.key && "opacity-50",
              href && "transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            );
            const body = (
              <>
                <span className="size-2.5 shrink-0 rounded-full" style={{ background: s.color }} />
                <span className="min-w-0 flex-1 truncate text-left text-muted-foreground">{s.label}</span>
                <span className="font-semibold text-foreground tabular-nums">{s.value.toLocaleString()}</span>
                <span className="hidden w-9 text-right text-xs text-muted-foreground tabular-nums @[22rem]:inline">
                  {Math.round((s.value / total) * 100)}%
                </span>
              </>
            );
            return (
              <li key={s.key} onMouseEnter={() => setHoverKey(s.key)} onMouseLeave={() => setHoverKey(null)}>
                {href ? (
                  <Link to={href} className={rowClass} title={`Show ${s.label.toLowerCase()} assets`}>
                    {body}
                  </Link>
                ) : (
                  <div className={rowClass}>{body}</div>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
