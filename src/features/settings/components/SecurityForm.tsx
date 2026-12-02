import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { apiFetch } from "@/lib/api-client";
import { ApiError } from "@/lib/http-error";
import { SESSION_TIMEOUT_OPTIONS, orgSessionTimeoutMinutes, sessionTimeoutLabel } from "@/lib/sessionTimeout";
import { useAuthStore } from "@/store/auth.store";
import type { Organization } from "@/types";

/** Org-wide security options. Today: the inactivity sign-out (lib/sessionTimeout.ts). */
export function SecurityForm({ org }: { org: Organization }) {
  const refetchOrg = useAuthStore((s) => s.refetchOrg);
  const [saving, setSaving] = useState(false);
  const current = orgSessionTimeoutMinutes(org);

  const handleChange = async (value: string) => {
    const minutes = Number(value);
    if (minutes === current) return;
    setSaving(true);
    try {
      await apiFetch("/organizations/me/session-timeout", { method: "PATCH", body: JSON.stringify({ minutes }) });
      await refetchOrg();
      toast.success(
        minutes > 0
          ? `Inactive users will be signed out after ${sessionTimeoutLabel(minutes)}`
          : "Inactive users will no longer be signed out automatically"
      );
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Couldn't update the sign-out setting. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-base font-semibold text-foreground">Security</h2>
        <p className="mt-1 text-sm text-muted-foreground">Settings that apply to everyone who signs in to your organization.</p>
      </div>

      <div className="flex flex-col gap-4 rounded-xl border border-border p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <Label htmlFor="session-timeout" className="text-sm font-medium text-foreground">
            Sign out after inactivity
          </Label>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Anyone who hasn't used the app for this long is signed out and has to sign in again. They get a warning 5 minutes before.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {saving && <Loader2 className="size-4 animate-spin text-muted-foreground" />}
          <Select value={String(current)} onValueChange={handleChange} disabled={saving}>
            <SelectTrigger id="session-timeout" className="w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SESSION_TIMEOUT_OPTIONS.map((o) => (
                <SelectItem key={o.minutes} value={String(o.minutes)}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
    </div>
  );
}
