import type { LucideIcon } from "lucide-react";

export interface NavItem {
  name: string;
  href: string;
  icon: LucideIcon;
  /** Match the route exactly (dashboard roots), not as a prefix. */
  end?: boolean;
  /** The dock's one raised button (the phone's primary action), drawn in the brand color. */
  prominent?: boolean;
}

export interface NavSection {
  /** Small caps heading above the group; omit for the ungrouped top item(s). */
  label?: string;
  items: NavItem[];
}
