import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  Pencil,
  ArrowLeftRight,
  Printer,
  Loader2,
  MapPin,
  Building2,
  User as UserIcon,
  ShieldAlert,
  ShieldCheck,
  Wallet,
  History,
  Wrench,
  Undo2,
} from "lucide-react";
import { toast } from "sonner";
import { motion } from "framer-motion";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge, ConditionBadge, MaintenanceStatusBadge } from "@/components/common/StatusBadge";
import { DashboardCard, IconTile, Meter } from "@/components/common/DashboardCard";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { PageBreadcrumbs } from "@/components/common/PageBreadcrumbs";
import { TabsNav } from "@/components/common/TabsNav";
import { ActivityListSkeleton } from "@/components/common/Skeletons";
import { AssetImage } from "@/components/common/AssetImage";
import { hasPermission } from "@/lib/permissions";
import { formatCurrency, formatDate, formatDateTime, formatRelativeTime, getInitials } from "@/lib/format";
import { fadeRise } from "@/lib/motion";
import { rememberRecentAsset } from "@/lib/recentAssets";
import { useResolvedLogoSrc } from "@/lib/useResolvedLogoSrc";
import { useAssetQuery, useAssetHistoryQuery, useAssetMaintenanceQuery } from "@/features/assets/api";
import { AssetGallery } from "@/features/assets/components/AssetGallery";
import { LabelPreview } from "@/features/labels/components/LabelPreview";
import { useLabelSheetLayoutQuery } from "@/features/labels/api";
import { generateLabelRollPdf } from "@/features/labels/lib/labelPdf";
import { useAuthStore } from "@/store/auth.store";
import { CorrectTagDialog } from "@/features/assets/components/CorrectTagDialog";
import { useAssetValue } from "@/features/assets/useAssetValue";
import { ServiceHistoryTab } from "@/features/serviceHistory/ServiceHistoryTab";
import { useOrgFeature } from "@/lib/useOrgFeature";
import type { AssetAssignment, MaintenanceRecord } from "@/types";

type DetailTab = "overview" | "history" | "service-history" | "maintenance";

