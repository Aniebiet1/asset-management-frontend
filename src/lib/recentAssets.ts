/**
 * The last few assets this browser opened, for the command palette's "Recent" group. Per-browser
 * convenience only (no org or user scoping needed beyond clearing on sign-out: the list is keyed
 * by org so switching workspaces never shows another org's assets).
 */
export interface RecentAsset {
  id: string;
  name: string;
  assetTag: string;
  /** The org the asset belongs to, so a workspace switch gets its own list. */
  orgId: string;
}

const KEY = "tecres_recent_assets";
const LIMIT = 6;

function readAll(): RecentAsset[] {
  try {
    const raw = localStorage.getItem(KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? (parsed as RecentAsset[]).filter((r) => r && typeof r.id === "string") : [];
  } catch {
    return [];
  }
}

export function rememberRecentAsset(asset: RecentAsset) {
  try {
    const rest = readAll().filter((r) => r.id !== asset.id);
    localStorage.setItem(KEY, JSON.stringify([asset, ...rest].slice(0, LIMIT * 3)));
  } catch {
    // Storage unavailable; the palette just has no recents.
  }
}

export function readRecentAssets(orgId: string | undefined): RecentAsset[] {
  if (!orgId) return [];
  return readAll()
    .filter((r) => r.orgId === orgId)
    .slice(0, LIMIT);
}
