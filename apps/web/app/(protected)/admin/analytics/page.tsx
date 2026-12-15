import PageHeader from "@/components/shared/PageHeader";
import AdminAnalyticsView from "@/components/admin/AdminAnalyticsView";
import { serverApiJson } from "@/lib/server-api";
import type { ApiRow } from "@/files/api-shapes";

export default async function AdminAnalyticsPage() {
  const { data, status } = await serverApiJson<ApiRow>("admin/analytics");
  if (status !== 200 || !data) throw new Error(`Could not load analytics (${status}).`);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Administration"
        title="Reports"
        description="Aggregated from the platform's own records. Figures cover the most recent records available, not an estimate."
      />
      <AdminAnalyticsView data={data} />
    </div>
  );
}
