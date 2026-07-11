import { z } from "zod";

// ---------------------------------------------------------------------------
// Content schema (Zod) — nguồn sự thật cho curriculum static content.
// Xem docs/DESIGN.md §5. Phân cấp: Planet → Level → Module → Activity[].
//
// Chỉ định nghĩa schema + type suy ra (inferred types) — KHÔNG chứa nội dung.
// `qe-content` dùng schema này để soạn module JSON; `scripts/validate-content.mjs`
// validate mọi file content trong CI (§10 DESIGN.md).
// ---------------------------------------------------------------------------

/** Tham chiếu tới nội dung MDX (lý thuyết ngắn / theory) — inline hoặc file riêng. */
export const MdxRefSchema = z.discriminatedUnion("source", [
  z.object({ source: z.literal("inline"), value: z.string().min(1) }),
  z.object({ source: z.literal("file"), path: z.string().min(1) }),
]);
export type MdxRef = z.infer<typeof MdxRefSchema>;

/** Cách chấm điểm 1 activity — rule-based (mặc định) hoặc rubric-AI (§6.4). */
export const GradingSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("rule"),
    passingScore: z.number().int().min(0).max(100).default(70),
  }),
  z.object({
    mode: z.literal("rubric-ai"),
    passingScore: z.number().int().min(0).max(100).default(70),
    rubric: z
      .array(
        z.object({
          criterion: z.string().min(1),
          weight: z.number().min(0).max(1),
        })
      )
      .min(1),
  }),
]);
export type Grading = z.infer<typeof GradingSchema>;

/** Field chung mọi loại activity: id, type (discriminant), title, xp, prompt, grading. */
const ActivityBaseSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  xp: z.number().int().nonnegative(),
  prompt: z.string().min(1),
  grading: GradingSchema,
});

// ---------------------------------------------------------------------------
// P1a — activity types ưu tiên (Hành tinh 1, làm trước để có hành trình chạy được)
// ---------------------------------------------------------------------------

/** `reading` — Micro-lesson MDX (story/lý thuyết) có hiệu ứng. */
export const ReadingActivitySchema = ActivityBaseSchema.extend({
  type: z.literal("reading"),
  body: MdxRefSchema,
});

/** `quiz-mcq` — Trắc nghiệm 1/nhiều đáp án + giải thích. */
export const QuizMcqOptionSchema = z.object({
  id: z.string().min(1),
  text: z.string().min(1),
  correct: z.boolean(),
  explanation: z.string().optional(),
});
export const QuizMcqActivitySchema = ActivityBaseSchema.extend({
  type: z.literal("quiz-mcq"),
  multiple: z.boolean().default(false),
  options: z.array(QuizMcqOptionSchema).min(2),
});

/** `flashcard` — Lật thẻ học nguyên tắc. */
export const FlashcardItemSchema = z.object({
  id: z.string().min(1),
  front: z.string().min(1),
  back: z.string().min(1),
});
export const FlashcardActivitySchema = ActivityBaseSchema.extend({
  type: z.literal("flashcard"),
  cards: z.array(FlashcardItemSchema).min(1),
});

/** `quiz-match` — Ghép đôi (nguyên tắc ↔ định nghĩa). */
export const QuizMatchPairSchema = z.object({
  id: z.string().min(1),
  left: z.string().min(1),
  right: z.string().min(1),
});
export const QuizMatchActivitySchema = ActivityBaseSchema.extend({
  type: z.literal("quiz-match"),
  pairs: z.array(QuizMatchPairSchema).min(2),
});

/** `order-dnd` — Kéo-thả sắp thứ tự (timeline SDLC, bug lifecycle). Thứ tự đúng = thứ tự khai báo trong `items`. */
export const OrderDndItemSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
});
export const OrderDndActivitySchema = ActivityBaseSchema.extend({
  type: z.literal("order-dnd"),
  items: z.array(OrderDndItemSchema).min(2),
});

/** `ep-partition` — Cho domain → phân vùng tương đương (chọn/nhóm giá trị). */
export const EpPartitionGroupSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  valid: z.boolean(),
});
export const EpPartitionValueSchema = z.object({
  id: z.string().min(1),
  value: z.string().min(1),
  partitionId: z.string().min(1),
});
export const EpPartitionActivitySchema = ActivityBaseSchema.extend({
  type: z.literal("ep-partition"),
  domainDescription: z.string().min(1),
  partitions: z.array(EpPartitionGroupSchema).min(2),
  values: z.array(EpPartitionValueSchema).min(2),
});

