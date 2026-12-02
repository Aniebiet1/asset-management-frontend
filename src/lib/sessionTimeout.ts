import type { Organization } from "@/types";

/**
 * Per-org inactivity sign-out. Mirrors the backend's lib/sessionTimeout.ts: the org admin picks one
 * of these in Settings > Security, stored at organizations.settings.sessionTimeoutMinutes. 0 = off.
 *
 * Two halves enforce it: the backend gives refresh tokens a sliding expiry of this length (covers
 * a closed browser or a sleeping laptop), and components/layout/IdleSignOut.tsx signs out a tab
 * that's open but untouched (background polling would otherwise keep refreshing it forever).
 */
export const SESSION_TIMEOUT_OPTIONS: { minutes: number; label: string }[] = [
  { minutes: 60, label: "1 hour" },
  { minutes: 240, label: "4 hours" },
  { minutes: 480, label: "8 hours" },
  { minutes: 0, label: "Never" },
];

export const DEFAULT_SESSION_TIMEOUT_MINUTES = 240;

export function orgSessionTimeoutMinutes(org: Pick<Organization, "settings"> | null | undefined): number {
  const stored = org?.settings?.sessionTimeoutMinutes;
  return typeof stored === "number" && SESSION_TIMEOUT_OPTIONS.some((o) => o.minutes === stored)
    ? stored
    : DEFAULT_SESSION_TIMEOUT_MINUTES;
}

export function sessionTimeoutLabel(minutes: number): string {
  return SESSION_TIMEOUT_OPTIONS.find((o) => o.minutes === minutes)?.label ?? `${minutes} minutes`;
}

/** Shared by every open tab, so working in one tab keeps the others signed in too. Not a secret. */
export const LAST_ACTIVITY_KEY = "tecres_last_activity";
/** Set right before an idle sign-out so the login page can say why the user landed there. */
export const IDLE_SIGNOUT_FLAG_KEY = "tecres_idle_signout";
