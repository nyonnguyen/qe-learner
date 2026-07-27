// Skeleton hiển thị NGAY khi click Link vào /planet/[slug] (docs/DESIGN.md
// §55.1) — không gọi API/DB, chỉ markup tĩnh. Kích thước/khoảng cách khớp
// `planet-page-client.tsx` (link back, header, 1 level với vài module row).
export default function PlanetLoading() {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-8" aria-busy="true">
      <div className="h-4 w-32 animate-pulse rounded-xl bg-muted" />
      <header className="flex flex-col gap-2">
        <div className="h-1.5 w-16 animate-pulse rounded-full bg-muted" />
        <div className="h-8 w-56 animate-pulse rounded-xl bg-muted" />
        <div className="h-5 w-full max-w-sm animate-pulse rounded-xl bg-muted" />
      </header>
      <section className="flex flex-col gap-3">
        <div className="flex flex-col gap-1.5">
          <div className="h-5 w-40 animate-pulse rounded-xl bg-muted" />
          <div className="h-4 w-full max-w-xs animate-pulse rounded-xl bg-muted" />
        </div>
        <div className="flex flex-col gap-2">
          <div className="h-14 w-full animate-pulse rounded-xl bg-muted" />
          <div className="h-14 w-full animate-pulse rounded-xl bg-muted" />
          <div className="h-14 w-full animate-pulse rounded-xl bg-muted" />
        </div>
      </section>
    </div>
  );
}
