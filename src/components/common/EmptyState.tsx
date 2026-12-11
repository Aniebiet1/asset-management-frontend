import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "cn";

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description?: ReactNode;
  /** The one control that resolves this state: "Add your first asset", "Clear filters". */
  action?: ReactNode;
  /** `compact` fits inside a dashboard card or a tab; `page` is the full list-page version. */
  size?: "compact" | "page";
  /** Draw the dashed frame. Off when the parent is already a card. */
  framed?: boolean;
  className?: string;
}

/**
 * The one empty state. Every list, tab and card body that can be empty renders this, so "nothing
 * here yet" and "nothing matches" look the same everywhere and always offer the way out.
 */
export function EmptyState({ icon: Icon, title, description, action, size = "page", framed = false, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center text-center",
        size === "page" ? "px-6 py-16" : "px-4 py-8",
        framed && "rounded-xl border border-dashed border-border",
        className
      )}
    >
      <span
        className={cn(
          "flex items-center justify-center rounded-full bg-muted text-muted-foreground",
          size === "page" ? "mb-4 size-12" : "mb-3 size-10"
        )}
      >
        <Icon className={size === "page" ? "size-5" : "size-4"} />
      </span>
      <p className={cn("font-medium text-foreground", size === "page" ? "text-sm" : "text-[13px]")}>{title}</p>
      {description && (
        <p className={cn("mt-1 max-w-sm text-muted-foreground", size === "page" ? "text-sm" : "text-xs")}>{description}</p>
      )}
      {action && <div className="mt-4 flex flex-wrap items-center justify-center gap-2">{action}</div>}
    </div>
  );
}
