import { auth } from "@/lib/auth";
import { isAdminEmail } from "@/lib/auth/admin";
import { RoomsPageClient } from "./rooms-page-client";

// /rooms — "Nhóm thảo luận" (docs/DESIGN.md §59.5). Every learner sees the rooms
// they are a member of; only an admin sees the link to create/manage rooms
// (creation itself is admin-only at the API level too — §59.8).
export default async function RoomsPage() {
  const session = await auth();
  return <RoomsPageClient isAdmin={isAdminEmail(session?.user?.email)} />;
}
