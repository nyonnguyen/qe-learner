import { NextResponse } from "next/server";
import { z } from "zod";

import { auth } from "@/lib/auth";
import { findModuleById, getContentGraph } from "@/lib/content";
import { runHarness, type HarnessGradeResult } from "@/lib/sandbox/harness";
import { SandboxQueueFullError, withSandboxSlot } from "@/lib/sandbox/concurrency";

// POST /api/sandbox/run-code-test — grades a `code-sandbox` activity
// (docs/DESIGN.md §27.7), the highest-risk endpoint in the project so far
// (it executes learner-submitted code). SERVER-ONLY by necessity, same
// reasoning as `/api/grade/rubric-ai`/`/api/roleplay/chat`: the two subject
// implementations (`subjectCorrectImpl`/`subjectBuggyImpl`) are the literal
// answer key and must never reach the client — they're looked up here
// server-side from the content graph by `(moduleId, activityId)`, never
// trusted from the request body (mirrors how `roleplay/chat` looks up
// `persona` instead of trusting a client-supplied one).
//
// `code` (the learner's test) is capped at 5000 chars to bound how much
// input the sandbox has to deal with — independent of the sandbox's own
// resource limits (`src/lib/sandbox/run.ts`), this keeps request bodies
// themselves small.
const RunCodeTestRequestSchema = z.object({
  moduleId: z.string().min(1),
  activityId: z.string().min(1),
  code: z.string().min(1).max(5000),
});

export interface RunCodeTestResponse {
  passed: boolean;
  score: number;
  correctImplResult: { passed: boolean; output: string };
  buggyImplResult: { passed: boolean; output: string };
}

function toPublicResult(result: HarnessGradeResult): { passed: boolean; output: string } {
  return { passed: result.passed, output: result.output };
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const json = await request.json().catch(() => null);
  const parsed = RunCodeTestRequestSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request", issues: parsed.error.issues }, { status: 400 });
  }

  const { moduleId, activityId, code } = parsed.data;
  const location = findModuleById(getContentGraph(), moduleId);
  if (!location) {
    return NextResponse.json({ error: "Module not found", moduleId }, { status: 404 });
  }

  const activity = location.module.activities.find((a) => a.id === activityId);
  if (!activity) {
    return NextResponse.json({ error: "Activity not found", activityId }, { status: 404 });
  }

  if (activity.type !== "code-sandbox") {
    return NextResponse.json({ error: `Activity type "${activity.type}" is not a code-sandbox exercise` }, { status: 400 });
  }
  if (activity.grading.mode !== "sandbox-exec") {
    return NextResponse.json(
      { error: `Activity "${activityId}" is not authored with grading.mode "sandbox-exec"` },
      { status: 400 }
    );
  }

  try {
    // Both impls are graded within a SINGLE concurrency slot (sequentially,
    // not in parallel) — one `code-sandbox` submission is treated as one
    // logical unit of sandbox work, keeping the total Docker container count
    // bounded by the limiter's `MAX_CONCURRENT_RUNS` regardless of this
    // route always needing 2 runs per submission (see
    // `src/lib/sandbox/concurrency.ts`). Sequential (not
    // `Promise.all`) is a deliberate simplicity/predictability trade-off:
    // it roughly doubles this route's latency (up to ~2x the per-run
    // timeout in the worst case) in exchange for never needing more than 1
    // container running per in-flight submission at a time.
    const { correctImplResult, buggyImplResult } = await withSandboxSlot(async () => {
      const correctImplResult = await runHarness(activity.subjectCorrectImpl, code);
      const buggyImplResult = await runHarness(activity.subjectBuggyImpl, code);
      return { correctImplResult, buggyImplResult };
    });

    // The core grading principle of this activity type (docs/DESIGN.md
    // §27.3): a test only counts as passing if it ALSO catches the known
    // bug — a test that's green against both implementations proved
    // nothing.
    const overallPassed = correctImplResult.passed && !buggyImplResult.passed;
    const score = overallPassed ? 100 : 0;

    const body: RunCodeTestResponse = {
      passed: overallPassed,
      score,
      correctImplResult: toPublicResult(correctImplResult),
      buggyImplResult: toPublicResult(buggyImplResult),
    };
    return NextResponse.json(body);
  } catch (err) {
    if (err instanceof SandboxQueueFullError) {
      return NextResponse.json(
        { error: "SANDBOX_BUSY", message: "Sandbox đang quá tải, vui lòng thử lại sau ít giây." },
        { status: 503 }
      );
    }
    // Any other error here is an infra-level failure (Docker daemon
    // unreachable, image missing, an unexpected dockerode error) — never
    // leak internals (stack traces, the subject implementations, raw error
    // messages) to the client.
    console.error("[POST /api/sandbox/run-code-test] sandbox execution failed:", err);
    return NextResponse.json(
      { error: "SANDBOX_ERROR", message: "Không thể chạy sandbox lúc này. Vui lòng thử lại sau." },
      { status: 500 }
    );
  }
}
