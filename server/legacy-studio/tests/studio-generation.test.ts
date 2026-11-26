import { describe, expect, test } from "bun:test";
import {
  emptyStudioGeneration, isStudioGenerationUpdate, studioGenerationStages,
  updateStudioGeneration,
} from "../src/lib/studio-generation-progress";

describe("Studio live generation progress", () => {
  test("counts only server-confirmed stages, not elapsed time or active steps", () => {
    let state = emptyStudioGeneration;
    state = updateStudioGeneration(state, { type: "progress", stage: "brief", status: "complete" });
    expect(state.completed).toEqual(["brief"]);
    expect(state.phase).toBe("running");
    state = updateStudioGeneration(state, { type: "progress", stage: "plan", status: "active" });
    expect(state.completed.length).toBe(1);
    state = updateStudioGeneration(state, { type: "progress", stage: "plan", status: "complete" });
    expect(state.completed).toEqual(["brief", "plan"]);
  });

  test("rejects skipped, duplicated and out-of-order completed milestones", () => {
    let state = updateStudioGeneration(emptyStudioGeneration, {
      type: "progress", stage: "generate", status: "complete",
    });
    expect(state.completed).toHaveLength(0);
    state = updateStudioGeneration(state, { type: "progress", stage: "brief", status: "complete" });
    state = updateStudioGeneration(state, { type: "progress", stage: "brief", status: "complete" });
    expect(state.completed).toEqual(["brief"]);
    state = updateStudioGeneration(state, { type: "complete", artifact: {} });
    expect(state.phase).toBe("error");
    expect(state.completed).toEqual(["brief"]);
  });

  test("marks preview complete only after all four earlier checkpoints and terminal artifact", () => {
    let state = emptyStudioGeneration;
    for (const stage of studioGenerationStages.slice(0, -1)) {
      state = updateStudioGeneration(state, { type: "progress", stage, status: "active" });
      state = updateStudioGeneration(state, { type: "progress", stage, status: "complete" });
    }
    expect(state.completed.length).toBe(4);
    state = updateStudioGeneration(state, { type: "progress", stage: "preview", status: "active" });
    expect(state.completed).not.toContain("preview");
    state = updateStudioGeneration(state, { type: "complete", artifact: { files: [] } });
    expect(state.phase).toBe("complete");
    expect(state.completed).toEqual([...studioGenerationStages]);
  });

  test("error ends generation, preserves verified ticks and cannot be overwritten by late events", () => {
    let state = updateStudioGeneration(emptyStudioGeneration, { type: "progress", stage: "brief", status: "complete" });
    state = updateStudioGeneration(state, { type: "error", error: "Model unavailable" });
    expect(state.phase).toBe("error");
    expect(state.completed.length).toBe(1);
    const late = updateStudioGeneration(state, { type: "progress", stage: "plan", status: "complete" });
    expect(late).toEqual(state);
  });

  test("validates event shape before updating progress", () => {
    expect(isStudioGenerationUpdate({ type: "progress", stage: "brief", status: "complete" })).toBe(true);
    expect(isStudioGenerationUpdate({ type: "progress", stage: "generate", status: "imaginary" })).toBe(false);
    expect(isStudioGenerationUpdate({ type: "progress", stage: "billing", status: "complete" })).toBe(false);
    expect(isStudioGenerationUpdate({ type: "error", error: "Service unavailable" })).toBe(true);
    expect(isStudioGenerationUpdate({ type: "complete", artifact: null })).toBe(false);
  });
});
