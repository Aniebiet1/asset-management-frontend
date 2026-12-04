import { useEffect, useState } from "react";
import { Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/ui/form";
import { useAssetsQuery } from "@/features/assets/api";

export interface PickedAsset {
  id: string;
  name: string;
  assetTag: string;
}

const PAGE_SIZE = 50;
const MAX_CHIPS = 12;

/**
 * Pick any number of assets from the whole register. Searching goes to the server (name, tag,
 * serial and so on, same as the asset list), so every asset is reachable however big the register
 * is, and picks from earlier searches stay selected while the person searches for more.
 */
export function MultiAssetPicker({
  value,
  onChange,
  error,
  max,
}: {
  value: PickedAsset[];
  onChange: (assets: PickedAsset[]) => void;
  error?: string;
  max: number;
}) {
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  const query = useAssetsQuery({ search: debounced || undefined, pageSize: PAGE_SIZE });
  const rows = query.data?.data ?? [];
  const total = query.data?.pagination.total ?? 0;
  const selectedIds = new Set(value.map((a) => a.id));
  const allShownSelected = rows.length > 0 && rows.every((a) => selectedIds.has(a.id));

  function toggle(asset: PickedAsset) {
    if (selectedIds.has(asset.id)) onChange(value.filter((a) => a.id !== asset.id));
    else if (value.length < max) onChange([...value, asset]);
  }

  function toggleAllShown() {
    if (allShownSelected) {
      const shown = new Set(rows.map((a) => a.id));
      onChange(value.filter((a) => !shown.has(a.id)));
      return;
    }
    const additions = rows
      .filter((a) => !selectedIds.has(a.id))
      .map((a) => ({ id: a.id, name: a.name, assetTag: a.assetTag }))
      .slice(0, Math.max(0, max - value.length));
    onChange([...value, ...additions]);
  }

  return (
    <FormField label="Assets" htmlFor="asset-search" required error={error}>
      <div className="space-y-2">
        <Input
          id="asset-search"
          placeholder="Search by name, tag or serial number..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="h-8 text-xs"
        />

        <div className="rounded-lg border border-border">
          <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-1.5 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5">
              {query.isFetching && <Loader2 className="size-3 animate-spin" />}
              {query.isLoading
                ? "Loading assets..."
                : total > rows.length
                  ? `Showing ${rows.length} of ${total}. Search to narrow down.`
                  : `${total} ${total === 1 ? "asset" : "assets"}`}
            </span>
            {rows.length > 0 && (
              <Button type="button" variant="ghost" size="sm" className="h-6 px-2 text-xs" onClick={toggleAllShown}>
                {allShownSelected ? "Clear shown" : "Select shown"}
              </Button>
            )}
          </div>
          <div className="max-h-52 overflow-y-auto py-1" role="group" aria-label="Assets">
            {!query.isLoading && rows.length === 0 ? (
              <p className="px-3 py-2 text-xs text-muted-foreground">No matching assets.</p>
            ) : (
              rows.map((a) => {
                const checked = selectedIds.has(a.id);
                return (
                  <label
                    key={a.id}
                    className="flex cursor-pointer items-center gap-2.5 px-3 py-1.5 text-sm hover:bg-muted/60"
                  >
                    <Checkbox
                      checked={checked}
                      disabled={!checked && value.length >= max}
                      onCheckedChange={() => toggle({ id: a.id, name: a.name, assetTag: a.assetTag })}
                    />
                    <span className="min-w-0 flex-1 truncate">{a.name}</span>
                    <span className="shrink-0 font-mono text-xs text-muted-foreground">{a.assetTag}</span>
                  </label>
                );
              })
            )}
          </div>
        </div>

        {value.length > 0 && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-foreground">
                {value.length} {value.length === 1 ? "asset" : "assets"} selected
                {value.length >= max && <span className="font-normal text-muted-foreground"> (the most at once)</span>}
              </span>
              <Button type="button" variant="ghost" size="sm" className="h-6 px-2 text-xs" onClick={() => onChange([])}>
                Clear all
              </Button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {value.slice(0, MAX_CHIPS).map((a) => (
                <span
                  key={a.id}
                  className="inline-flex max-w-full items-center gap-1 rounded-md bg-muted px-2 py-0.5 text-xs text-foreground"
                >
                  <span className="truncate">{a.assetTag}</span>
                  <button
                    type="button"
                    aria-label={`Remove ${a.name}`}
                    className="text-muted-foreground hover:text-foreground"
                    onClick={() => onChange(value.filter((v) => v.id !== a.id))}
                  >
                    <X className="size-3" />
                  </button>
                </span>
              ))}
              {value.length > MAX_CHIPS && (
                <span className="px-1 py-0.5 text-xs text-muted-foreground">and {value.length - MAX_CHIPS} more</span>
              )}
            </div>
          </div>
        )}
      </div>
    </FormField>
  );
}
