// Presence — pure helpers (docs/DESIGN.md §59.3).
//
// Deliberately dependency-free (no prisma, no next) so the SAME functions run
// in the heartbeat route, in the admin dashboard server component, and in unit
// tests. Anything touching the DB lives in the route itself.

/** A learner counts as "online" if their last heartbeat is within this window.
 * 3 minutes = ~7x the 25s client heartbeat interval, so a single dropped
 * request (or a slow tab) never flips someone to "offline" spuriously. */
export const PRESENCE_WINDOW_MS = 3 * 60_000;

export function isOnline(lastSeenAt: Date | string | null | undefined, now: Date = new Date()): boolean {
  if (!lastSeenAt) return false;
  const seen = lastSeenAt instanceof Date ? lastSeenAt : new Date(lastSeenAt);
  const ms = seen.getTime();
  if (Number.isNaN(ms)) return false;
  // A future timestamp (clock skew between app instances) still counts as
  // online — it's fresher than now, not staler.
  return now.getTime() - ms < PRESENCE_WINDOW_MS;
}

/**
 * Which module is the user looking at, judged from the request path ONLY.
 *
 * The client sends its `pathname`, never a moduleId — a client that could name
 * the moduleId directly could claim to be anywhere, and this value is shown to
 * admins as fact. Unknown/non-module pages (`/map`, `/profile`, `/rooms`, ...)
 * return `null`, which is a meaningful answer ("online but not in a module"),
 * not a failure.
 */
export function moduleIdFromPath(path: string | null | undefined): string | null {
  if (!path || typeof path !== "string") return null;
  // Strip query/hash and any trailing slash before matching.
  const clean = path.split(/[?#]/)[0].replace(/\/+$/, "");
  // `/module/<id>` (main planets) and `/dlc/module/<id>` (DLC, §46) are the
  // only two module-player routes in the app.
  const match = /^\/(?:dlc\/)?module\/([^/]+)$/.exec(clean);
  if (!match) return null;
  const id = decodeURIComponent(match[1]);
  // Guard against absurd values being written to the DB from a hostile client.
  return id.length > 0 && id.length <= 100 ? id : null;
}

/** Human-friendly "5 phút trước" for the admin table. Pure, so it's testable
 * and renders identically on server and client (no `Intl.RelativeTimeFormat`
 * locale surprises). */
export function formatLastSeen(lastSeenAt: Date | string | null | undefined, now: Date = new Date()): string {
  if (!lastSeenAt) return "chưa bao giờ";
  const seen = lastSeenAt instanceof Date ? lastSeenAt : new Date(lastSeenAt);
  if (Number.isNaN(seen.getTime())) return "chưa bao giờ";
  const diffMs = now.getTime() - seen.getTime();
  if (diffMs < 60_000) return "vừa xong";
  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 60) return `${minutes} phút trước`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} giờ trước`;
  const days = Math.floor(hours / 24);
  return `${days} ngày trước`;
}