/** `bva-boundary` — Tìm giá trị biên (nhập/chọn min-1, min, max, max+1). */
export const BvaBoundaryPointSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  value: z.number(),
  valid: z.boolean(),
});
export const BvaBoundaryActivitySchema = ActivityBaseSchema.extend({
  type: z.literal("bva-boundary"),
  fieldLabel: z.string().min(1),
  min: z.number(),
  max: z.number(),
  boundaryPoints: z.array(BvaBoundaryPointSchema).min(2),
});

// ---------------------------------------------------------------------------
// P1b — activity types bổ sung sau (Hành tinh 1). Schema tối giản, sẽ chi tiết
// hoá khi Phase 3 (§Plan) triển khai nội dung + grader tương ứng.
// ---------------------------------------------------------------------------

/** `decision-table` — Điền bảng quyết định (điều kiện → hành động). */
export const DecisionTableActivitySchema = ActivityBaseSchema.extend({
  type: z.literal("decision-table"),
  conditions: z.array(z.string().min(1)).min(1),
  actions: z.array(z.string().min(1)).min(1),
  rules: z
    .array(
      z.object({
        id: z.string().min(1),
        conditionValues: z.array(z.boolean()),
        actionValues: z.array(z.boolean()),
      })
    )
    .min(1),
});

/** `state-diagram` — Nối trạng thái/chuyển tiếp (vd ATM). */
export const StateDiagramActivitySchema = ActivityBaseSchema.extend({
  type: z.literal("state-diagram"),
  states: z.array(z.object({ id: z.string().min(1), label: z.string().min(1) })).min(2),
  correctTransitions: z
    .array(
      z.object({
        from: z.string().min(1),
        to: z.string().min(1),
        label: z.string().optional(),
      })
    )
    .min(1),
});

/** `pyramid-builder` — Kéo phân bổ test vào tầng kim tự tháp. */
export const PyramidBuilderActivitySchema = ActivityBaseSchema.extend({
  type: z.literal("pyramid-builder"),
  tiers: z.array(z.object({ id: z.string().min(1), label: z.string().min(1) })).min(2),
  items: z
    .array(
      z.object({
        id: z.string().min(1),
        label: z.string().min(1),
        correctTierId: z.string().min(1),
      })
    )
    .min(1),
});

/** `case-study` — Đọc requirement → chọn/đánh dấu mâu thuẫn. */
export const CaseStudyActivitySchema = ActivityBaseSchema.extend({
  type: z.literal("case-study"),
  scenario: MdxRefSchema,
  issues: z
    .array(
      z.object({
        id: z.string().min(1),
        text: z.string().min(1),
        isConflict: z.boolean(),
      })
    )
    .min(1),
});

/** `testcase-writer` — Viết test case theo template → chấm rubric (rubric-AI). */
export const TestcaseWriterActivitySchema = ActivityBaseSchema.extend({
  type: z.literal("testcase-writer"),
  template: z.array(z.string().min(1)).min(1),
});

/** `bug-report` — Điền bug report theo cấu trúc chuẩn → chấm (rubric-AI). */
export const BugReportActivitySchema = ActivityBaseSchema.extend({
  type: z.literal("bug-report"),
  requiredFields: z.array(z.string().min(1)).min(1),
});

/** `roleplay-ai` — Đối thoại với "dev ảo" (AI) trình bày bug. */
export const RoleplayAiActivitySchema = ActivityBaseSchema.extend({
  type: z.literal("roleplay-ai"),
  persona: z.string().min(1),
  scenario: z.string().min(1),
  goals: z.array(z.string().min(1)).min(1),
});

/** `prompt-writer` — Soạn 1 prompt AI theo template (vd 5-part anatomy:
 * Role/Context/Task/Format/Constraints) → chấm rubric (rubric-AI). Cùng shape
 * với `testcase-writer` (Hành Tinh 1) nhưng khác NGỮ NGHĨA — đây là bài tập
 * "viết prompt", không phải "viết test case"; tách type riêng để nội dung
 * content JSON tự mô tả đúng, không mượn nhầm ý nghĩa của loại khác (§24
 * DESIGN.md, Hành Tinh 2). */
export const PromptWriterActivitySchema = ActivityBaseSchema.extend({
  type: z.literal("prompt-writer"),
  template: z.array(z.string().min(1)).min(1),
});

