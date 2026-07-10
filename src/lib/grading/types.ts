// Shared result shape for every grader — see docs/DESIGN.md §13.1.
export interface GradeResult {
  /** 0..100. */
  score: number;
  /** `score >= activity.grading.passingScore`, except `reading`/`flashcard`
   * which have their own always-true / coverage-based rule (§13.2). */
  passed: boolean;
  /** Grader-specific detail (correct answers, per-item breakdown...) — opaque
   * to the caller, forwarded as-is to `POST /api/progress/activity-run`'s
   * `feedback` field and to the activity component for display. */
  feedback: unknown;
}
