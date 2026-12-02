import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAuthStore } from "@/store/auth.store";
import {
  IDLE_SIGNOUT_FLAG_KEY,
  LAST_ACTIVITY_KEY,
  orgSessionTimeoutMinutes,
} from "@/lib/sessionTimeout";

/** How long before sign-out the warning appears (capped at half the timeout for short ones). */
const WARNING_MS = 5 * 60_000;
const CHECK_INTERVAL_MS = 1_000;
/** Activity events fire constantly (mousemove); only write the shared timestamp this often. */
const WRITE_THROTTLE_MS = 10_000;
const ACTIVITY_EVENTS = ["pointerdown", "pointermove", "keydown", "wheel", "touchstart", "scroll"] as const;

function readLastActivity(): number {
  return Number(localStorage.getItem(LAST_ACTIVITY_KEY)) || 0;
}

function writeLastActivity(at = Date.now()) {
  localStorage.setItem(LAST_ACTIVITY_KEY, String(at));
}

function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

/**
 * Signs out a tenant tab nobody has touched for the org's inactivity timeout
 * (lib/sessionTimeout.ts). Only real user input counts as activity: background API polling keeps
 * refreshing tokens on its own, which is exactly why the backend's sliding refresh expiry alone
 * can't catch an open-but-abandoned tab. The last-activity time lives in localStorage so every
 * open tab shares it: working in one tab keeps the others signed in.
 */
export function IdleSignOut() {
  const status = useAuthStore((s) => s.status);
  const org = useAuthStore((s) => s.org);
  const logout = useAuthStore((s) => s.logout);
  const refresh = useAuthStore((s) => s.refresh);

  const minutes = orgSessionTimeoutMinutes(org);
  const enabled = status === "signed-in" && minutes > 0;

  /** Non-null while the "about to sign you out" warning is showing. */
  const [remainingMs, setRemainingMs] = useState<number | null>(null);
  const warningOpenRef = useRef(false);

  useEffect(() => {
    if (!enabled) {
      warningOpenRef.current = false;
      setRemainingMs(null);
      return;
    }

    const timeoutMs = minutes * 60_000;
    const warnAtMs = timeoutMs - Math.min(WARNING_MS, timeoutMs / 2);
    let lastWrite = Date.now();
    let signingOut = false;

    // Signing in (or reloading the page) is itself activity.
    writeLastActivity(lastWrite);

    const onActivity = () => {
      // While the warning is up, only the "Stay signed in" button counts, so a stray mouse
      // twitch doesn't silently dismiss a dialog the user never saw.
      if (warningOpenRef.current) return;
      const now = Date.now();
      if (now - lastWrite < WRITE_THROTTLE_MS) return;
      lastWrite = now;
      writeLastActivity(now);
    };

    const check = () => {
      const idleMs = Date.now() - readLastActivity();
      if (idleMs >= timeoutMs) {
        if (signingOut) return;
        signingOut = true;
        sessionStorage.setItem(IDLE_SIGNOUT_FLAG_KEY, String(minutes));
        warningOpenRef.current = false;
        setRemainingMs(null);
        void logout();
        return;
      }
      if (idleMs >= warnAtMs) {
        warningOpenRef.current = true;
        setRemainingMs(timeoutMs - idleMs);
      } else if (warningOpenRef.current) {
        // Another tab saw activity: close this tab's warning too.
        warningOpenRef.current = false;
        setRemainingMs(null);
      }
    };

    const onStorage = (e: StorageEvent) => {
      if (e.key === LAST_ACTIVITY_KEY) check();
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") check();
    };

    for (const evt of ACTIVITY_EVENTS) window.addEventListener(evt, onActivity, { passive: true, capture: true });
    window.addEventListener("storage", onStorage);
    document.addEventListener("visibilitychange", onVisibility);
    const intervalId = window.setInterval(check, CHECK_INTERVAL_MS);

    return () => {
      for (const evt of ACTIVITY_EVENTS) window.removeEventListener(evt, onActivity, { capture: true });
      window.removeEventListener("storage", onStorage);
      document.removeEventListener("visibilitychange", onVisibility);
      window.clearInterval(intervalId);
    };
  }, [enabled, minutes, logout]);

  const staySignedIn = useCallback(() => {
    writeLastActivity();
    warningOpenRef.current = false;
    setRemainingMs(null);
    // Also slide the server-side expiry: after a long idle stretch with no API calls, the refresh
    // token itself could be only minutes from expiring.
    void refresh();
  }, [refresh]);

  const signOutNow = useCallback(() => {
    warningOpenRef.current = false;
    setRemainingMs(null);
    void logout();
  }, [logout]);

  return (
    <Dialog open={remainingMs !== null} onOpenChange={(open) => !open && staySignedIn()}>
      <DialogContent showCloseButton={false} className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Are you still there?</DialogTitle>
          <DialogDescription>
            You haven't used TecresTrackIT for a while. For security, you'll be signed out in{" "}
            <span className="font-medium tabular-nums text-foreground">{formatCountdown(remainingMs ?? 0)}</span>.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={signOutNow}>
            Sign out
          </Button>
          <Button onClick={staySignedIn} autoFocus>
            Stay signed in
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