/**
 * `code-sandbox` — Viết 1 test function nhắm vào 1 "subject under test" đã
 * có sẵn trong content, chạy THẬT trong Docker sandbox (docs/DESIGN.md §27).
 * V1 chỉ hỗ trợ JavaScript (`language` là literal, không phải enum, để việc
 * mở rộng ngôn ngữ khác sau này là một thay đổi schema tường minh — không
 * lặng lẽ "chấp nhận" 1 giá trị chưa có runtime tương ứng).
 *
 * `subjectCorrectImpl`/`subjectBuggyImpl` là ĐÁP ÁN (2 implementation JS thật
 * dùng để chấm 2 chiều — §27.3) — SERVER-ONLY, KHÔNG BAO GIỜ được lộ ra
 * client. `starterCode`/`subjectDescription` là 2 field client thấy được.
 * Việc lọc 2 field server-only này khỏi payload gửi cho client nằm ở
 * `toClientSafeModule()` (`src/lib/content/index.ts`) — xem `ClientSafeActivity`
 * bên dưới, đây là ranh giới server→client duy nhất cho module content
 * (`src/app/(game)/module/[id]/page.tsx`).
 *
 * `grading` không tái dùng `GradingSchema` chung (rule | rubric-ai) — đây là
 * 1 chế độ chấm hoàn toàn khác (chạy sandbox, không phải rule cứng hay AI),
 * nên có object riêng thay vì mở rộng union chung cho MỌI activity type chỉ
 * để phục vụ đúng 1 type này.
 */
export const CodeSandboxActivitySchema = ActivityBaseSchema.extend({
  type: z.literal("code-sandbox"),
  language: z.literal("javascript"),
  starterCode: z.string().min(1),
  subjectDescription: z.string().min(1),
  subjectCorrectImpl: z.string().min(1),
  subjectBuggyImpl: z.string().min(1),
  grading: z.object({
    mode: z.literal("sandbox-exec"),
    passingScore: z.number().int().min(0).max(100).default(70),
  }),
});

// ---------------------------------------------------------------------------
// Activity — discriminated union theo `type` (§5.3)
// Thêm loại mới = thêm 1 entry union + 1 component (`src/components/activities`)
// + 1 grader (`src/lib/grading`).
// ---------------------------------------------------------------------------

export const ActivitySchema = z.discriminatedUnion("type", [
  ReadingActivitySchema,
  QuizMcqActivitySchema,
  FlashcardActivitySchema,
  QuizMatchActivitySchema,
  OrderDndActivitySchema,
  EpPartitionActivitySchema,
  BvaBoundaryActivitySchema,
  DecisionTableActivitySchema,
  StateDiagramActivitySchema,
  PyramidBuilderActivitySchema,
  CaseStudyActivitySchema,
  TestcaseWriterActivitySchema,
  BugReportActivitySchema,
  RoleplayAiActivitySchema,
  PromptWriterActivitySchema,
  CodeSandboxActivitySchema,
]);
export type Activity = z.infer<typeof ActivitySchema>;
export type ActivityType = Activity["type"];

// ---------------------------------------------------------------------------
// Client-safe activity/module views (docs/DESIGN.md §27.4) — every activity
// type is safe to ship to the client exactly as authored, EXCEPT
// `code-sandbox`: `subjectCorrectImpl`/`subjectBuggyImpl` are the literal
// answer key for its grading route and must never reach client-side code
// (component props, page props, or a serialized RSC payload). Every
// client-facing consumer (`ActivityRenderer`, `ModulePlayerClient`,
// `gradeActivity`) is typed against `ClientSafeActivity`/
// `ClientSafeContentModule` instead of `Activity`/`ContentModule` so the
// type checker forces any new client-side call site to go through the
// narrower type. `toClientSafeModule()` (`src/lib/content/index.ts`) is the
// single runtime projection that produces this shape.
// ---------------------------------------------------------------------------
type StripCodeSandboxSecrets<A> = A extends { type: "code-sandbox" }
  ? Omit<A, "subjectCorrectImpl" | "subjectBuggyImpl">
  : A;
export type ClientSafeActivity = StripCodeSandboxSecrets<Activity>;

// ---------------------------------------------------------------------------
// Module → Level → Planet
// ---------------------------------------------------------------------------

export const TrackSchema = z.enum(["A", "B", "both"]);
export type ContentTrack = z.infer<typeof TrackSchema>;

