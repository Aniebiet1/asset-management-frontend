import type { ReactNode } from "react";
import { PageTransition } from "@/components/common/PageTransition";
import { usePrefsStore } from "@/store/prefs.store";

interface ShellFrameProps {
  sidebar: ReactNode;
  header: ReactNode;
  /** Phone-only bottom navigation. */
  dock?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
}

/**
 * The page skeleton both the tenant app and the platform admin app render inside. The whole
 * viewport is the deep brand frame; the sidebar sits directly on it and the page lives in a
 * rounded canvas panel that scrolls on its own (desktop). On phones the frame becomes the top bar
 * and the canvas slides up under it with rounded corners.
 *
 * Colors all come from index.css tokens (--frame, --canvas, .shell-nav/.shell-topbar sets), so
 * org branding reaches the shell only through applyOrgTheme.
 */
export function ShellFrame({ sidebar, header, dock, footer, children }: ShellFrameProps) {
  const density = usePrefsStore((s) => s.tableDensity);
  return (
    <div data-density={density} className="app-canvas flex min-h-dvh bg-frame lg:h-dvh lg:overflow-hidden">
      {/* Keyboard users get straight to the page instead of tabbing through the whole sidebar. */}
      <a
        href="#main-content"
        className="sr-only z-50 rounded-lg bg-card px-3 py-2 text-sm font-medium text-foreground ring-2 ring-ring focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      {sidebar}
      <div
        data-shell-scroll
        className="flex min-w-0 flex-1 flex-col lg:my-3 lg:mr-3 lg:overflow-y-auto lg:rounded-[1.75rem] lg:bg-canvas lg:shadow-[0_0_0_1px_var(--frame-divider)]"
      >
        {header}
        <div className="flex flex-1 flex-col rounded-t-[1.5rem] bg-canvas lg:rounded-none">
          <main id="main-content" tabIndex={-1} className="mx-auto flex w-full max-w-7xl flex-1 flex-col px-4 pt-5 pb-28 outline-none sm:px-6 lg:px-8 lg:pt-6 lg:pb-8">
            <PageTransition>{children}</PageTransition>
          </main>
          {footer}
        </div>
      </div>
      {dock}
    </div>
  );
}
