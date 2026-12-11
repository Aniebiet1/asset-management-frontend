import { motion } from "framer-motion";
import { cn } from "cn";
import { DURATION, EASE_OUT } from "@/lib/motion";

export interface TabsNavItem<T extends string> {
  value: T;
  label: string;
  count?: number;
}

interface TabsNavProps<T extends string> {
  tabs: TabsNavItem<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  /** Shared across every TabsNav on the page, so give each its own. */
  layoutId: string;
  className?: string;
}

/**
 * Underline tabs whose indicator slides between triggers instead of blinking. A plain tablist of
 * buttons (content switching is the caller's), so it works for any panel below it.
 */
export function TabsNav<T extends string>({ tabs, value, onChange, ariaLabel, layoutId, className }: TabsNavProps<T>) {
  return (
    <div role="tablist" aria-label={ariaLabel} className={cn("flex gap-1 overflow-x-auto border-b border-border px-2 no-scrollbar", className)}>
      {tabs.map((tab) => {
        const isActive = tab.value === value;
        return (
          <button
            key={tab.value}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(tab.value)}
            className={cn(
              "relative -mb-px inline-flex h-11 shrink-0 items-center gap-1.5 px-3 text-sm font-medium whitespace-nowrap transition-colors",
              "rounded-t-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset",
              isActive ? "text-foreground" : "text-muted-foreground hover:text-foreground"
            )}
          >
            {tab.label}
            {tab.count != null && (
              <span className={cn("rounded-full px-1.5 text-[10px] font-semibold tabular-nums", isActive ? "bg-foreground/[0.08] text-foreground" : "bg-muted text-muted-foreground")}>
                {tab.count}
              </span>
            )}
            {isActive && (
              <motion.span
                layoutId={layoutId}
                className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-foreground"
                transition={{ duration: DURATION.base, ease: EASE_OUT }}
              />
            )}
          </button>
        );
      })}
    </div>
  );
}
