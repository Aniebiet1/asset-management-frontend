import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Plus, Search, MoreHorizontal, MapPin, ChevronLeft, ChevronRight, SlidersHorizontal, X, Rows3, Rows4, PackageOpen, SearchX } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { CardRowsSkeleton, TableRowsSkeleton, TextLineSkeleton } from "@/components/common/Skeletons";
import { StatusBadge, ConditionBadge } from "@/components/common/StatusBadge";
import { AssetImage } from "@/components/common/AssetImage";
import { hasPermission } from "@/lib/permissions";
import { formatCurrency, getInitials } from "@/lib/format";
import { rowEnterStyle } from "@/lib/motion";
import { useAssetsQuery } from "@/features/assets/api";
import { useAssetValue } from "@/features/assets/useAssetValue";
import { useCategoriesQuery, useLocationsQuery } from "@/features/catalog/api";
import { useAuthStore } from "@/store/auth.store";
import { usePrefsStore } from "@/store/prefs.store";
import type { Asset, AssetStatus } from "@/types";

const statusOptions: { value: AssetStatus | "all"; label: string }[] = [
  { value: "all", label: "All statuses" },
  { value: "available", label: "Available" },
  { value: "in_use", label: "In Use" },
  { value: "in_maintenance", label: "In Maintenance" },
  { value: "reserved", label: "Reserved" },
  { value: "disposed", label: "Disposed" },
  { value: "lost", label: "Lost / Missing" },
];
const STATUS_VALUES = new Set(statusOptions.map((o) => o.value));

const PAGE_SIZE = 25;

/**
 * Filters live in the URL (?status=in_use&categoryId=...&q=...&page=2), so the dashboard's chart
 * legends can deep-link here, a filtered view survives a refresh, and the back button undoes a
 * filter change the way people expect.
 */
function readStatus(raw: string | null): AssetStatus | "all" {
  return raw && STATUS_VALUES.has(raw as AssetStatus) ? (raw as AssetStatus) : "all";
}

