import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  Box,
  ArrowLeftRight,
  Wrench,
  ClipboardCheck,
  Users,
  Building2,
  BarChart3,
  Tags,
  Settings,
  Plus,
  UserRound,
  ScanLine,
  Clock,
  BookOpen,
} from "lucide-react";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import { useAssetsQuery } from "@/features/assets/api";
import { usePeopleQuery } from "@/features/check-in-out/api";
import { hasPermission } from "@/lib/permissions";
import { readRecentAssets } from "@/lib/recentAssets";
import { useAuthStore } from "@/store/auth.store";

const pages = [
  { name: "Dashboard", href: "/", icon: LayoutDashboard },
  { name: "All Assets", href: "/assets", icon: Box },
  { name: "Check-Out / Return", href: "/check-in-out", icon: ArrowLeftRight },
  { name: "Maintenance", href: "/maintenance", icon: Wrench },
  { name: "Audits", href: "/audits", icon: ClipboardCheck },
  { name: "People", href: "/people", icon: Users, permission: "canManagePeople" },
  { name: "Vendors", href: "/vendors", icon: Building2 },
  { name: "Reports", href: "/reports", icon: BarChart3 },
  { name: "Labels", href: "/labels", icon: Tags },
  { name: "Settings", href: "/settings", icon: Settings },
  { name: "User guide", href: "/guide", icon: BookOpen },
] as const;

/** Verbs, not just places: the things people open the palette to do. Each is spelled the way
 * someone would type it, so "check out" and "scan" both land. */
const actions = [
  { name: "New asset", keywords: "add create register", href: "/assets/new", icon: Plus, permission: "canCreateAsset" },
  { name: "Check out or return an asset", keywords: "checkout checkin loan assign", href: "/check-in-out", icon: ArrowLeftRight, permission: "canCheckInOut" },
  { name: "Scan a label", keywords: "camera barcode qr", href: "/check-in-out?scan=1", icon: ScanLine, permission: "canCheckInOut" },
  { name: "Schedule maintenance", keywords: "repair service", href: "/maintenance", icon: Wrench },
  { name: "Start an audit", keywords: "count stocktake inventory", href: "/audits", icon: ClipboardCheck },
  { name: "Print labels", keywords: "barcode sheet pdf", href: "/labels", icon: Tags, permission: "canPrintLabels" },
] as const;

export function CommandPalette({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const currentUser = useAuthStore((s) => s.currentUser);
  const org = useAuthStore((s) => s.org);
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query.trim()), 200);
    return () => clearTimeout(t);
  }, [query]);
  useEffect(() => {
    if (!isOpen) setQuery("");
  }, [isOpen]);

  // Read on open, not on every keystroke.
  const recent = useMemo(() => (isOpen ? readRecentAssets(org?.id) : []), [isOpen, org?.id]);

  // Searches the server (name, tag, serial...) rather than filtering a fixed handful of recent
  // assets locally, which made anything older than the newest six unfindable.
  const assets = useAssetsQuery({ page: 1, pageSize: 8, search: debouncedQuery || undefined }, { enabled: isOpen });
  const canSeePeople = hasPermission(currentUser?.role, "canManagePeople");
  const people = usePeopleQuery();
  const matchingPeople =
    canSeePeople && query.trim()
      ? (people.data ?? [])
          .filter((u) => !u.deletedAt && `${u.name} ${u.email}`.toLowerCase().includes(query.trim().toLowerCase()))
          .slice(0, 5)
      : [];
  const visiblePages = pages.filter((p) => !("permission" in p) || hasPermission(currentUser?.role, p.permission));
  const visibleActions = actions.filter((a) => !("permission" in a) || hasPermission(currentUser?.role, a.permission));
  const recentIds = new Set(recent.map((r) => r.id));
  const searchedAssets = (assets.data?.data ?? []).filter((a) => query.trim() || !recentIds.has(a.id));

  const go = (href: string) => {
    navigate(href);
    onClose();
  };

  return (
    <CommandDialog open={isOpen} onOpenChange={(open) => !open && onClose()} title="Search" description="Search assets and navigate the app">
      <CommandInput placeholder="Search assets, people, or type what you want to do..." value={query} onValueChange={setQuery} />
      <CommandList>
        <CommandEmpty>No results found.</CommandEmpty>
        {recent.length > 0 && !query.trim() && (
          <>
            <CommandGroup heading="Recent">
              {recent.map((a) => (
                <CommandItem key={a.id} value={`recent ${a.name} ${a.assetTag} ${a.id}`} onSelect={() => go(`/assets/${a.id}`)}>
                  <Clock className="mr-2 size-4 text-muted-foreground" />
                  <span className="truncate">{a.name}</span>
                  <span className="ml-auto font-mono text-xs text-muted-foreground">{a.assetTag}</span>
                </CommandItem>
              ))}
            </CommandGroup>
            <CommandSeparator />
          </>
        )}
        <CommandGroup heading="Actions">
          {visibleActions.map((a) => (
            <CommandItem key={a.href} value={`${a.name} ${a.keywords}`} onSelect={() => go(a.href)}>
              <a.icon className="mr-2 size-4" />
              {a.name}
              <Hint>↵</Hint>
            </CommandItem>
          ))}
        </CommandGroup>
        <CommandSeparator />
        <CommandGroup heading="Pages">
          {visiblePages.map((p) => (
            <CommandItem key={p.href} value={`page ${p.name}`} onSelect={() => go(p.href)}>
              <p.icon className="mr-2 size-4" />
              {p.name}
            </CommandItem>
          ))}
        </CommandGroup>
        {searchedAssets.length > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Assets">
              {searchedAssets.map((a) => (
                <CommandItem
                  key={a.id}
                  // Include every field the server matched on, so cmdk's own filter keeps the row.
                  value={`${a.name} ${a.assetTag} ${a.serialNumber ?? ""} ${a.brand ?? ""} ${a.model ?? ""} ${a.id}`}
                  onSelect={() => go(`/assets/${a.id}`)}
                >
                  <Box className="mr-2 size-4" />
                  <span className="truncate">{a.name}</span>
                  <span className="ml-auto font-mono text-xs text-muted-foreground">{a.assetTag}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}
        {matchingPeople.length > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading="People">
              {matchingPeople.map((u) => (
                <CommandItem key={u.id} value={`${u.name} ${u.email} ${u.id}`} onSelect={() => go("/people")}>
                  <UserRound className="mr-2 size-4" />
                  <span className="truncate">{u.name}</span>
                  <span className="ml-auto truncate text-xs text-muted-foreground">{u.email}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}
      </CommandList>
      <div className="flex items-center gap-3 border-t border-border px-3 py-2 text-[11px] text-muted-foreground">
        <span>
          <Kbd>↑</Kbd> <Kbd>↓</Kbd> to move
        </span>
        <span>
          <Kbd>↵</Kbd> to open
        </span>
        <span className="ml-auto">
          <Kbd>Esc</Kbd> to close
        </span>
      </div>
    </CommandDialog>
  );
}

function Hint({ children }: { children: string }) {
  return <span className="ml-auto hidden text-[10px] text-muted-foreground group-data-[selected=true]:inline">{children}</span>;
}

function Kbd({ children }: { children: string }) {
  return <kbd className="rounded border border-border bg-muted px-1 py-px font-sans text-[10px] font-medium text-foreground/80">{children}</kbd>;
}
