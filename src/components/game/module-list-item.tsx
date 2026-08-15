import Link from "next/link";
import { Lock, CheckCircle2, PlayCircle, CircleDashed, ShieldAlert } from "lucide-react";

import type { ModuleNavStatus } from "@/lib/game";
import { STATUS_BADGE_CLASS, STATUS_LABEL_VI } from "./status-labels";

export interface ModuleListItemProps {
  id: string;
  order: number;
  title: string;
  status: ModuleNavStatus;
  /** True when this module carries a `checkpointId` (§6.2) that hasn't been
   * passed yet — the "Foundation Alert" killer-feature messaging. Caller
   * (planet page) derives this from content (`module.checkpointId`) + the
   * `checkpoints` map returned by `GET /api/progress/state`; this component
   * only renders the message, it doesn't decide the gate. */
  checkpointGated?: boolean;
  /** The checkpoint id to link to when `checkpointGated` — required for the
   * Foundation Alert message to be an actual `/checkpoint/[checkpointId]`
   * link (docs/DESIGN.md §19) instead of just static text. */
  checkpointId?: string;
}

const STATUS_ICON: Record<ModuleNavStatus, typeof Lock> = {
  LOCKED: Lock,
  AVAILABLE: PlayCircle,
  IN_PROGRESS: CircleDashed,
  COMPLETED: CheckCircle2,
  COMING_SOON: Lock,
};

const NAVIGABLE_STATUSES: ModuleNavStatus[] = ["AVAILABLE", "IN_PROGRESS", "COMPLETED"];

export function ModuleListItem({ id, order, title, status, checkpointGated, checkpointId }: ModuleListItemProps) {
  const Icon = STATUS_ICON[status];
  const isNavigable = NAVIGABLE_STATUSES.includes(status);
  const showFoundationAlert = status === "LOCKED" && checkpointGated;
  // A checkpoint-gated card contains a REAL link (the "Làm checkpoint ngay"
  // link below) — `aria-disabled="true"` on the container would tell
  // assistive tech (and block Playwright's actionability checks) that
  // everything inside is inert, which is wrong when there's a working link.
  // Only mark the container disabled when it truly has no interactive content.
  const hasInteractiveContent = isNavigable || (showFoundationAlert && Boolean(checkpointId));

  const content = (
    <div className="flex items-start gap-3 panel p-4 transition-colors">
      <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-board-raised font-mono text-sm text-ink-dim ring-1 ring-hairline">
        {order}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium">{title}</span>
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_BADGE_CLASS[status]}`}
          >
            <Icon className="size-3.5" aria-hidden />
            {STATUS_LABEL_VI[status]}
          </span>
        </div>
        {showFoundationAlert ? (
          <p
            role="alert"
            data-testid="foundation-alert"
            className="flex items-start gap-1.5 text-sm text-power"
          >
            <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
            Cần vượt qua Checkpoint nền tảng trước khi mở module này.
            {checkpointId ? (
              <Link
                href={`/checkpoint/${checkpointId}`}
                onClick={(e) => e.stopPropagation()}
                className="ml-1 underline underline-offset-4 hover:text-power/80"
              >
                Làm checkpoint ngay
              </Link>
            ) : null}
          </p>
        ) : status === "LOCKED" ? (
          <p className="text-sm text-muted-foreground">Hoàn thành module trước đó để mở khoá.</p>
        ) : null}
      </div>
    </div>
  );

  if (isNavigable) {
    return (
      <Link
        href={`/module/${id}`}
        data-testid="module-list-item"
        data-status={status}
        // Lift on hover instead of a background wash: on a dark board a
        // brightness change barely registers, but movement does.
        className="block rounded-xl transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal focus-visible:ring-offset-2 focus-visible:ring-offset-board hover:[&>div]:border-signal/40"
      >
        {content}
      </Link>
    );
  }

  return (
    <div aria-disabled={hasInteractiveContent ? undefined : "true"} data-testid="module-list-item" data-status={status}>
      {content}
    </div>
  );
}
