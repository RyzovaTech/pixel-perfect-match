export const studioGenerationStages = [
  "brief", "plan", "generate", "validate", "preview",
] as const;

export type StudioGenerationStage = (typeof studioGenerationStages)[number];
export type StudioGenerationMode = "build" | "fix";
export type StudioGenerationPhase = "idle" | "running" | "complete" | "error";

export type StudioGenerationProgress = {
  phase: StudioGenerationPhase;
  completed: StudioGenerationStage[];
  active: StudioGenerationStage | null;
  detail: string;
};

export type StudioGenerationUpdate =
  | { type: "progress"; stage: StudioGenerationStage; status: "active" | "complete"; detail?: string }
  | { type: "complete"; artifact: unknown }
  | { type: "error"; error?: string };

export const emptyStudioGeneration: StudioGenerationProgress = {
  phase: "idle", completed: [], active: null, detail: "",
};

export const studioGenerationCopy: Record<StudioGenerationMode, Record<StudioGenerationStage, {
  title: string; description: string;
}>> = {
  build: {
    brief: { title: "Brief checked", description: "Package and project details" },
    plan: { title: "Preparing blueprint", description: "Layout, content and site structure" },
    generate: { title: "Creating website", description: "HTML/CSS and scoped pages" },
    validate: { title: "Safety checks", description: "Static document integrity (not full tests)" },
    preview: { title: "Preview ready", description: "View your generated draft" },
  },
  fix: {
    brief: { title: "Issue checked", description: "Error and target file details" },
    plan: { title: "AI repair proposal", description: "Preparing a suggested patch" },
    generate: { title: "Packaging proposal", description: "Source and review notes" },
    validate: { title: "Safety review", description: "Structure checked; tests not run" },
    preview: { title: "Source review ready", description: "Inspect the suggested changes" },
  },
};

export function isStudioGenerationUpdate(input: unknown): input is StudioGenerationUpdate {
  if (!input || typeof input !== "object" || Array.isArray(input)) return false;
  const update = input as Record<string, unknown>;
  if (update.type === "progress") {
    return studioGenerationStages.includes(update.stage as StudioGenerationStage) &&
      (update.status === "active" || update.status === "complete") &&
      (update.detail === undefined || typeof update.detail === "string");
  }
  if (update.type === "complete") return Boolean(update.artifact && typeof update.artifact === "object");
  if (update.type === "error") return update.error === undefined || typeof update.error === "string";
  return false;
}

/** Only advance ticks in their actual backend-confirmed order; no timer-based percentages. */
export function updateStudioGeneration(
  progress: StudioGenerationProgress,
  update: StudioGenerationUpdate,
): StudioGenerationProgress {
  if (progress.phase === "complete" || progress.phase === "error") return progress;
  if (update.type === "error") {
    return { ...progress, phase: "error", active: null,
      detail: (update.error || "Generation interrupted. Please retry.").slice(0, 180) };
  }
  if (update.type === "complete") {
    if (progress.completed.length !== studioGenerationStages.length - 1 ||
        progress.active !== "preview") {
      return { ...progress, phase: "error", active: null,
        detail: "The generator returned an incomplete progress sequence." };
    }
    return { phase: "complete", completed: [...studioGenerationStages], active: null,
      detail: "Draft received. You can open the preview below." };
  }

  const index = studioGenerationStages.indexOf(update.stage);
  if (update.status === "complete") {
    if (index !== progress.completed.length) return progress;
    return { ...progress, phase: "running", completed: [...progress.completed, update.stage],
      active: null, detail: (update.detail || "").slice(0, 180) };
  }
  if (index !== progress.completed.length) return progress;
  return { ...progress, phase: "running", active: update.stage,
    detail: (update.detail || "").slice(0, 180) };
}
