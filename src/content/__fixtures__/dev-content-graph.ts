import type { Activity, BadgeDefinition, CheckpointQuiz, ContentModule, Planet } from "@/schemas/content";

// ---------------------------------------------------------------------------
// DEV/TEST FIXTURE — NOT real curriculum content.
//
// `src/content/planets/` has no real modules yet (curriculum authoring is
// Phase 2/3 work per docs/PLAN.md, owned by `qe-content`). This fixture exists
// so the Phase 1 game engine (`src/lib/game`) and progress API
// (`src/app/api/progress`) have something concrete to run + unit-test
// against, following the EXACT shape of `src/schemas/content.ts`.
//
// Do NOT treat any title/copy/order here as real curriculum — it will be
// replaced/extended by real Hành tinh 1 content in Phase 2.
//
// Shape summary (documents both the "normal" gate scenarios AND the two
// content-level edge cases the unlock engine must handle):
//   - planet-fixture-alpha (order 1): 2 levels.
//       - level fx-alpha-l1: module fxa-1-1 (no checkpoint) -> fxa-1-2
//         (checkpointId "cp-fixture-foundation" — Foundation Alert gate demo).
//       - level fx-alpha-l2: module fxa-2-1 -> fxa-2-2 (badgeId, represents
//         the level-completion badge convention: content attaches `badgeId`
//         to the LAST module of a level; see src/lib/game/badges.ts).
//       - planet.badge "badge-fixture-alpha-complete" awarded once every
//         module across BOTH levels is COMPLETED.
//   - planet-fixture-beta (order 2): 2 levels.
//       - level fx-beta-l1 (UNCHANGED — locked in by existing tests, see
//         src/lib/game/__tests__/unlock.test.ts): module fxb-1-1 (track A) ->
//         fxb-1-2 (track B), both a single `quiz-mcq` activity each.
//       - level fx-beta-l2 (added 2026-07-08, Module Player + 7 P1a activity
//         components task, docs/DESIGN.md §13.5): module fxb-2-1, one of
//         EACH P1a activity type (reading, quiz-mcq, flashcard, quiz-match,
//         order-dnd, ep-partition, bva-boundary) — the fixture module the
//         Module Player + every activity component + their e2e coverage runs
//         against. Deliberately added as a NEW level of planet-fixture-beta
//         (not touching planet-fixture-alpha, whose exact module/level shape
//         is locked in by several existing unit/e2e tests — see the "4
//         modules" assertion in tests/e2e/map-and-planet.spec.ts and the
//         planet-completion-badge test in badges.test.ts, both of which
//         would break if alpha's shape changed). Every item count in fxb-2-1
//         is kept at the schema's documented minimum (2, or 1 where the
//         schema allows) on purpose, to keep e2e interaction scripts short
//         and easy to reason about.
//   - planet-fixture-gamma-coming-soon (order 3): `levels: []` — intentionally
//     does NOT satisfy `PlanetSchema` (which requires >=1 level); this is
//     exactly the §6.5 "planet with no content yet" signal the unlock engine
//     must treat as COMING_SOON, distinct from LOCKED.
// ---------------------------------------------------------------------------

function fixtureQuizActivity(id: string, xp: number): Activity {
  return {
    id,
    type: "quiz-mcq",
    title: `[fixture] Quiz ${id}`,
    xp,
    prompt: "[fixture] Pick the correct answer.",
    grading: { mode: "rule", passingScore: 70 },
    multiple: false,
    options: [
      { id: `${id}-correct`, text: "[fixture] Correct answer", correct: true },
      { id: `${id}-wrong`, text: "[fixture] Wrong answer", correct: false },
    ],
  };
}

const planetAlpha: Planet = {
  id: "planet-fixture-alpha",
  slug: "planet-fixture-alpha",
  order: 1,
  title: "[FIXTURE] Alpha",
  subtitle: "[fixture] dev/test content graph — not real curriculum",
  theme: "fixture",
  badge: "badge-fixture-alpha-complete",
  levels: [
    {
      id: "fx-alpha-l1",
      order: 1,
      title: "[fixture] Alpha / Level 1",
      objective: "[fixture] objective",
      modules: [
        {
          id: "fxa-1-1",
          order: 1,
          title: "[fixture] Alpha 1.1",
          track: "both",
          objective: ["[fixture] objective"],
          theory: { source: "inline", value: "[fixture] theory" },
          xp: 30,
          activities: [fixtureQuizActivity("fxa-1-1-q1", 30)],
        },
        {
          id: "fxa-1-2",
          order: 2,
          title: "[fixture] Alpha 1.2 (checkpoint-gated)",
          track: "A",
          objective: ["[fixture] objective"],
          theory: { source: "inline", value: "[fixture] theory" },
          checkpointId: "cp-fixture-foundation",
          xp: 30,
          activities: [fixtureQuizActivity("fxa-1-2-q1", 30)],
        },
      ],
    },
    {
      id: "fx-alpha-l2",
      order: 2,
      title: "[fixture] Alpha / Level 2",
      objective: "[fixture] objective",
      modules: [
        {
          id: "fxa-2-1",
          order: 1,
          title: "[fixture] Alpha 2.1",
          track: "B",
          objective: ["[fixture] objective"],
          theory: { source: "inline", value: "[fixture] theory" },
          xp: 30,
          activities: [fixtureQuizActivity("fxa-2-1-q1", 30)],
        },
        {
          id: "fxa-2-2",
          order: 2,
          title: "[fixture] Alpha 2.2 (carries level badge)",
          track: "both",
          objective: ["[fixture] objective"],
          theory: { source: "inline", value: "[fixture] theory" },
          badgeId: "badge-fixture-alpha-level-2",
          xp: 30,
          activities: [fixtureQuizActivity("fxa-2-2-q1", 30)],
        },
      ],
    },
  ],
};

