import { getSessionUser } from "@/lib/auth";
import { AdminDashboardClient } from "@/components/admin/AdminDashboardClient";

export const dynamic = "force-dynamic";

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ order?: string }>;
}) {
  const user = await getSessionUser();
  const params = await searchParams;
  return <AdminDashboardClient initialUser={user} initialOrderQuery={params.order} />;
}
