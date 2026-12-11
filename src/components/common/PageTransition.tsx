import type { ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { pageEnter } from "@/lib/motion";

/**
 * Fades and lifts page content in on each route change while the shell around it (sidebar, top
 * bar) stays perfectly still. Keyed on pathname only, so filters and tabs that live in the query
 * string don't re-run the entrance.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  return (
    <motion.div key={pathname} variants={pageEnter} initial="initial" animate="animate" className="flex flex-1 flex-col">
      {children}
    </motion.div>
  );
}
