// Skeleton hiển thị NGAY khi click Link vào /module/[id] (docs/DESIGN.md
// §55.1) — không gọi API/DB, chỉ markup tĩnh. Kích thước/khoảng cách khớp
// `module-player-client.tsx` (link back, thanh tiến độ, khung hoạt động).
export default function ModuleLoading() {
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6" aria-busy="true">
      <div className="h-4 w-32 animate-pulse rounded-xl bg-muted" />
      <div className="flex flex-col gap-2">
        <div className="h-4 w-40 animate-pulse rounded-xl bg-muted" />
        <div className="h-2 w-full animate-pulse rounded-full bg-muted" />
      </div>
      <div className="h-64 w-full animate-pulse rounded-xl bg-muted" />
    </div>
  );
}