// Module Player + activity-component fixture (§13.5 DESIGN.md) — one of EACH
// P1a activity type, all sized at the schema's documented minimum item count
// so e2e interaction scripts stay short. See the big comment above.
function fixtureAllP1aActivitiesModule(): ContentModule {
  return {
    id: "fxb-2-1",
    order: 1,
    title: "[fixture] Beta 2.1 (đủ 7 loại activity P1a)",
    track: "both",
    objective: ["[fixture] objective — trải nghiệm đủ 7 loại activity P1a"],
    theory: { source: "inline", value: "[fixture] theory" },
    xp: 30 * 7,
    activities: [
      {
        id: "fxb-2-1-reading",
        type: "reading",
        title: "[fixture] Đọc bài mở đầu",
        xp: 20,
        prompt: "[fixture] Đọc nội dung bên dưới rồi bấm Tiếp tục.",
        grading: { mode: "rule", passingScore: 0 },
        body: { source: "inline", value: "[fixture] Đây là bài đọc mẫu minh hoạ activity loại reading." },
      },
      fixtureQuizActivity("fxb-2-1-mcq", 30),
      {
        id: "fxb-2-1-flashcard",
        type: "flashcard",
        title: "[fixture] Lật thẻ ghi nhớ",
        xp: 20,
        prompt: "[fixture] Lật thẻ để xem định nghĩa.",
        grading: { mode: "rule", passingScore: 70 },
        cards: [{ id: "card-1", front: "[fixture] Thuật ngữ A", back: "[fixture] Định nghĩa A" }],
      },
      {
        id: "fxb-2-1-match",
        type: "quiz-match",
        title: "[fixture] Ghép nguyên tắc với định nghĩa",
        xp: 30,
        prompt: "[fixture] Ghép mỗi nguyên tắc với định nghĩa đúng.",
        grading: { mode: "rule", passingScore: 70 },
        pairs: [
          { id: "pair-1", left: "[fixture] Nguyên tắc A", right: "[fixture] Định nghĩa A" },
          { id: "pair-2", left: "[fixture] Nguyên tắc B", right: "[fixture] Định nghĩa B" },
        ],
      },
      {
        id: "fxb-2-1-order",
        type: "order-dnd",
        title: "[fixture] Sắp xếp thứ tự các bước",
        xp: 30,
        prompt: "[fixture] Sắp xếp các bước đúng thứ tự.",
        grading: { mode: "rule", passingScore: 70 },
        items: [
          { id: "step-1", label: "[fixture] Bước 1: Thiết kế" },
          { id: "step-2", label: "[fixture] Bước 2: Thực thi" },
        ],
      },
      {
        id: "fxb-2-1-ep",
        type: "ep-partition",
        title: "[fixture] Phân vùng tương đương",
        xp: 30,
        prompt: "[fixture] Gán mỗi giá trị vào đúng phân vùng.",
        grading: { mode: "rule", passingScore: 70 },
        domainDescription: "[fixture] Miền giá trị mẫu 1-100",
        partitions: [
          { id: "p-valid", label: "[fixture] Hợp lệ", valid: true },
          { id: "p-invalid", label: "[fixture] Không hợp lệ", valid: false },
        ],
        values: [
          { id: "v1", value: "[fixture] 50", partitionId: "p-valid" },
          { id: "v2", value: "[fixture] 150", partitionId: "p-invalid" },
        ],
      },
      {
        id: "fxb-2-1-bva",
        type: "bva-boundary",
        title: "[fixture] Phân loại giá trị biên",
        xp: 30,
        prompt: "[fixture] Phân loại từng giá trị biên là hợp lệ hay không.",
        grading: { mode: "rule", passingScore: 70 },
        fieldLabel: "[fixture] Tuổi",
        min: 18,
        max: 60,
        boundaryPoints: [
          { id: "min", label: "min", value: 18, valid: true },
          { id: "min-1", label: "min-1", value: 17, valid: false },
        ],
      },
    ],
  };
}

