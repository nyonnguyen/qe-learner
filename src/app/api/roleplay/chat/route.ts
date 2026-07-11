import { NextResponse } from "next/server";
import { z } from "zod";

import { auth } from "@/lib/auth";
import { findModuleById, getContentGraph } from "@/lib/content";
import { AiQuotaExceededError, incrementAiUsage, resolveAiProviderForUser } from "@/lib/ai/user-provider";

// POST /api/roleplay/chat — one turn of a `roleplay-ai` conversation
// (docs/DESIGN.md §22.2). SERVER-ONLY: needs a real AI provider call, same
// reason as /api/grade/rubric-ai (§21.2) — API keys must never reach the
// client. Persona/scenario/goals are looked up server-side from the content
// graph by (moduleId, activityId) rather than trusted from the client body —
// otherwise a user could POST an arbitrary "system prompt" and hijack the
// persona (prompt injection via the request itself, not just via chat text).
//
// AI Key & Quota Management (docs/DESIGN.md §26.6): provider resolved
// per-user via `resolveAiProviderForUser()` — BYOK bypasses quota, shared-key
// calls 403 once quota is exhausted (before calling the AI). `usedCount` is
// only incremented after `completeText` actually resolves (and never for
// `NullProvider`, which is free/offline and shouldn't count).
const ChatRequestSchema = z.object({
  moduleId: z.string(),
  activityId: z.string(),
  history: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string() })),
  message: z.string().min(1),
});

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const json = await request.json().catch(() => null);
  const parsed = ChatRequestSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request", issues: parsed.error.issues }, { status: 400 });
  }

  const { moduleId, activityId, history, message } = parsed.data;
  const location = findModuleById(getContentGraph(), moduleId);
  const activity = location?.module.activities.find((a) => a.id === activityId);
  if (!activity) {
    return NextResponse.json({ error: "Activity not found", moduleId, activityId }, { status: 404 });
  }
  if (activity.type !== "roleplay-ai") {
    return NextResponse.json({ error: `Activity type "${activity.type}" is not a roleplay-ai chat` }, { status: 400 });
  }

  const system = [
    `Bạn đang đóng vai: ${activity.persona}.`,
    `Tình huống: ${activity.scenario}`,
    `Học viên (một QE mới vào nghề) đang thực hành trình bày vấn đề với bạn. Mục tiêu học viên cần đạt được trong hội thoại này: ${activity.goals.join("; ")}.`,
    "Nhập vai đúng persona được mô tả (giữ nhất quán thái độ/tính cách), phản hồi ngắn gọn tự nhiên như 1 cuộc hội thoại thật bằng tiếng Việt — không phá vỡ vai diễn, không tự nhận mình là AI.",
  ].join("\n");

  let resolved;
  try {
    resolved = await resolveAiProviderForUser(session.user.id);
  } catch (err) {
    if (err instanceof AiQuotaExceededError) {
      return NextResponse.json(
        {
          error: "AI_QUOTA_EXCEEDED",
          message: "Đã hết lượt dùng AI chung. Nhập API key riêng ở Cài đặt hoặc dùng mã gia hạn để tiếp tục.",
        },
        { status: 403 }
      );
    }
    throw err;
  }

  const reply = await resolved.provider.completeText({
    system,
    messages: [...history, { role: "user", content: message }],
  });

  if (resolved.usedSharedKey && resolved.provider.id !== "null") {
    await incrementAiUsage(session.user.id);
  }

  return NextResponse.json({ reply });
}
