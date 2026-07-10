import type { CheckpointQuiz } from "@/schemas/content";

export interface CheckpointGradeResult {
  score: number;
  passed: boolean;
  correctCount: number;
  totalCount: number;
}

/**
 * Pure grader for a checkpoint quiz (docs/DESIGN.md §19) — single-select per
 * question, % correct vs `quiz.passingScore`. Separate from
 * `src/lib/grading` (`gradeActivity`) on purpose: a checkpoint quiz is not an
 * `Activity` and doesn't flow through the Module Player.
 *
 * `selectedOptionIds` maps `questionId -> optionId`; a question missing from
 * the map (never answered) is simply never counted as correct — mirrors the
 * "missing = wrong" convention used by every grader in `src/lib/grading`.
 */
export function gradeCheckpointQuiz(quiz: CheckpointQuiz, selectedOptionIds: Record<string, string>): CheckpointGradeResult {
  const totalCount = quiz.questions.length;
  let correctCount = 0;

  for (const question of quiz.questions) {
    const selectedId = selectedOptionIds[question.id];
    if (!selectedId) continue;
    const option = question.options.find((o) => o.id === selectedId);
    if (option?.correct) correctCount++;
  }

  const score = totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0;
  const passed = score >= quiz.passingScore;

  return { score, passed, correctCount, totalCount };
}
