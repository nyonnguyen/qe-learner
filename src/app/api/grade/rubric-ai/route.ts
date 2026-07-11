import { NextResponse } from "next/server";
import { z } from "zod";

import { auth } from "@/lib/auth";
import { findModuleById, getContentGraph } from "@/lib/content";
import { gradeWithRubricAi } from "@/lib/grading/rubric-ai";
import { gradeTestcaseWriter } from "@/lib/grading/testcase-writer";
import { gradeBugReport } from "@/lib/grading/bug-report";
import { gradePromptWriter } from "@/lib/grading/prompt-writer";

// POST /api/grade/rubric-ai — grades a `testcase-writer`/`bug-report`/
// `prompt-writer` activity authored with `grading.mode: "rubric-ai"`
// (docs/DESIGN.md §21/§24).
// SERVER-ONLY by necessity: real rubric grading needs an AI provider call,
// and AI provider API keys must never reach the client bundle. The Module
// Player (client) calls this INSTEAD OF the local synchronous
// `gradeActivity()` for rubric-ai activities, then proceeds with
// `POST /api/progress/activity-run` exactly as before using the score this
// endpoint returns — the activity-run contract itself is unchanged.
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
  const location = findModuleById(getContentGraph(), moduleId);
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

  const result = await gradeWithRubricAi(
    { prompt: activity.prompt, fields, values, rubric: activity.grading.rubric, passingScore: activity.grading.passingScore },
    () => {
      if (activity.type === "testcase-writer") return gradeTestcaseWriter(activity, { values });
      if (activity.type === "bug-report") return gradeBugReport(activity, { values });
      return gradePromptWriter(activity, { values });
    }
  );

  return NextResponse.json(result);
}
