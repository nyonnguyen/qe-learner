import { describe, expect, it } from "vitest";

import { applyLocaleOverlay } from "../locale-overlay";

describe("applyLocaleOverlay", () => {
  it("returns base untouched when overlay is undefined or null", () => {
    const base = { title: "Xin chào", xp: 100 };
    expect(applyLocaleOverlay(base, undefined)).toEqual(base);
    expect(applyLocaleOverlay(base, null)).toEqual(base);
  });

  it("merges a plain object key-by-key, only for keys overlay actually provides", () => {
    const base = { id: "m1", title: "Xin chào", xp: 100, objective: ["a", "b"] };
    const overlay = { title: "Hello" };
    expect(applyLocaleOverlay(base, overlay)).toEqual({
      id: "m1",
      title: "Hello",
      xp: 100,
      objective: ["a", "b"],
    });
  });

  it("falls back to base when overlay is missing a field entirely (no field = not translated yet)", () => {
    const base = { title: "Xin chào", prompt: "Trả lời câu hỏi" };
    const overlay = { title: "Hello" };
    const result = applyLocaleOverlay(base, overlay) as typeof base;
    expect(result.prompt).toBe("Trả lời câu hỏi");
  });

  it("merges arrays of objects matched by id, recursively", () => {
    const base = {
      options: [
        { id: "o1", text: "Đúng" },
        { id: "o2", text: "Sai" },
      ],
    };
    const overlay = {
      options: [{ id: "o2", text: "False" }],
    };
    expect(applyLocaleOverlay(base, overlay)).toEqual({
      options: [
        { id: "o1", text: "Đúng" },
        { id: "o2", text: "False" },
      ],
    });
  });

  it("ignores an overlay array item whose id doesn't match anything in base", () => {
    const base = {
      options: [{ id: "o1", text: "Đúng" }],
    };
    const overlay = {
      options: [
        { id: "o1", text: "Correct" },
        { id: "unknown-id-does-not-exist", text: "Ghost" },
      ],
    };
    expect(applyLocaleOverlay(base, overlay)).toEqual({
      options: [{ id: "o1", text: "Correct" }],
    });
  });

  it("keeps a base array item unchanged when no overlay item matches its id", () => {
    const base = {
      options: [
        { id: "o1", text: "Đúng" },
        { id: "o2", text: "Sai" },
      ],
    };
    const overlay = {
      options: [{ id: "o1", text: "Correct" }],
    };
    expect(applyLocaleOverlay(base, overlay)).toEqual({
      options: [
        { id: "o1", text: "Correct" },
        { id: "o2", text: "Sai" },
      ],
    });
  });

  it("merges plain string arrays (no id field) by POSITION, e.g. `objective`", () => {
    const base = { objective: ["Hiểu khái niệm A", "Áp dụng B", "Thực hành C"] };
    const overlay = { objective: ["Understand concept A", "Apply B"] };
    // Overlay only translated the first 2 positions — 3rd stays Vietnamese.
    expect(applyLocaleOverlay(base, overlay)).toEqual({
      objective: ["Understand concept A", "Apply B", "Thực hành C"],
    });
  });

  it("falls back to base for a blank-string overlay entry (empty string = not translated yet)", () => {
    const base = { title: "Xin chào" };
    const overlay = { title: "" };
    expect(applyLocaleOverlay(base, overlay)).toEqual({ title: "Xin chào" });
  });

  it("falls back to base when overlay value has a different primitive type", () => {
    const base = { xp: 100 };
    const overlay = { xp: "100" };
    expect(applyLocaleOverlay(base, overlay)).toEqual({ xp: 100 });
  });

  it("merges nested structures end-to-end (module-shaped fixture)", () => {
    const base = {
      id: "1.1.1",
      title: "Kiểm thử là gì",
      objective: ["Hiểu định nghĩa", "Phân biệt QA/QC"],
      theory: { source: "inline", value: "Nội dung lý thuyết" },
      activities: [
        {
          id: "1.1.1-a1",
          type: "multiple-choice",
          title: "Câu hỏi 1",
          options: [
            { id: "a", text: "Đáp án A" },
            { id: "b", text: "Đáp án B" },
          ],
        },
      ],
    };
    const overlay = {
      title: "What is Testing",
      objective: ["Understand the definition"],
      theory: { value: "Theory content" },
      activities: [
        {
          id: "1.1.1-a1",
          title: "Question 1",
          options: [{ id: "b", text: "Answer B" }],
        },
      ],
    };

    expect(applyLocaleOverlay(base, overlay)).toEqual({
      id: "1.1.1",
      title: "What is Testing",
      objective: ["Understand the definition", "Phân biệt QA/QC"],
      theory: { source: "inline", value: "Theory content" },
      activities: [
        {
          id: "1.1.1-a1",
          type: "multiple-choice",
          title: "Question 1",
          options: [
            { id: "a", text: "Đáp án A" },
            { id: "b", text: "Answer B" },
          ],
        },
      ],
    });
  });
});
