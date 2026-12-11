import { AlertCircle, RefreshCw } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";

interface ErrorStateProps {
  title?: string;
  description?: string;
  /** Usually the query's `refetch`. */
  onRetry?: () => void;
  retrying?: boolean;
  size?: "compact" | "page";
  className?: string;
}

/** A failed load, said plainly and left on screen with a way to retry, instead of a toast that
 * vanishes before anyone reads it. */
export function ErrorState({
  title = "Couldn't load this",
  description = "Check your connection and try again.",
  onRetry,
  retrying = false,
  size = "page",
  className,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={cn("flex flex-col items-center justify-center text-center", size === "page" ? "px-6 py-16" : "px-4 py-8", className)}
    >
      <span
        className={cn(
          "flex items-center justify-center rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-400",
          size === "page" ? "mb-4 size-12" : "mb-3 size-10"
        )}
      >
        <AlertCircle className={size === "page" ? "size-5" : "size-4"} />
      </span>
      <p className={cn("font-medium text-foreground", size === "page" ? "text-sm" : "text-[13px]")}>{title}</p>
      <p className={cn("mt-1 max-w-sm text-muted-foreground", size === "page" ? "text-sm" : "text-xs")}>{description}</p>
      {onRetry && (
        <Button variant="outline" size="sm" className="mt-4 gap-1.5" onClick={onRetry} disabled={retrying}>
          <RefreshCw className={cn("size-3.5", retrying && "animate-spin")} />
          Try again
        </Button>
      )}
    </div>
  );
}
