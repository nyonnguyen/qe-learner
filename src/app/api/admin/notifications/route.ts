import { NextResponse } from "next/server";
import { z } from "zod";

import { requireAdmin } from "@/lib/admin/learners";
import { prisma } from "@/lib/db";
import { createNotifications } from "@/lib/notifications";
import { isSafeInternalHref } from "@/lib/notifications/link";

// POST /api/admin/notifications (docs/DESIGN.md §59.4/§59.6) — admin pushes a
// message or a recommendation to everyone, or to a chosen subset.
//
// `linkHref` is rejected with 400 (not silently dropped) when unsafe: an admin
// who typed a bad link should be told, not left thinking a broken
// recommendation went out. `createNotifications` re-validates anyway — two
// layers on purpose (§59.4), since this href renders in other users' UI.
const BodySchema = z.object({
  title: z.string().trim().min(1).max(200),
  body: z.string().trim().min(1).max(4000),
  linkHref: z.string().trim().max(300).optional().nullable(),
  /** `"all"` = every learner; otherwise the explicit list of user ids. */
  target: z.union([z.literal("all"), z.array(z.string().min(1)).min(1).max(1000)]),
  type: z.enum(["ADMIN_MESSAGE", "RECOMMENDATION"]).optional(),
});

export async function POST(request: Request) {
  const gate = await requireAdmin();
  if (!gate.ok) {
    return NextResponse.json(
      { error: gate.status === 401 ? "Unauthorized" : "Forbidden" },
      { status: gate.status }
    );
  }

  const json = await request.json().catch(() => null);
  const parsed = BodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request", issues: parsed.error.issues }, { status: 400 });
  }
  const { title, body, target } = parsed.data;
  const linkHref = parsed.data.linkHref?.trim() || null;

  if (linkHref !== null && !isSafeInternalHref(linkHref)) {
    return NextResponse.json(
      {
        error:
          "Link không hợp lệ. Chỉ nhận đường dẫn nội bộ (vd /module/2.1.3, /planet/hanh-tinh-1, /checkpoint/...).",
        field: "linkHref",
      },
      { status: 400 }
    );
  }

  // A link makes it a recommendation unless the caller says otherwise — that's
  // the only difference between the two types, and it drives the icon/label the
  // learner sees.
  const type = parsed.data.type ?? (linkHref ? "RECOMMENDATION" : "ADMIN_MESSAGE");

  let userIds: string[];
  if (target === "all") {
    const all = await prisma.user.findMany({ select: { id: true } });
    userIds = all.map((u) => u.id);
  } else {
    // Filter to ids that really exist — a stale dashboard tab must not create
    // orphan rows (and `createMany` would throw on the FK anyway).
    const found = await prisma.user.findMany({ where: { id: { in: target } }, select: { id: true } });
    userIds = found.map((u) => u.id);
    if (userIds.length === 0) {
      return NextResponse.json({ error: "Không tìm thấy học viên nào trong danh sách đã chọn" }, { status: 400 });
    }
  }

  const created = await createNotifications({
    userIds,
    type,
    title,
    body,
    linkHref,
    createdByUserId: gate.userId,
  });

  return NextResponse.json({ created, type }, { status: 201 });
}
