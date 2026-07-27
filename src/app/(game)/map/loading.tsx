// Skeleton hiển thị NGAY khi click Link vào /map, trong lúc chờ RSC render
// trang đích (docs/DESIGN.md §55.1) — không gọi API/DB, chỉ markup tĩnh.
// Kích thước/khoảng cách khớp `map-page-client.tsx` (header + `PlanetMap`
// khung `aspect-[16/10]`) để không bị "nhảy" layout khi nội dung thật vào.
export default function MapLoading() {
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6" aria-busy="true">
      <header className="flex flex-col gap-2">
        <div className="h-8 w-64 animate-pulse rounded-xl bg-muted" />
        <div className="h-5 w-full max-w-md animate-pulse rounded-xl bg-muted" />
      </header>
      <div className="aspect-[16/10] w-full animate-pulse rounded-3xl bg-muted" />
    </div>
  );
}
