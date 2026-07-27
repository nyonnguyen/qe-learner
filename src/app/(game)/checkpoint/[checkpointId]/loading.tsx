// Skeleton hiển thị NGAY khi click Link vào /checkpoint/[checkpointId]
// (docs/DESIGN.md §55.1) — không gọi API/DB, chỉ markup tĩnh. Kích thước/
// khoảng cách khớp `checkpoint-client.tsx` (header + khung câu hỏi).
export default function CheckpointLoading() {
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6" aria-busy="true">
      <header className="flex flex-col gap-2">
        <div className="h-4 w-40 animate-pulse rounded-xl bg-muted" />
        <div className="h-8 w-72 max-w-full animate-pulse rounded-xl bg-muted" />
      </header>
      <div className="flex flex-col gap-2">
        <div className="h-32 w-full animate-pulse rounded-xl bg-muted" />
        <div className="h-32 w-full animate-pulse rounded-xl bg-muted" />
      </div>
    </div>
  );
}
