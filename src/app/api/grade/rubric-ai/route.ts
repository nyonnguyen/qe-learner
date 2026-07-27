import { NextResponse } from "next/server";
import { z } from "zod";

import { auth } from "@/lib/auth";
import { findModuleById, getContentGraph, getDlcGraph } from "@/lib/content";
import { gradeWithRubricAi } from "@/lib/grading/rubric-ai";
import { gradeTestcaseWriter } from "@/lib/grading/testcase-writer";
import { gradeBugReport } from "@/lib/grading/bug-report";
import { gradePromptWriter } from "@/lib/grading/prompt-writer";
import { AiQuotaExceededError, incrementAiUsage, resolveAiProviderForUser } from "@/lib/ai/user-provider";

// POST /api/grade/rubric-ai — grades a `testcase-writer`/`bug-report`/
// `prompt-writer` activity authored with `grading.mode: "rubric-ai"`
// (docs/DESIGN.md §21/§24).
// SERVER-ONLY by necessity: real rubric grading needs an AI provider call,
// and AI provider API keys must never reach the client bundle. The Module
// Player (client) calls this INSTEAD OF the local synchronous
// `gradeActivity()` for rubric-ai activities, then proceeds with
// `POST /api/progress/activity-run` exactly as before using the score this
// endpoint returns — the activity-run contract itself is unchanged.
//
// AI Key & Quota Management (docs/DESIGN.md §26.6): the provider is resolved
// per-user via `resolveAiProviderForUser()` instead of calling
// `getAiProvider()` directly — BYOK bypasses quota entirely, shared-key calls
// are rejected with 403 once the user's quota is exhausted (before ever
// calling the AI), and `AiUsage.usedCount` is only incremented AFTER a real
// successful AI grade (not on the NullProvider/error-fallback path — see
// `isRealAiSuccess` below).
const RubricAiGradeRequestSchema = z.object({
  moduleId: z.string(),
  activityId: z.string(),
  values: z.array(z.string()),
});

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const json = await request.json().catch(() => null);
  const parsed = RubricAiGradeRequestSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request", issues: parsed.error.issues }, { status: 400 });
  }

  const { moduleId, activityId, values } = parsed.data;
  // A rubric-ai `testcase-writer`/`bug-report`/`prompt-writer` activity can
  // be authored in either the 6 main planets OR a DLC pack (§46 DESIGN.md —
  // DLC reuses the same content schema/activity types) — this route is the
  // one server-side grading path both Module Players call (§46.5), so it
  // must check both graphs, not just the main one.
  const location = findModuleById(getContentGraph(), moduleId) ?? findModuleById(getDlcGraph(), moduleId);
  if (!location) {
    return NextResponse.json({ error: "Module not found", moduleId }, { status: 404 });
  }

  const activity = location.module.activities.find((a) => a.id === activityId);
  if (!activity) {
    return NextResponse.json({ error: "Activity not found", activityId }, { status: 404 });
  }

  if (activity.type !== "testcase-writer" && activity.type !== "bug-report" && activity.type !== "prompt-writer") {
    return NextResponse.json(
      { error: `Activity type "${activity.type}" is not rubric-AI gradable` },
      { status: 400 }
    );
  }
  if (activity.grading.mode !== "rubric-ai") {
    return NextResponse.json(
      { error: `Activity "${activityId}" is not authored with grading.mode "rubric-ai"` },
      { status: 400 }
    );
  }

  const fields = activity.type === "bug-report" ? activity.requiredFields : activity.template;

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

  const result = await gradeWithRubricAi(
    { prompt: activity.prompt, fields, values, rubric: activity.grading.rubric, passingScore: activity.grading.passingScore },
    resolved.provider,
    () => {
      if (activity.type === "testcase-writer") return gradeTestcaseWriter(activity, { values });
      if (activity.type === "bug-report") return gradeBugReport(activity, { values });
      return gradePromptWriter(activity, { values });
    }
  );

  // Only count against the shared-key quota when the AI call actually
  // produced a real grade (gradingNote "rubric-ai") — NullProvider and the
  // error-fallback path both fall through to a free structural grade and
  // must not consume quota (docs/DESIGN.md §26.6).
  if (resolved.usedSharedKey && isRealAiSuccess(result)) {
    await incrementAiUsage(session.user.id);
  }

  return NextResponse.json(result);
}

function isRealAiSuccess(result: { feedback?: unknown }): boolean {
  const feedback = result.feedback;
  return typeof feedback === "object" && feedback !== null && (feedback as Record<string, unknown>).gradingNote === "rubric-ai";
}