export function AssetsListPage() {
  const navigate = useNavigate();
  const currentUser = useAuthStore((s) => s.currentUser);
  const org = useAuthStore((s) => s.org);
  const canViewValuation = hasPermission(currentUser?.role, "canViewAssetValuation");
  const valueOf = useAssetValue();
  const canCreate = hasPermission(currentUser?.role, "canCreateAsset");
  const density = usePrefsStore((s) => s.tableDensity);
  const toggleDensity = usePrefsStore((s) => s.toggleTableDensity);

  const [searchParams, setSearchParams] = useSearchParams();
  const status = readStatus(searchParams.get("status"));
  const categoryId = searchParams.get("categoryId") ?? "all";
  const locationId = searchParams.get("locationId") ?? "all";
  const search = searchParams.get("q") ?? "";
  const page = Math.max(1, Number(searchParams.get("page")) || 1);

  // The search box is typed into locally and pushed to the URL after a short pause, so every
  // keystroke doesn't become a history entry or a request.
  const [searchInput, setSearchInput] = useState(search);
  useEffect(() => setSearchInput(search), [search]);
  useEffect(() => {
    if (searchInput.trim() === search) return;
    const t = setTimeout(() => updateParams({ q: searchInput.trim() || null, page: null }), 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput]);

  function updateParams(patch: Record<string, string | null>) {
    const next = new URLSearchParams(searchParams);
    for (const [key, value] of Object.entries(patch)) {
      if (value == null || value === "" || value === "all") next.delete(key);
      else next.set(key, value);
    }
    setSearchParams(next, { replace: true });
  }
  const setFilter = (key: "status" | "categoryId" | "locationId", value: string) => updateParams({ [key]: value, page: null });
  const clearFilters = () => setSearchParams(new URLSearchParams(), { replace: true });

  const [filtersOpen, setFiltersOpen] = useState(false);

  const categories = useCategoriesQuery();
  const locations = useLocationsQuery();
  const assets = useAssetsQuery({
    status: status === "all" ? undefined : status,
    categoryId: categoryId === "all" ? undefined : categoryId,
    locationId: locationId === "all" ? undefined : locationId,
    search: search || undefined,
    page,
    pageSize: PAGE_SIZE,
  });

  const rows = assets.data?.data ?? [];
  const pagination = assets.data?.pagination;
  const totalPages = pagination ? Math.max(1, Math.ceil(pagination.total / pagination.pageSize)) : 1;
  const rangeStart = pagination ? (pagination.page - 1) * pagination.pageSize + 1 : 0;
  const rangeEnd = pagination ? Math.min(pagination.total, pagination.page * pagination.pageSize) : 0;

  const activeFilters = useMemo(() => {
    const chips: { key: "status" | "categoryId" | "locationId" | "q"; label: string }[] = [];
    if (status !== "all") chips.push({ key: "status", label: statusOptions.find((o) => o.value === status)?.label ?? status });
    if (categoryId !== "all") chips.push({ key: "categoryId", label: categories.data?.find((c) => c.id === categoryId)?.name ?? "Asset type" });
    if (locationId !== "all") chips.push({ key: "locationId", label: locations.data?.find((l) => l.id === locationId)?.name ?? "Location" });
    if (search) chips.push({ key: "q", label: `"${search}"` });
    return chips;
  }, [status, categoryId, locationId, search, categories.data, locations.data]);
  const hasFilters = activeFilters.length > 0;
  const isRefreshing = assets.isFetching && !assets.isLoading;

  const openAsset = (asset: Asset) => navigate(`/assets/${asset.id}`);

  const filterControls = (
    <>
      <Select value={status} onValueChange={(v) => setFilter("status", v)}>
        <SelectTrigger className="h-8 w-full text-xs lg:w-40" aria-label="Status">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {statusOptions.map((opt) => (
            <SelectItem key={opt.value} value={opt.value}>
              {opt.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select value={categoryId} onValueChange={(v) => setFilter("categoryId", v)}>
        <SelectTrigger className="h-8 w-full text-xs lg:w-40" aria-label="Asset type">
          <SelectValue placeholder="All asset types" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All asset types</SelectItem>
          {categories.data?.map((c) => (
            <SelectItem key={c.id} value={c.id}>
              {c.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select value={locationId} onValueChange={(v) => setFilter("locationId", v)}>
        <SelectTrigger className="h-8 w-full text-xs lg:w-40" aria-label="Location">
          <SelectValue placeholder="All locations" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All locations</SelectItem>
          {locations.data?.map((l) => (
            <SelectItem key={l.id} value={l.id}>
              {l.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </>
  );

  const emptyState = hasFilters ? (
    <EmptyState
      icon={SearchX}
      title="No assets match these filters"
      description="Try a broader search, or clear the filters to see everything."
      action={
        <Button variant="outline" size="sm" onClick={clearFilters}>
          Clear filters
        </Button>
      }
    />
  ) : (
    <EmptyState
      icon={PackageOpen}
      title="No assets yet"
      description="Register your first asset and it will show up here with its tag, status and custodian."
      action={
        canCreate && (
          <Button size="sm" className="gap-1.5" asChild>
            <Link to="/assets/new">
              <Plus className="size-3.5" />
              Add your first asset
            </Link>
          </Button>
        )
      }
    />
  );

  return (
    <div>
      <PageHeader
        title="All Assets"
        description={
          pagination ? (
            `${pagination.total.toLocaleString()} asset${pagination.total === 1 ? "" : "s"} tracked across your organization`
          ) : assets.isError ? (
            "Assets couldn't be loaded."
          ) : (
            <TextLineSkeleton className="w-56" />
          )
        }
        actions={
          canCreate && (
            <Button size="sm" className="gap-1.5" asChild>
              <Link to="/assets/new">
                <Plus className="size-3.5" />
                New Asset
              </Link>
            </Button>
          )
        }
      />

      {/* Filter bar: search always inline; the selects sit inline on desktop and in a bottom
          sheet on phones, where three stacked dropdowns pushed the list below the fold. */}
      <div className="mb-3 flex items-center gap-2">
        <div className="relative min-w-0 flex-1 lg:max-w-xs">
          <Search className="absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by name, tag, serial..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="h-8 pl-8 pr-8 text-xs"
            aria-label="Search assets"
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => setSearchInput("")}
              className="absolute top-1/2 right-1.5 flex size-5 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
              aria-label="Clear search"
            >
              <X className="size-3" />
            </button>
          )}
        </div>
        <div className="hidden items-center gap-2 lg:flex">{filterControls}</div>
        <Button variant="outline" size="sm" className="h-8 gap-1.5 lg:hidden" onClick={() => setFiltersOpen(true)}>
          <SlidersHorizontal className="size-3.5" />
          Filters
          {activeFilters.filter((c) => c.key !== "q").length > 0 && (
            <span className="flex size-4 items-center justify-center rounded-full bg-primary text-[10px] font-semibold text-primary-foreground tabular-nums">
              {activeFilters.filter((c) => c.key !== "q").length}
            </span>
          )}
        </Button>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="outline"
              size="icon-sm"
              className="hidden h-8 w-8 lg:inline-flex"
              onClick={toggleDensity}
              aria-label={density === "compact" ? "Comfortable rows" : "Compact rows"}
              aria-pressed={density === "compact"}
            >
              {density === "compact" ? <Rows3 className="size-3.5" /> : <Rows4 className="size-3.5" />}
            </Button>
          </TooltipTrigger>
          <TooltipContent>{density === "compact" ? "Comfortable rows" : "Compact rows"}</TooltipContent>
        </Tooltip>
      </div>

      {hasFilters && (
        <div className="mb-4 flex flex-wrap items-center gap-1.5">
          {activeFilters.map((chip) => (
            <button
              key={chip.key}
              type="button"
              onClick={() => (chip.key === "q" ? setSearchInput("") : setFilter(chip.key, "all"))}
              className="inline-flex h-7 items-center gap-1 rounded-full bg-muted pr-1.5 pl-2.5 text-xs font-medium text-foreground ring-1 ring-foreground/[0.06] ring-inset transition-colors hover:bg-foreground/[0.08]"
              aria-label={`Remove filter ${chip.label}`}
            >
              {chip.label}
              <X className="size-3 text-muted-foreground" />
            </button>
          ))}
          <button type="button" onClick={clearFilters} className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground">
            Clear all
          </button>
        </div>
      )}

      {assets.isError ? (
        <Card>
          <ErrorState
            title="Couldn't load assets"
            description="The list didn't come back from the server. Try again in a moment."
            onRetry={() => assets.refetch()}
            retrying={assets.isFetching}
          />
        </Card>
      ) : assets.isLoading ? (
        <>
          <Card className="hidden overflow-hidden p-0 lg:block">
            <TableRowsSkeleton rows={8} />
          </Card>
          <CardRowsSkeleton className="lg:hidden" />
        </>
      ) : (
        <div className={cn("transition-opacity duration-200", isRefreshing && "opacity-60")} aria-busy={isRefreshing}>
          {/* Desktop table */}
          <Card className="hidden overflow-hidden p-0 lg:block">
            {rows.length > 0 && (
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>Asset</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Condition</TableHead>
                    <TableHead>Location</TableHead>
                    <TableHead>Custodian</TableHead>
                    {canViewValuation && <TableHead className="text-right">Current Value</TableHead>}
                    <TableHead className="w-10" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((asset, index) => (
                    <TableRow
                      key={asset.id}
                      className="row-enter cursor-pointer"
                      style={rowEnterStyle(index)}
                      onClick={() => openAsset(asset)}
                    >
                      <TableCell>
                        <Link
                          to={`/assets/${asset.id}`}
                          className="flex items-center gap-3 rounded-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <AssetThumb asset={asset} className="row-thumb size-9" />
                          <div className="min-w-0">
                            <p className="max-w-[22rem] truncate font-medium text-foreground" title={asset.name}>
                              {asset.name}
                            </p>
                            <p className="truncate text-xs text-muted-foreground">
                              <span className="font-mono">{asset.assetTag}</span>
                              {asset.brand && ` · ${asset.brand} ${asset.model ?? ""}`}
                            </p>
                          </div>
                        </Link>
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={asset.status} />
                      </TableCell>
                      <TableCell>
                        <ConditionBadge condition={asset.condition} />
                      </TableCell>
                      <TableCell className="max-w-40 truncate text-sm text-muted-foreground" title={asset.locationName ?? undefined}>
                        {asset.locationName ?? "-"}
                      </TableCell>
                      <TableCell className="text-sm">
                        {asset.custodianName ? (
                          <span className="flex min-w-0 items-center gap-2">
                            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-[10px] font-semibold text-foreground/75">
                              {getInitials(asset.custodianName)}
                            </span>
                            <span className="max-w-36 truncate text-foreground" title={asset.custodianName}>
                              {asset.custodianName}
                            </span>
                          </span>
                        ) : (
                          <span className="text-muted-foreground">Unassigned</span>
                        )}
                      </TableCell>
                      {canViewValuation && (
                        <TableCell className="text-right text-sm font-medium text-foreground">
                          {(() => {
                            const { value, estimated } = valueOf(asset);
                            if (value == null) return <span className="text-muted-foreground">-</span>;
                            return (
                              <span title={estimated ? "Estimated from straight-line depreciation" : undefined}>
                                {formatCurrency(value, org?.currency, org?.currencySymbol)}
                                {estimated && <span className="ml-1 text-[10px] font-normal text-muted-foreground">est.</span>}
                              </span>
                            );
                          })()}
                        </TableCell>
                      )}
                      <TableCell onClick={(e) => e.stopPropagation()}>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${asset.name}`}>
                              <MoreHorizontal className="size-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem asChild>
                              <Link to={`/assets/${asset.id}`}>View details</Link>
                            </DropdownMenuItem>
                            <DropdownMenuItem asChild>
                              <Link to={`/check-in-out?asset=${encodeURIComponent(asset.assetTag)}`}>Check out or return</Link>
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
            {rows.length === 0 && emptyState}
          </Card>

          {/* Mobile cards */}
          <div className="space-y-3 lg:hidden">
            {rows.map((asset, index) => (
              <Link
                key={asset.id}
                to={`/assets/${asset.id}`}
                className="row-enter block rounded-xl focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                style={rowEnterStyle(index)}
              >
                <Card className="transition-colors active:bg-muted/40">
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-3">
                        <AssetThumb asset={asset} className="size-10" />
                        <div className="min-w-0">
                          <p className="truncate font-medium text-foreground">{asset.name}</p>
                          <p className="truncate font-mono text-xs text-muted-foreground">{asset.assetTag}</p>
                        </div>
                      </div>
                      <StatusBadge status={asset.status} className="shrink-0" />
                    </div>
                    <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
                      <span className="flex min-w-0 items-center gap-1">
                        <MapPin className="size-3 shrink-0" />
                        <span className="truncate">{asset.locationName ?? "-"}</span>
                      </span>
                      <ConditionBadge condition={asset.condition} />
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
            {rows.length === 0 && <Card>{emptyState}</Card>}
          </div>

          {pagination && pagination.total > pagination.pageSize && (
            <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground">
              <span className="tabular-nums">
                Showing {rangeStart.toLocaleString()}-{rangeEnd.toLocaleString()} of {pagination.total.toLocaleString()}
              </span>
              <div className="flex items-center gap-2">
                <span className="hidden tabular-nums sm:inline">
                  Page {pagination.page} of {totalPages}
                </span>
                <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => updateParams({ page: String(page - 1) })} className="gap-1">
                  <ChevronLeft className="size-3.5" />
                  Prev
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => updateParams({ page: String(page + 1) })}
                  className="gap-1"
                >
                  Next
                  <ChevronRight className="size-3.5" />
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      <Sheet open={filtersOpen} onOpenChange={setFiltersOpen}>
        <SheetContent side="bottom" className="rounded-t-2xl pb-[calc(1rem+env(safe-area-inset-bottom))]">
          <SheetHeader>
            <SheetTitle>Filter assets</SheetTitle>
            <SheetDescription>Narrow the list by status, asset type and location.</SheetDescription>
          </SheetHeader>
          <div className="flex flex-col gap-3 px-4">{filterControls}</div>
          <SheetFooter className="flex-row gap-2">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => {
                clearFilters();
                setFiltersOpen(false);
              }}
              disabled={!hasFilters}
            >
              Clear
            </Button>
            <Button className="flex-1" onClick={() => setFiltersOpen(false)}>
              Show {pagination ? pagination.total.toLocaleString() : ""} assets
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </div>
  );
}

/** Photo when the asset has one, otherwise a tinted square with a generic mark. */
function AssetThumb({ asset, className }: { asset: Asset; className?: string }) {
  return (
    <div className={cn("flex shrink-0 items-center justify-center overflow-hidden rounded-md bg-muted", className)}>
      <AssetImage src={asset.imageUrl} alt="" />
    </div>
  );
}
