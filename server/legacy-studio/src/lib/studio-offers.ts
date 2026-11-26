/** Indicative pilot prices — never use these values as an executable checkout quote. */
export type StudioTrack = "build" | "fix";
export type StudioCategory = "websites" | "apps" | "custom" | "repairs";
export type StudioBriefDepth = "quick" | "standard" | "advanced";
export type StudioOffer = {
  id: string;
  track: StudioTrack;
  category: StudioCategory;
  name: string;
  from: string;
  startingUsd: number | null;
  briefDepth: StudioBriefDepth;
  projectType: string;
  scope: string;
  details: string[];
};

export const studioOffers: StudioOffer[] = [
  {
    id: "landing", track: "build", category: "websites", name: "Quick Landing",
    from: "$5", startingUsd: 5, briefDepth: "quick", projectType: "Landing Page",
    scope: "One static, template-based landing page with content you supply.",
    details: ["One page / standard sections", "Responsive template styling", "No custom backend or integrations"],
  },
  {
    id: "website", track: "build", category: "websites", name: "Starter Website",
    from: "$10", startingUsd: 10, briefDepth: "quick", projectType: "Business Website",
    scope: "A simple 2–3-page template-based website.",
    details: ["Standard navigation and layout", "Supplied copy and imagery", "No dynamic database or user accounts"],
  },
  {
    id: "portfolio", track: "build", category: "websites", name: "Portfolio / Personal Site",
    from: "$15", startingUsd: 15, briefDepth: "quick", projectType: "Portfolio",
    scope: "A personal presentation site with a tailored visual style.",
    details: ["Portfolio or biography sections", "Responsive layout", "Links and simple calls to action"],
  },
  {
    id: "business-website", track: "build", category: "websites", name: "Business Website",
    from: "$25", startingUsd: 25, briefDepth: "quick", projectType: "Business Website",
    scope: "A small business presence with up to four standard pages.",
    details: ["Basic SEO metadata", "Contact form layout (delivery integration quoted separately)", "Responsive business styling"],
  },
  {
    id: "advanced-website", track: "build", category: "websites", name: "Advanced Website",
    from: "$40", startingUsd: 40, briefDepth: "standard", projectType: "Business Website",
    scope: "Custom sections, interactions or one limited third-party integration.",
    details: ["Tailored sections and styling", "A clearly scoped interaction", "API/provider charges excluded"],
  },
  {
    id: "interactive-app", track: "build", category: "apps", name: "Interactive Web App",
    from: "$60", startingUsd: 60, briefDepth: "standard", projectType: "Web Application",
    scope: "A narrowly scoped app with one central interactive workflow.",
    details: ["One core interaction", "Limited screens", "No unrestricted production infrastructure"],
  },
  {
    id: "mvp-lite", track: "build", category: "apps", name: "MVP Lite",
    from: "$80", startingUsd: 80, briefDepth: "standard", projectType: "Startup MVP",
    scope: "Prototype one key idea with a limited set of screens and features.",
    details: ["One testable product workflow", "Prototype-quality implementation", "Feature limits confirmed in the quote"],
  },
  {
    id: "saas-prototype", track: "build", category: "apps", name: "SaaS Prototype",
    from: "$100+", startingUsd: 100, briefDepth: "advanced", projectType: "SaaS Product",
    scope: "A scoped proof of concept — not a production-ready SaaS platform.",
    details: ["Agreed prototype features", "Private preview when build delivery is enabled", "Security and infrastructure are separately scoped"],
  },
  {
    id: "custom-build", track: "build", category: "custom", name: "Advanced Engineering",
    from: "Custom quote", startingUsd: null, briefDepth: "advanced", projectType: "Custom Software",
    scope: "Complex applications, production systems, AI integrations and advanced engineering.",
    details: ["Reviewed requirements and risks", "Written project quotation", "Milestones and handover requirements"],
  },
  {
    id: "small-fix", track: "fix", category: "repairs", name: "Small Bug or UI Fix",
    from: "$5+", startingUsd: 5, briefDepth: "quick", projectType: "Bug Fix",
    scope: "One clearly reproducible, limited-scope issue.",
    details: ["Reproduction details", "Narrow patch proposal", "Testing within scope"],
  },
  {
    id: "api-fix", track: "fix", category: "repairs", name: "API Troubleshooting",
    from: "$10+", startingUsd: 10, briefDepth: "quick", projectType: "API Fix",
    scope: "Diagnose a single endpoint or API integration error.",
    details: ["Endpoint and error investigation", "Scoped changes", "No credentials shared in the brief"],
  },
  {
    id: "ui-repair", track: "fix", category: "repairs", name: "UI / Responsive Repair",
    from: "$15+", startingUsd: 15, briefDepth: "quick", projectType: "UI Repair",
    scope: "Repair a focused layout or responsive display issue.",
    details: ["One screen or component", "Mobile / desktop checks", "No full redesign"],
  },
  {
    id: "integration", track: "fix", category: "repairs", name: "Integration Improvement",
    from: "$25+", startingUsd: 25, briefDepth: "standard", projectType: "Integration",
    scope: "Connect or improve one clearly scoped service integration.",
    details: ["Provider and permissions review", "Targeted change", "Basic verification"],
  },
  {
    id: "performance-fix", track: "fix", category: "repairs", name: "Performance Fix",
    from: "$40+", startingUsd: 40, briefDepth: "standard", projectType: "Performance",
    scope: "Investigate a clearly described loading, rendering or performance problem.",
    details: ["Measurement and diagnosis", "Limited optimization", "Before/after checks when possible"],
  },
  {
    id: "complex-debugging", track: "fix", category: "repairs", name: "Advanced Debugging",
    from: "$60+", startingUsd: 60, briefDepth: "advanced", projectType: "Advanced Repair",
    scope: "Investigate deeper multi-step bugs or behavior across components.",
    details: ["Technical diagnosis", "Scoped reproduction plan", "Risks and tests reviewed"],
  },
  {
    id: "custom-fix", track: "fix", category: "repairs", name: "Complex Repair / Modernization",
    from: "Custom quote", startingUsd: null, briefDepth: "advanced", projectType: "Custom Repair",
    scope: "Migrations, larger refactors or multi-part remediation.",
    details: ["Technical audit", "Written scope and risk assessment", "Milestone-based quotation"],
  },
];

export function getStudioOffer(id: unknown): StudioOffer | undefined {
  return typeof id === "string" ? studioOffers.find((offer) => offer.id === id) : undefined;
}
