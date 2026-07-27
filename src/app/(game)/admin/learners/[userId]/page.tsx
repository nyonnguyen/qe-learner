import Link from "next/link";
import { ArrowLeft, CircleDot } from "lucide-react";

import { requireAdmin } from "@/lib/admin/learners";
import { getLearnerDetail } from "@/lib/admin/learner-detail";
import { formatLastSeen } from "@/lib/presence";
import { cn } from "@/lib/utils";
import { RecommendPanel } from "./recommend-panel";

// /admin/learners/[userId] (docs/DESIGN.md §59.6) — chi tiết 1 học viên để
// quyết định recommend gì. Cố ý làm nổi bật tín hiệu XẤU (module đang dở,
// checkpoint trượt) vì đó mới là thứ hành động được.
export default async function LearnerDetailPage({ params }: { params: Promise<{ userId: string }> }) {
  const gate = await requireAdmin();
  if (!gate.ok) {
    return (
      <div className="mx-auto max-w-2xl">
        <p className="text-muted-foreground">
          {gate.status === 401 ? "Bạn cần đăng nhập để xem trang này." : "Không có quyền truy cập."}
        </p>
      </div>
    );
  }

  const { userId } = await params;
  const learner = await getLearnerDetail(userId);
  if (!learner) {
    return (
      <div className="mx-auto max-w-2xl">
        <p className="text-muted-foreground">Không tìm thấy học viên này.</p>
      </div>
    );
  }

  const failedCheckpoints = learner.checkpoints.filter((c) => !c.passed);
  const inProgress = learner.planets
    .flatMap((p) => p.levels.flatMap((l) => l.modules))
    .filter((m) => m.status === "IN_PROGRESS");

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6">
      <Link href="/admin" className="flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden />
        Bảng điều khiển Admin
      </Link>

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-semibold">{learner.name ?? "(chưa có tên)"}</h1>
          <p className="text-muted-foreground">{learner.email ?? learner.id}</p>
          <p className={cn("mt-1 flex items-center gap-1.5 text-sm", learner.online ? "text-emerald-500" : "text-muted-foreground")}>
            <CircleDot className="size-3.5" aria-hidden />
            {learner.online
              ? learner.currentModuleId
                ? `Online — đang ở module ${learner.currentModuleId}`
                : "Online"
              : `Hoạt động cuối: ${formatLastSeen(learner.lastSeenAt)}`}
          </p>
        </div>
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="XP" value={String(learner.xp)} />
          <Stat label="Track" value={learner.track ?? "—"} />
          <Stat label="Hoàn thành" value={`${learner.totals.completed}/${learner.totals.totalModules} (${learner.totals.percent}%)`} />
          <Stat label="Huy hiệu" value={String(learner.badges.length)} />
        </dl>
      </header>

      <RecommendPanel
        userId={learner.id}
        learnerLabel={learner.name ?? learner.email ?? learner.id}
        inProgress={inProgress.map((m) => ({ href: m.href, label: `${m.id} — ${m.title}` }))}
      />

      {failedCheckpoints.length > 0 ? (
        <section className="rounded-xl border border-amber-500/40 bg-amber-500/5 p-4">
          <h2 className="font-heading text-lg font-semibold">Checkpoint chưa vượt ({failedCheckpoints.length})</h2>
          <ul className="mt-2 flex flex-col gap-1 text-sm">
            {failedCheckpoints.map((c) => (
              <li key={c.checkpointId} className="flex flex-wrap items-center gap-2">
                <code className="rounded bg-muted px-1.5 py-0.5">{c.checkpointId}</code>
                <span className="text-muted-foreground">điểm {c.score}</span>
                <Link href={`/checkpoint/${c.checkpointId}`} className="text-primary underline-offset-2 hover:underline">
                  mở checkpoint
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {learner.badges.length > 0 ? (
        <section>
          <h2 className="font-heading text-lg font-semibold">Huy hiệu</h2>
          <ul className="mt-2 flex flex-wrap gap-2 text-sm">
            {learner.badges.map((b) => (
              <li key={b.id} className="rounded-full border border-border bg-card/40 px-3 py-1">
                {b.title}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="flex flex-col gap-4">
        <h2 className="font-heading text-lg font-semibold">Tiến độ theo Hành Tinh / DLC</h2>
        {learner.planets
          // Ẩn planet học viên chưa chạm tới — bảng 100+ module toàn "chưa bắt
          // đầu" không giúp gì cho việc quyết định recommend.
          .filter((planet) => planet.completed > 0 || planet.levels.some((l) => l.modules.some((m) => m.status !== "NOT_STARTED")))
          .map((planet) => (
            <div key={`${planet.isDlc ? "dlc" : "planet"}-${planet.id}`} className="rounded-xl border border-border p-4">
              <h3 className="font-medium">
                {planet.isDlc ? "DLC: " : ""}
                {planet.title}{" "}
                <span className="text-sm font-normal text-muted-foreground">
                  ({planet.completed}/{planet.total} module)
                </span>
              </h3>
              <div className="mt-2 flex flex-col gap-2">
                {planet.levels.map((level) => (
                  <div key={level.id}>
                    <p className="text-sm font-medium text-muted-foreground">{level.title}</p>
                    <ul className="mt-1 flex flex-wrap gap-1.5 text-xs">
                      {level.modules.map((module) => (
                        <li
                          key={module.id}
                          className={cn(
                            "rounded border px-2 py-1",
                            module.status === "COMPLETED" && "border-emerald-500/40 bg-emerald-500/10",
                            module.status === "IN_PROGRESS" && "border-amber-500/40 bg-amber-500/10",
                            module.status === "NOT_STARTED" && "border-border text-muted-foreground",
                            module.status === "LOCKED" && "border-border text-muted-foreground",
                            module.status === "AVAILABLE" && "border-border"
                          )}
                          title={`${module.title} — ${module.status}`}
                        >
                          {module.id}
                          {module.bestScore !== null ? ` · ${module.bestScore}đ` : ""}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          ))}
      </section>

      {learner.recentActivity.length > 0 ? (
        <section>
          <h2 className="font-heading text-lg font-semibold">Hoạt động gần đây</h2>
          <div className="mt-2 overflow-x-auto rounded-xl border border-border">
            <table className="w-full min-w-[560px] text-sm">
              <thead className="bg-muted/50 text-left">
                <tr>
                  <th scope="col" className="p-2">Module</th>
                  <th scope="col" className="p-2">Activity</th>
                  <th scope="col" className="p-2">Điểm</th>
                  <th scope="col" className="p-2">Lần thử</th>
                  <th scope="col" className="p-2">Thời điểm</th>
                </tr>
              </thead>
              <tbody>
                {learner.recentActivity.map((run, index) => (
                  <tr key={`${run.moduleId}-${run.activityId}-${run.attempt}-${index}`} className="border-t border-border">
                    <td className="p-2">{run.moduleId}</td>
                    <td className="p-2 text-muted-foreground">{run.activityId}</td>
                    <td className={cn("p-2 tabular-nums", run.passed ? "text-emerald-500" : "text-destructive")}>
                      {run.score}
                    </td>
                    <td className="p-2 tabular-nums">{run.attempt}</td>
                    <td className="p-2 text-muted-foreground">{new Date(run.createdAt).toLocaleString("vi-VN")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border bg-card/40 p-2">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="font-medium tabular-nums">{value}</dd>
    </div>
  );
}