export function AssetDetailPage() {
  const { id } = useParams();
  const currentUser = useAuthStore((s) => s.currentUser);
  const org = useAuthStore((s) => s.org);
  const accessToken = useAuthStore((s) => s.accessToken);
  const { data: asset, isLoading, isError, refetch, isFetching } = useAssetQuery(id);
  const history = useAssetHistoryQuery(id);
  const maintenance = useAssetMaintenanceQuery(id);
  const canViewValuation = hasPermission(currentUser?.role, "canViewAssetValuation");
  const canEdit = hasPermission(currentUser?.role, "canEditAsset");
  const canEditIdentity = hasPermission(currentUser?.role, "canEditAssetIdentity");
  const canCheckInOut = hasPermission(currentUser?.role, "canCheckInOut");
  const canPrintLabels = hasPermission(currentUser?.role, "canPrintLabels");
  const logoSrc = useResolvedLogoSrc(org?.logoUrl ?? null, accessToken);
  const sheetLayout = useLabelSheetLayoutQuery({ enabled: canPrintLabels });
  const [isPrinting, setIsPrinting] = useState(false);
  const [correctTagOpen, setCorrectTagOpen] = useState(false);
  const [tab, setTab] = useState<DetailTab>("overview");
  const valueOf = useAssetValue();
  const hasServiceHistory = useOrgFeature("serviceHistory");

  // Feeds the command palette's "Recent" group.
  useEffect(() => {
    if (asset) rememberRecentAsset({ id: asset.id, name: asset.name, assetTag: asset.assetTag, orgId: asset.orgId });
  }, [asset]);

  if (isLoading) return <DetailSkeleton />;

  if (isError || !asset) {
    return (
      <div>
        <PageBreadcrumbs items={[{ label: "Assets", href: "/assets" }, { label: "Not found" }]} />
        <Card>
          <ErrorState
            title={isError ? "Couldn't load this asset" : "Asset not found"}
            description={isError ? "The asset didn't come back from the server." : "It may have been removed, or the link is out of date."}
            onRetry={isError ? () => refetch() : undefined}
            retrying={isFetching}
          />
          <div className="-mt-10 pb-8 text-center">
            <Button variant="link" asChild>
              <Link to="/assets">Back to assets</Link>
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  const handlePrintLabel = async () => {
    if (!org?.labelFormat || !sheetLayout.data) return;
    setIsPrinting(true);
    try {
      // One label-sized page, sent to the system print dialog so any installed printer (a Zebra
      // or Dymo label printer included) can be picked. The Labels page also offers a PDF download.
      await generateLabelRollPdf({
        assets: [{ assetTag: asset.assetTag }],
        format: org.labelFormat,
        orgName: org.name,
        logoSrc,
        layout: sheetLayout.data,
        filename: `label-${asset.assetTag}.pdf`,
        output: "print",
      });
    } catch {
      toast.error("Couldn't prepare the label for printing. Please try again.");
    } finally {
      setIsPrinting(false);
    }
  };

  const purchase = Number(asset.purchasePrice ?? 0);
  const { value: currentValue, estimated: valueIsEstimate } = valueOf(asset);
  const current = currentValue ?? 0;
  const retained = purchase > 0 ? Math.max(0, Math.min(100, (current / purchase) * 100)) : null;
  const warrantyDays = asset.warrantyExpiry ? Math.ceil((new Date(asset.warrantyExpiry).getTime() - Date.now()) / 86_400_000) : null;
  const isOut = asset.status === "in_use";

  const tabs: { value: DetailTab; label: string; count?: number }[] = [
    { value: "overview", label: "Overview" },
    { value: "history", label: "History", count: history.data?.length },
    hasServiceHistory
      ? { value: "service-history", label: "Service history" }
      : { value: "maintenance", label: "Maintenance", count: maintenance.data?.length },
  ];

  return (
    <div>
      <PageBreadcrumbs items={[{ label: "Assets", href: "/assets" }, { label: asset.name }]} />

      {/* Identity header: everything someone needs to recognise the asset at a glance, with the
          two or three things they came to do on the right. */}
      <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 gap-4">
          <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-muted ring-1 ring-foreground/[0.06] sm:size-20">
            <AssetImage src={asset.imageUrl} alt={asset.name} iconClassName="size-7" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">{asset.name}</h1>
              <StatusBadge status={asset.status} />
              <ConditionBadge condition={asset.condition} />
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              <span className="font-mono text-foreground/80">{asset.assetTag}</span>
              {(asset.brand || asset.model) && ` · ${[asset.brand, asset.model].filter(Boolean).join(" ")}`}
              {asset.serialNumber && (
                <>
                  {" · S/N "}
                  <span className="font-mono">{asset.serialNumber}</span>
                </>
              )}
            </p>
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              <FactChip icon={UserIcon} label={asset.custodianName ?? "Unassigned"} avatar={asset.custodianName ?? undefined} muted={!asset.custodianName} />
              {asset.locationName && <FactChip icon={MapPin} label={asset.locationName} />}
              {asset.departmentName && <FactChip icon={Building2} label={asset.departmentName} />}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:shrink-0 sm:justify-end">
          {canPrintLabels && (
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5"
              onClick={handlePrintLabel}
              disabled={!org?.labelFormat || !sheetLayout.data || isPrinting}
              title={!org?.labelFormat ? "Choose a label format in Settings first" : "Print this asset's label"}
            >
              {isPrinting ? <Loader2 className="size-3.5 animate-spin" /> : <Printer className="size-3.5" />}
              Label
            </Button>
          )}
          {canEditIdentity && asset.subsidiaryId && (
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setCorrectTagOpen(true)}>
              <ShieldAlert className="size-3.5" />
              Correct tag
            </Button>
          )}
          {canEdit && (
            <Button variant="outline" size="sm" className="gap-1.5" asChild>
              <Link to={`/assets/${asset.id}/edit`}>
                <Pencil className="size-3.5" />
                Edit
              </Link>
            </Button>
          )}
          {canCheckInOut && (asset.status === "available" || isOut) && (
            <Button size="sm" className="gap-1.5" asChild>
              {/* Carries the asset through, so the check-out page opens on this asset instead of a blank search. */}
              <Link to={`/check-in-out?asset=${encodeURIComponent(asset.assetTag)}${isOut ? "" : "&action=checkout"}`}>
                {isOut ? <Undo2 className="size-3.5" /> : <ArrowLeftRight className="size-3.5" />}
                {isOut ? "Return" : "Check Out"}
              </Link>
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-3">
        <Card className="gap-0 p-0 lg:col-span-2">
          <TabsNav tabs={tabs} value={tab} onChange={setTab} ariaLabel="Asset sections" layoutId="asset-detail-tabs" />
          <CardContent className="p-4 sm:p-5">
            {tab === "overview" && (
              <motion.div key="overview" variants={fadeRise} initial="initial" animate="animate" className="space-y-5">
                <dl className="grid grid-cols-2 gap-x-4 gap-y-4 text-sm sm:grid-cols-3">
                  <Fact label="Asset type" value={asset.categoryName} />
                  <Fact label="Vendor" value={asset.vendorName} />
                  <Fact label="Brand" value={asset.brand} />
                  <Fact label="Model" value={asset.model} />
                  <Fact label="Serial number" value={asset.serialNumber} mono />
                  <Fact label="Purchase date" value={formatDate(asset.purchaseDate)} />
                  <Fact label="Warranty expiry" value={formatDate(asset.warrantyExpiry)} />
                  {canViewValuation && (
                    <>
                      <Fact label="Purchase price" value={formatCurrency(asset.purchasePrice, org?.currency, org?.currencySymbol)} />
                      <Fact
                        label="Current value"
                        value={currentValue == null ? null : formatCurrency(currentValue, org?.currency, org?.currencySymbol)}
                        hint={valueIsEstimate ? "est." : undefined}
                      />
                    </>
                  )}
                </dl>
                {asset.description && (
                  <div>
                    <p className="text-xs text-muted-foreground">Description</p>
                    <p className="mt-1 max-w-prose text-sm text-foreground">{asset.description}</p>
                  </div>
                )}
                {asset.notes && <div className="rounded-lg border border-border bg-muted/30 p-3 text-sm text-muted-foreground">{asset.notes}</div>}
              </motion.div>
            )}

            {tab === "history" && (
              <motion.div key="history" variants={fadeRise} initial="initial" animate="animate">
                {history.isLoading ? (
                  <ActivityListSkeleton rows={3} />
                ) : history.isError ? (
                  <ErrorState size="compact" title="Couldn't load the history" onRetry={() => history.refetch()} retrying={history.isFetching} />
                ) : history.data && history.data.length > 0 ? (
                  <HistoryTimeline entries={history.data} />
                ) : (
                  <EmptyState
                    icon={History}
                    size="compact"
                    title="No check-outs yet"
                    description="Each time this asset goes out to someone and comes back, it is recorded here."
                    action={
                      canCheckInOut && asset.status === "available" ? (
                        <Button variant="outline" size="sm" asChild>
                          <Link to={`/check-in-out?asset=${encodeURIComponent(asset.assetTag)}&action=checkout`}>Check it out</Link>
                        </Button>
                      ) : undefined
                    }
                  />
                )}
              </motion.div>
            )}

            {tab === "service-history" && hasServiceHistory && (
              <motion.div key="service" variants={fadeRise} initial="initial" animate="animate">
                <ServiceHistoryTab assetId={asset.id} assetName={asset.name} assetTag={asset.assetTag} />
              </motion.div>
            )}

            {tab === "maintenance" && (
              <motion.div key="maintenance" variants={fadeRise} initial="initial" animate="animate">
                {maintenance.isLoading ? (
                  <ActivityListSkeleton rows={3} />
                ) : maintenance.isError ? (
                  <ErrorState size="compact" title="Couldn't load maintenance" onRetry={() => maintenance.refetch()} retrying={maintenance.isFetching} />
                ) : maintenance.data && maintenance.data.length > 0 ? (
                  <MaintenanceTimeline records={maintenance.data} />
                ) : (
                  <EmptyState icon={Wrench} size="compact" title="No maintenance yet" description="Scheduled and completed work on this asset is listed here." />
                )}
              </motion.div>
            )}
          </CardContent>
        </Card>

        <div className="flex flex-col gap-4">
          {(canViewValuation && retained != null) || warrantyDays != null ? (
            <DashboardCard title="Value and warranty">
              <div className="space-y-4">
                {canViewValuation && retained != null && (
                  <div>
                    <div className="flex items-center gap-3">
                      <IconTile icon={Wallet} className="size-9" />
                      <div className="min-w-0">
                        <p className="text-xl leading-tight font-semibold tracking-tight text-foreground tabular-nums">
                          {formatCurrency(current, org?.currency, org?.currencySymbol)}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {valueIsEstimate ? "Estimated value" : "Current value"}, bought for{" "}
                          {formatCurrency(asset.purchasePrice, org?.currency, org?.currencySymbol)}
                        </p>
                      </div>
                    </div>
                    <p className="mt-3 mb-1.5 text-[11px] text-muted-foreground">Value retained</p>
                    <Meter percent={retained} tone={retained < 25 ? "warning" : "brand"} />
                  </div>
                )}
                {warrantyDays != null && (
                  <div className="flex items-center gap-3 rounded-xl bg-muted/50 p-3">
                    <IconTile
                      icon={warrantyDays < 0 ? ShieldAlert : ShieldCheck}
                      tone={warrantyDays < 0 ? "neutral" : warrantyDays <= 30 ? "warning" : "brand"}
                      className="size-9"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-foreground">
                        {warrantyDays < 0 ? "Warranty expired" : warrantyDays === 0 ? "Warranty ends today" : `${warrantyDays} days of warranty left`}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {warrantyDays < 0 ? "Ended" : "Ends"} {formatDate(asset.warrantyExpiry)}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </DashboardCard>
          ) : null}

          <Card className="h-fit">
            <CardContent className="flex flex-col items-center gap-3 p-6">
              <LabelPreview format={org?.labelFormat ?? "qr_only"} orgName={org?.name ?? ""} logoSrc={logoSrc} assetTag={asset.assetTag} />
              {!org?.labelFormat && (
                <p className="text-center text-[11px] text-muted-foreground">
                  Showing a default QR preview. Choose a label format in Settings to match what prints.
                </p>
              )}
            </CardContent>
          </Card>

          <AssetGallery asset={asset} canEdit={canEdit} />
        </div>
      </div>

      {canEditIdentity && <CorrectTagDialog asset={asset} open={correctTagOpen} onOpenChange={setCorrectTagOpen} />}
    </div>
  );
}

function FactChip({ icon: Icon, label, avatar, muted = false }: { icon: typeof MapPin; label: string; avatar?: string; muted?: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex h-7 max-w-full items-center gap-1.5 rounded-full bg-muted pr-2.5 text-xs font-medium ring-1 ring-foreground/[0.06] ring-inset",
        avatar ? "pl-1" : "pl-2.5",
        muted ? "text-muted-foreground" : "text-foreground"
      )}
    >
      {avatar ? (
        <span className="flex size-5 items-center justify-center rounded-full bg-foreground/10 text-[9px] font-semibold text-foreground">{getInitials(avatar)}</span>
      ) : (
        <Icon className="size-3 text-muted-foreground" />
      )}
      <span className="truncate">{label}</span>
    </span>
  );
}

function Fact({ label, value, mono = false, hint }: { label: string; value: string | null | undefined; mono?: boolean; hint?: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className={cn("mt-1 truncate font-medium text-foreground", mono && "font-mono text-[13px]")} title={value ?? undefined}>
        {value || "-"}
        {hint && value && <span className="ml-1 text-xs font-normal text-muted-foreground">({hint})</span>}
      </dd>
    </div>
  );
}

/** Check-out history as a dated rail: who had it, for how long, and in what shape it came back. */
function HistoryTimeline({ entries }: { entries: AssetAssignment[] }) {
  return (
    <ol className="relative">
      {entries.map((h, index) => {
        const open = !h.returnedAt;
        const isLast = index === entries.length - 1;
        return (
          <li key={h.id} className="relative flex gap-3 pb-5 last:pb-0">
            <div className="relative flex w-3 shrink-0 justify-center">
              <span className={cn("relative z-10 mt-1.5 size-2.5 rounded-full ring-4 ring-card", open ? "bg-(--viz-blue)" : "bg-(--viz-aqua)")} />
              {!isLast && <span className="absolute top-4 bottom-[-4px] w-px bg-border" aria-hidden />}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                <p className="text-[13px] text-foreground">
                  <span className="font-semibold">{h.userName ?? "Unknown user"}</span>
                  <span className="text-muted-foreground"> {open ? "has it" : "had it"}</span>
                </p>
                <p className="text-xs text-muted-foreground tabular-nums" title={formatDateTime(h.assignedAt)}>
                  {formatRelativeTime(h.assignedAt)}
                </p>
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                Out {formatDateTime(h.assignedAt)}
                {h.returnedAt ? ` · Back ${formatDateTime(h.returnedAt)}` : h.expectedReturnDate ? ` · Due ${formatDate(h.expectedReturnDate)}` : " · Open-ended"}
              </p>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                <span>Out as</span>
                <ConditionBadge condition={h.conditionOut} />
                {h.conditionIn && (
                  <>
                    <span>, back as</span>
                    <ConditionBadge condition={h.conditionIn} />
                  </>
                )}
                {open && <span className="ml-1 rounded-full bg-blue-500/10 px-2 py-0.5 font-medium text-blue-700 dark:text-blue-400">Not yet returned</span>}
              </div>
              {h.notes && <p className="mt-1.5 text-xs text-muted-foreground">{h.notes}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function MaintenanceTimeline({ records }: { records: MaintenanceRecord[] }) {
  return (
    <ol className="relative">
      {records.map((m, index) => {
        const isLast = index === records.length - 1;
        const done = m.status === "completed";
        return (
          <li key={m.id} className="relative flex gap-3 pb-5 last:pb-0">
            <div className="relative flex w-3 shrink-0 justify-center">
              <span className={cn("relative z-10 mt-1.5 size-2.5 rounded-full ring-4 ring-card", done ? "bg-(--viz-aqua)" : m.status === "cancelled" ? "bg-(--viz-gray)" : "bg-(--viz-yellow)")} />
              {!isLast && <span className="absolute top-4 bottom-[-4px] w-px bg-border" aria-hidden />}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
                <p className="text-[13px] font-semibold text-foreground">{m.title}</p>
                <MaintenanceStatusBadge status={m.status} />
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                Scheduled {formatDate(m.scheduledDate)}
                {m.completedDate && ` · Completed ${formatDate(m.completedDate)}`}
                {m.technicianName && ` · ${m.technicianName}`}
              </p>
              {m.description && <p className="mt-1.5 text-xs text-muted-foreground">{m.description}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** Mirrors the loaded layout: trail, identity header, tabbed card and side column. */
function DetailSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading asset">
      <Skeleton className="mb-3 h-3.5 w-40" />
      <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex gap-4">
          <Skeleton className="size-16 shrink-0 rounded-xl sm:size-20" />
          <div className="space-y-2 pt-1">
            <div className="flex items-center gap-2">
              <Skeleton className="h-6 w-48" />
              <Skeleton className="h-5 w-20 rounded-full" />
            </div>
            <Skeleton className="h-3.5 w-64" />
            <div className="flex gap-1.5 pt-1">
              <Skeleton className="h-7 w-28 rounded-full" />
              <Skeleton className="h-7 w-24 rounded-full" />
            </div>
          </div>
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-7 w-20" />
          <Skeleton className="h-7 w-16" />
          <Skeleton className="h-7 w-24" />
        </div>
      </div>
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-3">
        <Card className="gap-0 p-0 lg:col-span-2">
          <div className="flex gap-4 border-b border-border px-4">
            <Skeleton className="my-3.5 h-4 w-16" />
            <Skeleton className="my-3.5 h-4 w-14" />
            <Skeleton className="my-3.5 h-4 w-24" />
          </div>
          <div className="grid grid-cols-2 gap-4 p-5 sm:grid-cols-3">
            {Array.from({ length: 9 }).map((_, i) => (
              <div key={i} className="space-y-1.5">
                <Skeleton className="h-3 w-16" />
                <Skeleton className="h-4 w-24" />
              </div>
            ))}
          </div>
        </Card>
        <div className="flex flex-col gap-4">
          <Card className="gap-0 p-5">
            <Skeleton className="mb-4 h-4 w-32" />
            <Skeleton className="h-9 w-full rounded-xl" />
            <Skeleton className="mt-3 h-2 w-full rounded-full" />
          </Card>
          <Card className="gap-0 p-6">
            <Skeleton className="mx-auto h-28 w-28 rounded-lg" />
          </Card>
        </div>
      </div>
    </div>
  );
}
