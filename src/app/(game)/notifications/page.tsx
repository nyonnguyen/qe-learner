import { NotificationsPageClient } from "./notifications-page-client";

// /notifications (docs/DESIGN.md §59.4) — the learner's own inbox: admin
// messages, admin recommendations (deep-linked straight to the module),
// automatic system events, and coalesced unread-room pings.
//
// `middleware.ts` (matcher "/notifications/:path*") guarantees a session; the
// API route scopes every read to `session.user.id`, so there is nothing to gate
// here beyond that.
export default function NotificationsPage() {
  return <NotificationsPageClient />;
}
