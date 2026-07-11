import { describe, expect, it } from "vitest";

import { SandboxQueueFullError, withSandboxSlot } from "../concurrency";

/** A controllable "sandbox run" — resolves only when `release()` is called,
 * so tests can precisely control how many are "in flight" at once. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

describe("withSandboxSlot", () => {
  it("runs a single call straight through", async () => {
    const result = await withSandboxSlot(async () => 42);
    expect(result).toBe(42);
  });

  it("allows up to 3 concurrent calls to run at once without queuing", async () => {
    let concurrentCount = 0;
    let maxObserved = 0;
    const gates = Array.from({ length: 3 }, () => deferred<void>());

    const runs = gates.map((gate, i) =>
      withSandboxSlot(async () => {
        concurrentCount++;
        maxObserved = Math.max(maxObserved, concurrentCount);
        await gate.promise;
        concurrentCount--;
        return i;
      })
    );

    // Give every call a chance to reach its own gate before releasing any.
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(maxObserved).toBe(3);

    gates.forEach((g) => g.resolve());
    const results = await Promise.all(runs);
    expect(results).toEqual([0, 1, 2]);
  });

  it("queues a 4th concurrent call until a slot frees up, and never exceeds 3 running at once", async () => {
    let concurrentCount = 0;
    let maxObserved = 0;
    const gates = Array.from({ length: 4 }, () => deferred<void>());
    const started: number[] = [];

    const runs = gates.map((gate, i) =>
      withSandboxSlot(async () => {
        started.push(i);
        concurrentCount++;
        maxObserved = Math.max(maxObserved, concurrentCount);
        await gate.promise;
        concurrentCount--;
        return i;
      })
    );

    await new Promise((resolve) => setTimeout(resolve, 10));
    // Only the first 3 should have started — the 4th is queued.
    expect(started).toEqual([0, 1, 2]);
    expect(maxObserved).toBe(3);

    // Release the first — the 4th should now be able to start.
    gates[0].resolve();
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(started).toEqual([0, 1, 2, 3]);
    expect(maxObserved).toBe(3); // never exceeded 3, even during handoff

    gates[1].resolve();
    gates[2].resolve();
    gates[3].resolve();
    const results = await Promise.all(runs);
    expect(results).toEqual([0, 1, 2, 3]);
  });

  it("releases a slot (does not leak it) even when the wrapped function throws", async () => {
    await expect(
      withSandboxSlot(async () => {
        throw new Error("boom");
      })
    ).rejects.toThrow("boom");

    // If the slot had leaked, this run would hang forever waiting in queue —
    // asserting it resolves promptly proves the slot was released.
    const result = await withSandboxSlot(async () => "ok");
    expect(result).toBe("ok");
  });

  it("rejects with SandboxQueueFullError once the queue itself is full, instead of growing it forever", async () => {
    // 3 running + 20 queued = 23 in flight before the 24th should be rejected.
    const gates = Array.from({ length: 23 }, () => deferred<void>());
    const runs = gates.map((gate) => withSandboxSlot(async () => gate.promise));

    await new Promise((resolve) => setTimeout(resolve, 10));

    await expect(withSandboxSlot(async () => "should be rejected")).rejects.toThrow(SandboxQueueFullError);

    gates.forEach((g) => g.resolve());
    await Promise.all(runs);
  });
});
