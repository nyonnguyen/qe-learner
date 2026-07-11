// Admin allowlist (docs/DESIGN.md §26.2/§26.5) — `ADMIN_EMAILS` env,
// comma-separated, mirrors the casual env-parsing style already used for
// `ENABLE_DEV_LOGIN` (src/lib/auth/index.ts): no Role/RBAC table, just an
// allowlist good enough for 1 small admin tool (mã gia hạn AI).
export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const allowlist = (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
  return allowlist.includes(email.trim().toLowerCase());
}
