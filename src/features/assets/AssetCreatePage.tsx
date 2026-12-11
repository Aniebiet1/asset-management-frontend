import { PageHeader } from "@/components/common/PageHeader";
import { PageBreadcrumbs } from "@/components/common/PageBreadcrumbs";
import { AssetForm } from "@/features/assets/components/AssetForm";

export function AssetCreatePage() {
  return (
    <div className="mx-auto w-full max-w-4xl">
      <PageBreadcrumbs items={[{ label: "Assets", href: "/assets" }, { label: "New asset" }]} />
      <PageHeader title="New Asset" description="Register a new asset with its asset type, location and purchase details." />
      <AssetForm />
    </div>
  );
}
