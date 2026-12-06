import { requireAdmin } from "@/lib/auth/guards";

// This route is fully dynamic: per-request DB reads, date-driven content, session state.
export const instant = false;


export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  await requireAdmin();
  return children;
}
