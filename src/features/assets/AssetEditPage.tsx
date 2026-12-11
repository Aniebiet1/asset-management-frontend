import { Link, useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/common/PageHeader";
import { PageBreadcrumbs } from "@/components/common/PageBreadcrumbs";
import { ErrorState } from "@/components/common/ErrorState";
import { Skeleton } from "@/components/ui/skeleton";
import { AssetForm } from "@/features/assets/components/AssetForm";
import { useAssetQuery } from "@/features/assets/api";

export function AssetEditPage() {
  const { id } = useParams();
  const { data: asset, isLoading, isError, refetch, isFetching } = useAssetQuery(id);

  return (
    <div className="mx-auto w-full max-w-4xl">
      <PageBreadcrumbs
        items={[
          { label: "Assets", href: "/assets" },
          { label: asset?.name ?? "Asset", href: id ? `/assets/${id}` : "/assets" },
          { label: "Edit" },
        ]}
      />
      <PageHeader title="Edit Asset" description="Update this asset's details." />
      {isLoading ? (
        <div className="space-y-4" aria-busy="true" aria-label="Loading asset">
          <Skeleton className="h-10 w-full" />
          <div className="grid gap-4 sm:grid-cols-2">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="space-y-1.5">
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-9 w-full" />
              </div>
            ))}
          </div>
        </div>
      ) : isError || !asset ? (
        <Card>
          <ErrorState
            title={isError ? "Couldn't load this asset" : "Asset not found"}
            onRetry={isError ? () => refetch() : undefined}
            retrying={isFetching}
          />
          <div className="-mt-10 pb-8 text-center">
            <Button variant="link" asChild>
              <Link to="/assets">Back to assets</Link>
            </Button>
          </div>
        </Card>
      ) : (
        <AssetForm asset={asset} />
      )}
    </div>
  );
}
