// Generic JSON-merge for the content-translation overlay mechanism
// (docs/DESIGN.md §51.2). Deliberately NOT schema-aware (no Zod involved
// here) — the caller (`loader.ts`) validates the MERGED result with the
// existing content schema, so this function only needs to implement the
// plain-JSON merge algorithm described in §51.2:
//
//   - `overlay` missing (`undefined`/`null`)              -> `base` untouched.
//   - both arrays                                          -> element matched
//       by `id` when the base element is an object with an `id` field
//       (`options[].id`, `cards[].id`, `pairs[].id`, ...); otherwise matched
//       by POSITION (plain string arrays like `objective`/`conditions`/
//       `actions`/`goals`/`template`/`requiredFields` — the overlay must keep
//       the same order/count for these).
//   - both plain objects                                   -> merge recursively
//       key-by-key, only for keys that exist in `base`; overlay-only keys are
//       ignored (never introduces a field the schema doesn't already expect).
//   - otherwise (primitives, or a type mismatch)            -> use `overlay`
//       only if it's the same JS type as `base` (and, for strings, non-empty);
//       fall back to `base` in every other case (missing, wrong type, or a
//       blank string meaning "not translated yet").
//
// A malformed overlay (unknown `id`, extra/missing array entries beyond
// what's matched) is silently ignored rather than throwing — see §51.2's
// noted limitation: this is only caught by reviewing content by eye/playing
// through the UI, not by schema validation (which runs on the merged output,
// not on the overlay in isolation).
export function applyLocaleOverlay(base: unknown, overlay: unknown): unknown {
  if (overlay === undefined || overlay === null) return base;

  if (Array.isArray(base) && Array.isArray(overlay)) {
    return mergeArray(base, overlay);
  }

  if (isPlainObject(base) && isPlainObject(overlay)) {
    return mergeObject(base, overlay);
  }

  // Primitive (string/number/boolean) or a type mismatch (e.g. base is an
  // object but overlay is a string) — only adopt `overlay` when it's the same
  // type as `base`, and (for strings specifically) non-empty, since an empty
  // string overlay means "not translated yet", not "translate to blank".
  if (typeof overlay === typeof base) {
    if (typeof overlay === "string" && overlay === "") return base;
    return overlay;
  }
  return base;
}

function mergeArray(base: unknown[], overlay: unknown[]): unknown[] {
  return base.map((baseItem, index) => {
    if (isPlainObject(baseItem) && "id" in baseItem) {
      const match = overlay.find((o) => isPlainObject(o) && o.id === baseItem.id);
      return match !== undefined ? applyLocaleOverlay(baseItem, match) : baseItem;
    }
    // No `id` field on the base element (a plain string/primitive array like
    // `objective`/`conditions`/`actions`/`goals`/`template`/`requiredFields`)
    // — match by position instead.
    return applyLocaleOverlay(baseItem, overlay[index]);
  });
}

function mergeObject(base: Record<string, unknown>, overlay: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = { ...base };
  for (const key of Object.keys(base)) {
    if (key in overlay) {
      result[key] = applyLocaleOverlay(base[key], overlay[key]);
    }
  }
  return result;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
