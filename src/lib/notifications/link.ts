// Deep-link safety for notifications (docs/DESIGN.md §59.4).
//
// An admin types the link, but the notification renders in OTHER learners'
// browsers — so it is untrusted input on the way out, not just on the way in.
// Without this gate, `javascript:...` in `href` is stored XSS and
// `//evil.example` is a one-click open redirect that looks like an internal
// link. Enforced BOTH at write time (`POST /api/admin/notifications` -> 400)
// and at render time (unsafe href -> plain text, never an `<a>`), because
// either layer alone can be bypassed by a future caller.

/** Route prefixes a notification is allowed to point at. Every entry is a real
 * route in this app (see `src/app/(game)`), so an accepted link can never
 * 404-by-design. */
const ALLOWED_PREFIXES = [
  "/map",
  "/planet/",
  "/module/",
  "/dlc",
  "/checkpoint/",
  "/profile",
  "/rooms",
  "/notifications",
  "/settings",
  "/help",
] as const;

/** Control chars (NUL, newlines, DEL) — never legitimate in a deep link, and
 * they let an attacker smuggle a payload past naive prefix checks. */
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

export function isSafeInternalHref(href: unknown): href is string {
  if (typeof href !== "string") return false;
  const value = href.trim();

  if (value.length === 0 || value.length > 300) return false;
  // Must be root-relative. This single check already rejects
  // `javascript:alert(1)`, `data:...`, `http://evil`, `mailto:` — none start
  // with "/".
  if (!value.startsWith("/")) return false;
  // Protocol-relative (`//evil.example/x`) IS root-relative but navigates
  // off-site. Backslash variants (`/\evil.example`) are normalized to `//` by
  // some browsers, so reject backslashes outright.
  if (value.startsWith("//") || value.includes("\\")) return false;
  // Path traversal / encoded traversal has no legitimate use in a hand-written
  // deep link and can escape the allowlist prefixes.
  if (value.includes("..") || /%2e%2e/i.test(value)) return false;
  if (CONTROL_CHARS.test(value)) return false;

  const pathOnly = value.split(/[?#]/)[0];
  return ALLOWED_PREFIXES.some(
    (prefix) => pathOnly === prefix || pathOnly.startsWith(prefix.endsWith("/") ? prefix : `${prefix}/`)
  );
}

/** Returns the href only if it is safe, else `null` — the shape render code
 * wants (`safeHref(x) ?? <plain text>`). */
export function safeInternalHref(href: unknown): string | null {
  return isSafeInternalHref(href) ? href.trim() : null;
}