export const ModuleSchema = z.object({
  id: z.string().min(1), // vd "1.2.1"
  order: z.number().int().positive(),
  title: z.string().min(1),
  track: TrackSchema,
  objective: z.array(z.string().min(1)).min(1), // "Sau bài này tôi có thể..."
  whenAI: z.string().optional(), // phần 2 template (Track A)
  theory: MdxRefSchema,
  activities: z.array(ActivitySchema).min(1),
  checkpointId: z.string().optional(), // nếu là module AI cần gate (§6.2)
  xp: z.number().int().nonnegative(),
  badgeId: z.string().optional(),
});
export type ContentModule = z.infer<typeof ModuleSchema>;

/** Client-safe projection of `ContentModule` — see `ClientSafeActivity` above. */
export type ClientSafeContentModule = Omit<ContentModule, "activities"> & {
  activities: ClientSafeActivity[];
};

export const LevelSchema = z.object({
  id: z.string().min(1),
  order: z.number().int().positive(),
  title: z.string().min(1),
  objective: z.string().min(1),
  modules: z.array(ModuleSchema).min(1),
});
export type Level = z.infer<typeof LevelSchema>;

export const PlanetSchema = z.object({
  id: z.string().min(1),
  slug: z.string().min(1),
  order: z.number().int().positive(),
  title: z.string().min(1),
  subtitle: z.string().min(1),
  theme: z.string().min(1),
  badge: z.string().optional(),
  levels: z.array(LevelSchema).min(1),
});
export type Planet = z.infer<typeof PlanetSchema>;

/**
 * Per-file content convention (docs/DESIGN.md §17): `planet.json`/`level.json`
 * on disk carry only their OWN metadata — `levels[]`/`modules[]` live in
 * sibling files/directories (see `scripts/new-module.mjs`) and get stitched
 * together by the loader (`src/lib/content/loader.ts`). These "meta" schemas
 * validate exactly those on-disk files (the full `PlanetSchema`/`LevelSchema`
 * would wrongly require the nested arrays to already be present inline).
 */
export const PlanetMetaSchema = PlanetSchema.omit({ levels: true });
export type PlanetMeta = z.infer<typeof PlanetMetaSchema>;
export const LevelMetaSchema = LevelSchema.omit({ modules: true });
export type LevelMeta = z.infer<typeof LevelMetaSchema>;

// ---------------------------------------------------------------------------
// Badge metadata (§15.2 DESIGN.md, 2026-07-09) — `Module.badgeId`/`Planet.badge`
// above are only opaque string ids (matched against `UserBadge.badgeId` in the
// DB). This schema gives content authors (`qe-content`) a place to attach the
// display name/icon/description for the "huy hiệu" table (§7.1 tài liệu gốc —
// "🏅 Tân binh QA", "🤖 AI Orchestrator"...), consumed by the XP/badge UI
// (`src/app/(game)/profile`). A badge id referenced by content but missing a
// matching `BadgeDefinition` is NOT an error (content is authored gradually
// across phases) — callers must fall back to a generic display instead of
// throwing; see `resolveBadgeDefinition` in `src/lib/game/badges.ts`.
// ---------------------------------------------------------------------------
export const BadgeDefinitionSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  icon: z.string().min(1), // emoji, e.g. "🏅"
  description: z.string().min(1),
});
export type BadgeDefinition = z.infer<typeof BadgeDefinitionSchema>;

// ---------------------------------------------------------------------------
// Checkpoint quiz (§6.2 DESIGN.md / §3.2 initial-document.md — "Foundation
// Alert" killer feature, docs/DESIGN.md §19). A checkpoint quiz is NOT part
// of the Module/Level/Planet tree and does NOT flow through `gradeActivity`/
// `ActivityRenderer` — it's a standalone single-select quiz keyed by
// `checkpointId` (the same string a `ContentModule.checkpointId` references),
// stored one-file-per-checkpoint at `src/content/checkpoints/<id>.json`.
// ---------------------------------------------------------------------------
export const CheckpointQuestionSchema = z.object({
  id: z.string().min(1),
  text: z.string().min(1),
  options: z.array(z.object({ id: z.string().min(1), text: z.string().min(1), correct: z.boolean() })).min(2),
});
export type CheckpointQuestion = z.infer<typeof CheckpointQuestionSchema>;

export const CheckpointQuizSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  passingScore: z.number().int().min(0).max(100).default(70),
  questions: z.array(CheckpointQuestionSchema).min(1),
});
export type CheckpointQuiz = z.infer<typeof CheckpointQuizSchema>;
