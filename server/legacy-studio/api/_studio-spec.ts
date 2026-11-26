import { getStudioOffer } from "../src/lib/studio-offers";

/** This is a normalized planning payload, not authorization to run code or charge money. */
export type StudioSpecInput = {
  briefType: "project" | "problem";
  selectedOffer: string;
  projectName?: string;
  projectType?: string;
  idea?: string;
  problemDescription?: string;
  desiredOutcome?: string;
  repositoryProvider: string;
  repositoryUrl: string;
  targetBranch: string;
  studioDetails: Record<string, string>;
};

function listed(value: string) {
  return value.split(/[\n,]+/).map((item) => item.trim()).filter(Boolean).slice(0,30);
}

export function createStudioSpecification(brief: StudioSpecInput) {
  const offer = getStudioOffer(brief.selectedOffer);
  const values = brief.studioDetails;
  const isBuild = brief.briefType === "project";
  const pageCaps: Record<string, number> = {
    landing: 1, website: 3, portfolio: 3, "business-website": 4,
  };
  const maxPages = offer && Object.prototype.hasOwnProperty.call(pageCaps, offer.id)
    ? pageCaps[offer.id] : null;
  return {
    schemaVersion: "ryzova.studio.spec.v1",
    stage: "quote_review_required",
    kind: isBuild ? "build" : "fix",
    package: {
      id: offer?.id || "unselected",
      title: offer?.name || "Custom brief",
      category: offer?.category || "custom",
      depth: offer?.briefDepth || "advanced",
      indicativePriceUsd: offer?.startingUsd ?? null,
      scope: offer?.scope || "Subject to written review",
      guardrails: {
        maxStandardPages: maxPages,
        firstVersionOnly: true,
        unlimitedFeatures: false,
        needsManualScopeReview: true,
      },
    },
    request: isBuild ? {
      projectName: brief.projectName || "",
      projectType: brief.projectType || offer?.projectType || "",
      goal: brief.idea || "",
      audience: values.audience || "",
      pagesOrSections: listed(values.sitePages || ""),
      contentProvided: values.siteContent || "",
      primaryAction: values.primaryAction || "",
      keyFeatures: values.featureDescription || "",
      userFlow: values.userFlow || "",
    } : {
      problem: brief.problemDescription || "",
      desiredResult: brief.desiredOutcome || "",
      currentBehavior: values.currentBehavior || "",
      reproductionSteps: values.reproductionSteps || "",
      safeErrorDetails: values.errorMessage || "",
      affectedFeatures: values.featureDescription || "",
    },
    design: isBuild ? {
      direction: values.visualStyle || "",
      references: listed(values.referenceLinks || ""),
    } : null,
    technical: {
      preferredStack: values.techStack || "",
      authentication: isBuild ? values.authentication || "" : null,
      dataNeeds: values.dataNeeds || "",
      integrations: values.integrations || "",
      constraints: values.constraints || "",
    },
    repository: {
      provider: brief.repositoryProvider || null,
      url: brief.repositoryUrl || null,
      preferredBranch: brief.targetBranch || null,
      accessGranted: false,
    },
    payment: { quoted: false, paid: false },
    execution: { approved: false, permitted: false },
  };
}
