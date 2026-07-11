// ---------------------------------------------------------------------------
// In-memory concurrency limiter for sandbox runs (docs/DESIGN.md §27.5) — a
// simple counting semaphore + bounded FIFO queue, no external dependency.
//
// LIMITATION (documented per §27.5, not a bug to "fix" at this project's
// current scale): this state lives in a single Node process's memory. It
// only protects ONE running app instance from being overwhelmed by
// concurrent Docker container creation — it does NOT coordinate across
// multiple horizontally-scaled instances. Revisit (e.g. a Redis-backed
// token bucket, or moving sandbox execution to a dedicated queue-backed
// service) before scaling this out.
// ---------------------------------------------------------------------------

const MAX_CONCURRENT_RUNS = 3;
const MAX_QUEUE_DEPTH = 20;

let active = 0;
const queue: Array<() => void> = [];

export class SandboxQueueFullError extends Error {
  constructor() {
    super("Sandbox is at capacity — too many queued requests. Please try again shortly.");
    this.name = "SandboxQueueFullError";
  }
}

/**
 * Runs `fn` once a sandbox "slot" is available (at most `MAX_CONCURRENT_RUNS`
 * concurrently across the whole process). Callers beyond that limit await
 * their turn in a FIFO queue capped at `MAX_QUEUE_DEPTH` — beyond that, this
 * throws `SandboxQueueFullError` immediately (callers should map that to
 * HTTP 503) instead of growing the queue unboundedly.
 *
 * One call to `fn` is treated as ONE logical unit of sandbox work regardless
 * of how many containers it creates internally (the `code-sandbox` route
 * runs 2 sequential Docker containers — correct impl + buggy impl — inside a
 * single `withSandboxSlot` call, not 2 separate slots) — this keeps the
 * total container count bounded by `MAX_CONCURRENT_RUNS` and avoids any risk
 * of a single request needing to acquire more than one slot at once.
 */
export async function withSandboxSlot<T>(fn: () => Promise<T>): Promise<T> {
  await acquire();
  try {
    return await fn();
  } finally {
    release();
  }
}

/**
 * `active` is only ever incremented here (fast path) or implicitly "carried
 * over" by `release()` handing a slot directly to the next queued waiter
 * (slow path) — it is deliberately NEVER decremented-then-independently-
 * re-incremented across an `await` boundary. Doing the naive
 * "decrement on release, let everyone re-check `active` on their own" would
 * open a real race window: between `active--` and a woken queued caller's
 * own resumed `active++` (which only runs as a microtask, not
 * synchronously), a BRAND NEW caller arriving in that window could observe
 * `active < MAX_CONCURRENT_RUNS` and slip in too, briefly exceeding the
 * limit. Handing off ownership directly (via `release()` below) closes that
 * window entirely — there is no in-between state where the slot looks free
 * to two callers at once.
 */
function acquire(): Promise<void> {
  if (active < MAX_CONCURRENT_RUNS) {
    active++;
    return Promise.resolve();
  }
  if (queue.length >= MAX_QUEUE_DEPTH) {
    return Promise.reject(new SandboxQueueFullError());
  }
  return new Promise<void>((resolve) => queue.push(resolve));
}

function release(): void {
  const next = queue.shift();
  if (next) {
    // Hand the slot directly to the next waiter — `active` stays the same
    // (the slot never looked "free" in between).
    next();
  } else {
    active--;
  }
}

/** Test-only introspection — never used by production code. */
export function __getSandboxConcurrencyStateForTests() {
  return { active, queueDepth: queue.length, maxConcurrentRuns: MAX_CONCURRENT_RUNS, maxQueueDepth: MAX_QUEUE_DEPTH };
}
