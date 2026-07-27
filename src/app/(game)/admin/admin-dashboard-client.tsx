"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery } from "@tanstack/react-query";
import { CircleDot, Send, Users } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { LearnerRow } from "@/lib/admin/learners";
import { formatLastSeen } from "@/lib/presence";
import { cn } from "@/lib/utils";

// Client half of /admin (docs/DESIGN.md §59.6). Tiếng Việt only (§59.7).
//
// Tìm kiếm + sort ở client: một cohort đào tạo nội bộ là hàng trăm học viên,
// không phải hàng triệu — phân trang server là phức tạp không tương xứng.

export interface RecommendTarget {
  href: string;
  label: string;
  group: string;
}

type SortKey = "name" | "xp" | "progress" | "lastSeen";

const REFRESH_MS = 20_000;

export function AdminDashboardClient({
  initialLearners,
  targets,
}: {
  initialLearners: LearnerRow[];
  targets: RecommendTarget[];
}) {
  const { data } = useQuery({
    queryKey: ["admin-learners"],
    queryFn: async () => {
      const response = await fetch("/api/admin/learners");
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return (await response.json()) as { learners: LearnerRow[]; stats: Record<string, number> };
    },
    // Cột "online" phải sống — nhưng dữ liệu ban đầu đã render server-side nên
    // không có màn hình trống lúc mount.
    initialData: { learners: initialLearners, stats: computeStats(initialLearners) },
    refetchInterval: REFRESH_MS,
  });

  const learners = data.learners;
  const [query, setQuery] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("lastSeen");
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const filtered = needle
      ? learners.filter(
          (l) =>
            (l.name ?? "").toLowerCase().includes(needle) ||
            (l.email ?? "").toLowerCase().includes(needle) ||
            (l.currentModuleId ?? "").toLowerCase().includes(needle)
        )
      : learners;
    const sorted = [...filtered].sort((a, b) => {
      switch (sortKey) {
        case "name":
          return (a.name ?? a.email ?? "").localeCompare(b.name ?? b.email ?? "");
        case "xp":
          return b.xp - a.xp;
        case "progress":
          return b.completionPercent - a.completionPercent;
        case "lastSeen":
        default:
          // Online trước, rồi tới người hoạt động gần nhất — thứ tự admin cần
          // khi mở trang để biết "ai đang học lúc này".
          if (a.online !== b.online) return a.online ? -1 : 1;
          return (b.lastSeenAt ?? "").localeCompare(a.lastSeenAt ?? "");
      }
    });
    return sorted;
  }, [learners, query, sortKey]);

  const stats = data.stats;

  function toggle(userId: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(userId)) next.delete(userId);
      else next.add(userId);
      return next;
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Tổng học viên" value={stats.total} />
        <StatCard label="Đang online" value={stats.online} accent />
        <StatCard label="Đã bắt đầu học" value={stats.started} />
        <StatCard label="Tổng XP" value={stats.totalXp} />
      </dl>

      <NotifyForm
        targets={targets}
        selectedUserIds={[...selected]}
        onSent={() => setSelected(new Set())}
        learners={learners}
      />

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 font-heading text-lg font-semibold">
            <Users className="size-4" aria-hidden />
            Học viên ({visible.length})
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <label className="text-sm">
              <span className="sr-only">Tìm học viên</span>
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Tìm theo tên / email / module"
                className="w-56 rounded-md border border-input bg-background px-3 py-1.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </label>
            <label className="text-sm">
              <span className="sr-only">Sắp xếp</span>
              <select
                value={sortKey}
                onChange={(event) => setSortKey(event.target.value as SortKey)}
                className="rounded-md border border-input bg-background px-2 py-1.5 text-sm"
              >
                <option value="lastSeen">Hoạt động gần nhất</option>
                <option value="name">Tên</option>
                <option value="xp">XP</option>
                <option value="progress">% hoàn thành</option>
              </select>
            </label>
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full min-w-[860px] text-sm">
            <caption className="sr-only">Danh sách học viên với trạng thái online và tiến độ</caption>
            <thead className="bg-muted/50 text-left">
              <tr>
                <th scope="col" className="p-2">
                  <span className="sr-only">Chọn</span>
                </th>
                <th scope="col" className="p-2">Học viên</th>
                <th scope="col" className="p-2">Trạng thái</th>
                <th scope="col" className="p-2">Đang học</th>
                <th scope="col" className="p-2">XP</th>
                <th scope="col" className="p-2">Hoàn thành</th>
                <th scope="col" className="p-2">Huy hiệu</th>
                <th scope="col" className="p-2">Checkpoint trượt</th>
                <th scope="col" className="p-2">Chi tiết</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((learner) => (
                <tr key={learner.id} className="border-t border-border">
                  <td className="p-2">
                    <input
                      type="checkbox"
                      checked={selected.has(learner.id)}
                      onChange={() => toggle(learner.id)}
                      aria-label={`Chọn ${learner.name ?? learner.email ?? learner.id}`}
                    />
                  </td>
                  <td className="p-2">
                    <span className="block font-medium">{learner.name ?? "(chưa có tên)"}</span>
                    <span className="block text-xs text-muted-foreground">{learner.email ?? learner.id}</span>
                  </td>
                  <td className="p-2">
                    <span className={cn("flex items-center gap-1.5", learner.online ? "text-emerald-500" : "text-muted-foreground")}>
                      <CircleDot className="size-3.5" aria-hidden />
                      {learner.online ? "Online" : formatLastSeen(learner.lastSeenAt)}
                    </span>
                  </td>
                  <td className="p-2 text-muted-foreground">
                    {learner.online && learner.currentModuleTitle ? learner.currentModuleTitle : "—"}
                  </td>
                  <td className="p-2 tabular-nums">{learner.xp}</td>
                  <td className="p-2 tabular-nums">
                    {learner.completedModules} module ({learner.completionPercent}%)
                    {learner.inProgressModules > 0 ? (
                      <span className="block text-xs text-muted-foreground">
                        {learner.inProgressModules} đang làm
                      </span>
                    ) : null}
                  </td>
                  <td className="p-2 tabular-nums">{learner.badgeCount}</td>
                  <td className={cn("p-2 tabular-nums", learner.failedCheckpoints > 0 && "text-amber-500")}>
                    {learner.failedCheckpoints}
                  </td>
                  <td className="p-2">
                    <Link href={`/admin/learners/${learner.id}`} className="text-primary underline-offset-2 hover:underline">
                      Xem
                    </Link>
                  </td>
                </tr>
              ))}
              {visible.length === 0 ? (
                <tr>
                  <td colSpan={9} className="p-4 text-center text-muted-foreground">
                    Không có học viên nào khớp tìm kiếm.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function computeStats(learners: LearnerRow[]) {
  return {
    total: learners.length,
    online: learners.filter((l) => l.online).length,
    started: learners.filter((l) => l.completedModules > 0 || l.inProgressModules > 0).length,
    totalXp: learners.reduce((sum, l) => sum + l.xp, 0),
  };
}

function StatCard({ label, value, accent }: { label: string; value: number; accent?: boolean }) {
  return (
    <div className={cn("rounded-xl border p-3", accent ? "border-primary/40 bg-primary/5" : "border-border bg-card/40")}>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="font-heading text-2xl font-semibold tabular-nums">{value}</dd>
    </div>
  );
}

/** Gửi thông báo / recommend (§59.4). `RECOMMENDATION` khi có link, ngược lại
 * `ADMIN_MESSAGE` — server quyết định type, form chỉ gửi dữ liệu. */
export function NotifyForm({
  targets,
  selectedUserIds,
  learners,
  onSent,
}: {
  targets: RecommendTarget[];
  selectedUserIds: string[];
  learners: LearnerRow[];
  onSent: () => void;
}) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [linkHref, setLinkHref] = useState("");
  const [toAll, setToAll] = useState(true);

  const send = useMutation({
    mutationFn: async () => {
      const response = await fetch("/api/admin/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          body,
          linkHref: linkHref || null,
          target: toAll ? "all" : selectedUserIds,
        }),
      });
      const json = await response.json().catch(() => null);
      if (!response.ok) throw new Error(json?.error ?? `HTTP ${response.status}`);
      return json as { created: number; type: string };
    },
    onSuccess: () => {
      setTitle("");
      setBody("");
      setLinkHref("");
      onSent();
    },
  });

  const recipientLabel = toAll
    ? `toàn bộ ${learners.length} học viên`
    : selectedUserIds.length > 0
      ? `${selectedUserIds.length} học viên đã chọn`
      : "chưa chọn học viên nào";

  const canSend = title.trim().length > 0 && body.trim().length > 0 && (toAll || selectedUserIds.length > 0);

  return (
    <section className="rounded-xl border border-border bg-card/40 p-4">
      <h2 className="font-heading text-lg font-semibold">Gửi thông báo / gợi ý bài học</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Có link bài học → học viên nhận “Gợi ý” bấm vào là tới thẳng phần học đó. Không có link → thông báo thường.
      </p>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm">
          Tiêu đề
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={200}
            className="rounded-md border border-input bg-background px-3 py-2 outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Link bài học (tuỳ chọn)
          <select
            value={linkHref}
            onChange={(event) => setLinkHref(event.target.value)}
            className="rounded-md border border-input bg-background px-3 py-2"
          >
            <option value="">— Không có link —</option>
            {groupTargets(targets).map(([group, items]) => (
              <optgroup key={group} label={group}>
                {items.map((target) => (
                  <option key={target.href} value={target.href}>
                    {target.label}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm sm:col-span-2">
          Nội dung
          <textarea
            value={body}
            onChange={(event) => setBody(event.target.value)}
            rows={3}
            maxLength={4000}
            className="resize-y rounded-md border border-input bg-background px-3 py-2 outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-4">
        <label className="flex items-center gap-2 text-sm">
          <input type="radio" name="notify-target" checked={toAll} onChange={() => setToAll(true)} />
          Toàn bộ học viên
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="radio" name="notify-target" checked={!toAll} onChange={() => setToAll(false)} />
          Chỉ học viên đã tick trong bảng
        </label>
        <span className="text-xs text-muted-foreground">Người nhận: {recipientLabel}</span>
      </div>

      <div className="mt-3 flex items-center gap-3">
        <Button onClick={() => send.mutate()} disabled={!canSend || send.isPending} className="gap-1.5">
          <Send className="size-4" aria-hidden />
          {send.isPending ? "Đang gửi…" : "Gửi"}
        </Button>
        {send.isError ? <span className="text-sm text-destructive">{(send.error as Error).message}</span> : null}
        {send.isSuccess ? (
          <span className="text-sm text-emerald-500">
            Đã gửi tới {send.data.created} học viên ({send.data.type === "RECOMMENDATION" ? "gợi ý bài học" : "thông báo"}).
          </span>
        ) : null}
      </div>
    </section>
  );
}

function groupTargets(targets: RecommendTarget[]): [string, RecommendTarget[]][] {
  const groups = new Map<string, RecommendTarget[]>();
  for (const target of targets) {
    const list = groups.get(target.group);
    if (list) list.push(target);
    else groups.set(target.group, [target]);
  }
  return [...groups.entries()];
}
