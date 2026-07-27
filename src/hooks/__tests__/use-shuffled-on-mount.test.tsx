import { describe, expect, it, vi } from "vitest";
import { render } from "@testing-library/react";

import { useShuffledOnMount } from "../use-shuffled-on-mount";

function Probe<T>({ items, onRender }: { items: T[]; onRender: (order: T[]) => void }) {
  const order = useShuffledOnMount(items);
  onRender(order);
  return null;
}

describe("useShuffledOnMount", () => {
  it("renders the original order first (SSR-safe), then re-renders with a shuffled permutation after mount", () => {
    const renders: number[][] = [];
    render(<Probe items={[1, 2, 3, 4, 5]} onRender={(o) => renders.push([...o])} />);

    expect(renders[0]).toEqual([1, 2, 3, 4, 5]);
    expect(renders.length).toBeGreaterThanOrEqual(2);
    expect(renders.at(-1)!.slice().sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5]);
  });

  it("shuffles via Fisher-Yates using Math.random", () => {
    const randomSpy = vi.spyOn(Math, "random").mockReturnValue(0);

    const renders: number[][] = [];
    render(<Probe items={[1, 2, 3, 4]} onRender={(o) => renders.push([...o])} />);

    // Fisher-Yates with random() always 0 -> j = 0 for every step:
    // i=3: swap(3,0) [1,2,3,4] -> [4,2,3,1]
    // i=2: swap(2,0) -> [3,2,4,1]
    // i=1: swap(1,0) -> [2,3,4,1]
    expect(renders.at(-1)).toEqual([2, 3, 4, 1]);

    randomSpy.mockRestore();
  });

  it("does not drop or duplicate items when shuffling", () => {
    const renders: string[][] = [];
    render(<Probe items={["a", "b", "c"]} onRender={(o) => renders.push([...o])} />);

    expect(renders.at(-1)!.slice().sort()).toEqual(["a", "b", "c"]);
  });
});
