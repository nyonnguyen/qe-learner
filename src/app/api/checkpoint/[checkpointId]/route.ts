import { NextResponse } from "next/server";
import { z } from "zod";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getCheckpointQuiz } from "@/lib/content";
import { gradeCheckpointQuiz } from "@/lib/game";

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

  return NextResponse.json({
    checkpointId,
    score: result.score,
    passed: result.passed,
    correctCount: result.correctCount,
    totalCount: result.totalCount,
  });
}
