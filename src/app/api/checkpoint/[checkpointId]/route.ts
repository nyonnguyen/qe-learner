import { NextResponse } from "next/server";
import { z } from "zod";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getCheckpointQuiz } from "@/lib/content";
import { gradeCheckpointQuiz } from "@/lib/game";
import { notifySystemEvent } from "@/lib/notifications";

// POST /api/checkpoint/[checkpointId] — submit answers for a checkpoint quiz
// (docs/DESIGN.md §19, "Foundation Alert" killer feature). Grades server-side
// (unlike activity-run, which trusts the client — §14 decision log) because
// this endpoint is the ONLY writer of `CheckpointResult`, there's no separate
// client-side grader to keep in sync, and the quiz content itself is
// server-only already (`getCheckpointQuiz` touches `node:fs`).
const CheckpointSubmitSchema = z.object({
  selectedOptionIds: z.record(z.string(), z.string()),
});

export async function POST(request: Request, { params }: { params: Promise<{ checkpointId: string }> }) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { checkpointId } = await params;
  const quiz = getCheckpointQuiz(checkpointId);
  if (!quiz) {
    return NextResponse.json({ error: "Checkpoint not found", checkpointId }, { status: 404 });
  }

  const json = await request.json().catch(() => null);
  const parsed = CheckpointSubmitSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request", issues: parsed.error.issues }, { status: 400 });
  }

  const result = gradeCheckpointQuiz(quiz, parsed.data.selectedOptionIds);

  await prisma.checkpointResult.upsert({
    where: { userId_checkpointId: { userId, checkpointId } },
    create: { userId, checkpointId, passed: result.passed, score: result.score },
    update: { passed: result.passed, score: result.score },
  });

  // System notification (docs/DESIGN.md §59.4) — a FAILED checkpoint is the
  // signal a learner most needs to come back to, and it's exactly what blocks
  // their next module (Foundation Alert, §19). Written AFTER the result is
  // persisted and via `notifySystemEvent`, which swallows its own errors: a
  // notification must never turn a graded submission into a 500.
  if (!result.passed) {
    await notifySystemEvent({
      userIds: [userId],
      title: `Chưa vượt checkpoint "${quiz.title}"`,
      body: `Bạn đạt ${result.score} điểm (${result.correctCount}/${result.totalCount} câu đúng). Ôn lại rồi làm lại — không giới hạn số lần thử.`,
      linkHref: `/checkpoint/${checkpointId}`,
    });
  }

  return NextResponse.json({
    checkpointId,
    score: result.score,
    passed: result.passed,
    correctCount: result.correctCount,
    totalCount: result.totalCount,
  });
}
