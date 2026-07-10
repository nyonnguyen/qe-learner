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
}

const STATUS_ICON: Record<ModuleNavStatus, typeof Lock> = {
  LOCKED: Lock,
  AVAILABLE: PlayCircle,
  IN_PROGRESS: CircleDashed,
  COMPLETED: CheckCircle2,
  COMING_SOON: Lock,
};

const NAVIGABLE_STATUSES: ModuleNavStatus[] = ["AVAILABLE", "IN_PROGRESS", "COMPLETED"];

export function ModuleListItem({ id, order, title, status, checkpointGated }: ModuleListItemProps) {
  const Icon = STATUS_ICON[status];
  const isNavigable = NAVIGABLE_STATUSES.includes(status);
  const showFoundationAlert = status === "LOCKED" && checkpointGated;

  const content = (
    <div className="flex items-start gap-3 rounded-xl border border-border bg-card p-4 transition-colors">
      <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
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
            className="flex items-start gap-1.5 text-sm text-amber-600 dark:text-amber-400"
          >
            <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
            Cần vượt qua Checkpoint nền tảng trước khi mở module này.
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
        className="block rounded-xl focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 hover:bg-muted/40"
      >
        {content}
      </Link>
    );
  }

  return (
    <div aria-disabled="true" data-testid="module-list-item" data-status={status}>
      {content}
    </div>
  );
}
