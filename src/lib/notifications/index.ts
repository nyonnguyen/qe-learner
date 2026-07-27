import type { NotificationType, Prisma } from "@prisma/client";

import { prisma } from "@/lib/db";
import { isSafeInternalHref } from "./link";

// Server-only notification writers (docs/DESIGN.md §59.4). Never import from a
// "use client" file — this pulls in Prisma.

export interface CreateNotificationsInput {
  userIds: string[];
  type: NotificationType;
  title: string;
  body: string;
  /** Deep link; silently dropped if it fails `isSafeInternalHref` so a bad
   * link can never be persisted, even if a caller forgot to validate. */
  linkHref?: string | null;
  createdByUserId?: string | null;
}

/**
 * Fan out one notification to N users in a single `createMany` — broadcasting
 * to every learner must not be N queries.
 */
export async function createNotifications({
  userIds,
  type,
  title,
  body,
  linkHref,
  createdByUserId,
}: CreateNotificationsInput): Promise<number> {
  const uniqueIds = [...new Set(userIds)].filter(Boolean);
  if (uniqueIds.length === 0) return 0;

  const safeHref = isSafeInternalHref(linkHref) ? linkHref.trim() : null;

  const rows: Prisma.NotificationCreateManyInput[] = uniqueIds.map((userId) => ({
    userId,
    type,
    title,
    body,
    linkHref: safeHref,
    createdByUserId: createdByUserId ?? null,
    // NULL `dedupeKey` => no coalescing; Postgres treats NULLs as distinct in
    // the `@@unique([userId, dedupeKey])` index, so these never collide.
    dedupeKey: null,
  }));

  const result = await prisma.notification.createMany({ data: rows });
  return result.count;
}

/**
 * Unread-room-message notification, COALESCED (§59.4): exactly one row per
 * (user, room) forever. A new message refreshes the body/timestamp and marks it
 * unread again instead of appending — otherwise one lively room would bury
 * every admin message and recommendation in every member's list.
 *
 * `upsert` per recipient (not `createMany`) is required for that: `createMany`
 * has no "on conflict update".
 */
export async function notifyRoomMessage({
  roomId,
  roomName,
  senderName,
  senderUserId,
  recipientUserIds,
  preview,
}: {
  roomId: string;
  roomName: string;
  senderName: string;
  senderUserId: string;
  recipientUserIds: string[];
  preview: string;
}): Promise<number> {
  const recipients = [...new Set(recipientUserIds)].filter((id) => id && id !== senderUserId);
  if (recipients.length === 0) return 0;

  const dedupeKey = `room:${roomId}`;
  const title = `Tin nhắn mới trong "${roomName}"`;
  const body = `${senderName}: ${truncate(preview, 140)}`;
  const linkHref = `/rooms/${roomId}`;

  await Promise.all(
    recipients.map((userId) =>
      prisma.notification.upsert({
        where: { userId_dedupeKey: { userId, dedupeKey } },
        create: {
          userId,
          type: "ROOM_MESSAGE",
          title,
          body,
          linkHref,
          dedupeKey,
          createdByUserId: senderUserId,
        },
        update: {
          title,
          body,
          linkHref,
          createdByUserId: senderUserId,
          // Back to unread, and float to the top of the list.
          readAt: null,
          createdAt: new Date(),
        },
      })
    )
  );

  return recipients.length;
}

/**
 * System events (§59.4) — badge earned, checkpoint failed. Called AFTER the
 * progress transaction commits, and deliberately failure-tolerant: a
 * notification that can't be written must never roll back (or 500) a learner's
 * real progress. Errors are logged, not thrown.
 */
export async function notifySystemEvent(input: Omit<CreateNotificationsInput, "type">): Promise<void> {
  try {
    await createNotifications({ ...input, type: "SYSTEM" });
  } catch (err) {
    console.error("[notifications] failed to write SYSTEM notification", err);
  }
}

function truncate(value: string, max: number): string {
  const trimmed = value.trim().replace(/\s+/g, " ");
  return trimmed.length <= max ? trimmed : `${trimmed.slice(0, max - 1)}…`;
}