const planetBeta: Planet = {
  id: "planet-fixture-beta",
  slug: "planet-fixture-beta",
  order: 2,
  title: "[FIXTURE] Beta",
  subtitle: "[fixture] dev/test content graph — not real curriculum",
  theme: "fixture",
  badge: "badge-fixture-beta-complete",
  levels: [
    {
      id: "fx-beta-l1",
      order: 1,
      title: "[fixture] Beta / Level 1",
      objective: "[fixture] objective",
      modules: [
        {
          id: "fxb-1-1",
          order: 1,
          title: "[fixture] Beta 1.1 (track A)",
          track: "A",
          objective: ["[fixture] objective"],
          theory: { source: "inline", value: "[fixture] theory" },
          xp: 30,
          activities: [fixtureQuizActivity("fxb-1-1-q1", 30)],
        },
        {
          id: "fxb-1-2",
          order: 2,
          title: "[fixture] Beta 1.2 (track B)",
          track: "B",
          objective: ["[fixture] objective"],
          theory: { source: "inline", value: "[fixture] theory" },
          xp: 30,
          activities: [fixtureQuizActivity("fxb-1-2-q1", 30)],
        },
      ],
    },
    {
      id: "fx-beta-l2",
      order: 2,
      title: "[fixture] Beta / Level 2 (Module Player P1a fixture)",
      objective: "[fixture] objective",
      modules: [fixtureAllP1aActivitiesModule()],
    },
  ],
};

// Intentionally violates `PlanetSchema` (levels.min(1)) — that mismatch IS the
// "no content authored yet" signal (§6.5). Kept as a plain TS object (not
// parsed through `PlanetSchema.parse`) for exactly that reason; see the
// dedicated schema test asserting this fails validation on purpose.
const planetGammaComingSoon: Planet = {
  id: "planet-fixture-gamma-coming-soon",
  slug: "planet-fixture-gamma-coming-soon",
  order: 3,
  title: "[FIXTURE] Gamma (coming soon)",
  subtitle: "[fixture] no content authored yet",
  theme: "fixture",
  levels: [],
};

export const devFixtureContentGraph: Planet[] = [planetAlpha, planetBeta, planetGammaComingSoon];

// ---------------------------------------------------------------------------
// Badge metadata fixture (§15.2 DESIGN.md, 2026-07-09) — definitions for the
// badge ids actually referenced above (`planetAlpha.badge`,
// `fxa-2-2.badgeId`, `planetBeta.badge`). Deliberately does NOT cover every
// badge id that could ever exist in content (real curriculum will add many
// more in Phase 2/3) — the "id has no definition" fallback path
// (`resolveBadgeDefinition`) is covered by a dedicated unit test with a
// synthetic id instead, so it doesn't depend on this fixture ever being
// "incomplete" on purpose.
// ---------------------------------------------------------------------------
export const devFixtureBadgeDefinitions: BadgeDefinition[] = [
  {
    id: "badge-fixture-alpha-complete",
    name: "[fixture] Chinh phục Alpha",
    icon: "🪐",
    description: "[fixture] Hoàn thành toàn bộ module của Hành tinh Alpha.",
  },
  {
    id: "badge-fixture-alpha-level-2",
    name: "[fixture] Alpha — Cấp độ 2",
    icon: "⭐",
    description: "[fixture] Hoàn thành Level 2 của Hành tinh Alpha.",
  },
  {
    id: "badge-fixture-beta-complete",
    name: "[fixture] Chinh phục Beta",
    icon: "🎖️",
    description: "[fixture] Hoàn thành toàn bộ module của Hành tinh Beta.",
  },
];

// ---------------------------------------------------------------------------
// Checkpoint quiz fixture (§19 DESIGN.md, 2026-07-10) — matches the
// `checkpointId` ("cp-fixture-foundation") already used by `fxa-1-2` above
// and by `unlock.test.ts`/`activity-run.test.ts`, so those existing gate
// tests and the new checkpoint-taking flow share one consistent id.
// ---------------------------------------------------------------------------
export const devFixtureCheckpointQuizzes: Record<string, CheckpointQuiz> = {
  "cp-fixture-foundation": {
    id: "cp-fixture-foundation",
    title: "[fixture] Checkpoint nền tảng",
    passingScore: 70,
    questions: [
      {
        id: "cpq-1",
        text: "[fixture] Câu hỏi 1",
        options: [
          { id: "cpq-1-correct", text: "[fixture] Đáp án đúng", correct: true },
          { id: "cpq-1-wrong", text: "[fixture] Đáp án sai", correct: false },
        ],
      },
      {
        id: "cpq-2",
        text: "[fixture] Câu hỏi 2",
        options: [
          { id: "cpq-2-correct", text: "[fixture] Đáp án đúng", correct: true },
          { id: "cpq-2-wrong", text: "[fixture] Đáp án sai", correct: false },
        ],
      },
    ],
  },
};
