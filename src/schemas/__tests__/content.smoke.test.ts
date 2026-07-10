import { describe, expect, it } from "vitest";

import { BadgeDefinitionSchema, ModuleSchema, PlanetSchema } from "@/schemas/content";

// Smoke test — xác nhận content Zod schema parse đúng 1 module tối giản hợp lệ
// (loại `reading` + `quiz-mcq`, đại diện P1a) và reject payload thiếu field.
describe("content schema (smoke)", () => {
  it("parses a minimal valid module with P1a activities", () => {
    const moduleFixture = {
      id: "1.1.1",
      order: 1,
      title: "Giới thiệu QE",
      track: "both",
      objective: ["Hiểu vai trò QE trong SDLC"],
      theory: { source: "inline", value: "## Lý thuyết ngắn" },
      xp: 100,
      activities: [
        {
          id: "1.1.1-a1",
          type: "reading",
          title: "Đọc câu chuyện mở đầu",
          xp: 20,
          prompt: "Đọc và tiếp tục",
          grading: { mode: "rule", passingScore: 0 },
          body: { source: "inline", value: "Ngày xửa ngày xưa..." },
        },
        {
          id: "1.1.1-a2",
          type: "quiz-mcq",
          title: "Kiểm tra nhanh",
          xp: 30,
          prompt: "QE khác QA ở điểm nào?",
          grading: { mode: "rule", passingScore: 70 },
          multiple: false,
          options: [
            { id: "o1", text: "QE bao quát cả quy trình", correct: true },
            { id: "o2", text: "QE chỉ là kiểm thử thủ công", correct: false },
          ],
        },
      ],
    };

    const result = ModuleSchema.safeParse(moduleFixture);
    expect(result.success).toBe(true);
  });

  it("rejects a module missing required fields", () => {
    const result = ModuleSchema.safeParse({ id: "1.1.1" });
    expect(result.success).toBe(false);
  });

  it("rejects a planet with no levels", () => {
    const result = PlanetSchema.safeParse({
      id: "p1",
      slug: "planet-1",
      order: 1,
      title: "Hành tinh 1",
      subtitle: "Foundation",
      theme: "emerald",
      levels: [],
    });
    expect(result.success).toBe(false);
  });

  it("parses a minimal valid badge definition (§15.2 DESIGN.md)", () => {
    const result = BadgeDefinitionSchema.safeParse({
      id: "badge-newbie",
      name: "Tân binh QA",
      icon: "🏅",
      description: "Hoàn thành module đầu tiên.",
    });
    expect(result.success).toBe(true);
  });

  it("rejects a badge definition missing required fields", () => {
    const result = BadgeDefinitionSchema.safeParse({ id: "badge-newbie" });
    expect(result.success).toBe(false);
  });
});
