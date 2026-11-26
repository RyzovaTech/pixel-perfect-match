export type StudioGitProvider = "" | "github" | "gitlab" | "codeberg";
export type StudioDeliveryInputTarget = {
  provider: StudioGitProvider;
  repositoryUrl: string;
  proposedBranch: string;
};
export type StudioDeliveryTarget =
  | { mode: "zip_only"; provider: null; repository: null; proposedBranch: null }
  | { mode: "proposed_pull_request"; provider: Exclude<StudioGitProvider, "">; repository: string; proposedBranch: string };

const hosts = { github: "github.com", gitlab: "gitlab.com", codeberg: "codeberg.org" } as const;
const validSegment = /^[A-Za-z0-9_][A-Za-z0-9_.-]{0,99}$/;

/**
 * Information-only target parser. Does not authenticate with any Git provider,
 * clone code or authorize pushes.
 */
export function parseStudioDeliveryTarget(input: unknown): StudioDeliveryTarget {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new Error("Choose a ZIP export or a repository target.");
  }
  const fields = input as Record<string, unknown>;
  const provider = fields.provider;
  const rawUrl = fields.repositoryUrl;
  const rawBranch = fields.proposedBranch;
  if (typeof provider !== "string" || typeof rawUrl !== "string" ||
      typeof rawBranch !== "string" || rawUrl.length > 500 || rawBranch.length > 120) {
    throw new Error("Invalid delivery fields.");
  }
  if (provider === "") {
    if (rawUrl.trim() || rawBranch.trim()) {
      throw new Error("Choose a provider for repository delivery.");
    }
    return { mode: "zip_only", provider: null, repository: null, proposedBranch: null };
  }
  if (provider !== "github" && provider !== "gitlab" && provider !== "codeberg") {
    throw new Error("Only GitHub, GitLab and Codeberg are supported.");
  }
  let parsed: URL;
  try { parsed = new URL(rawUrl.trim()); }
  catch { throw new Error("Enter an HTTPS repository URL."); }
  if (parsed.protocol !== "https:" || parsed.host !== hosts[provider] ||
      parsed.username || parsed.password || parsed.search || parsed.hash) {
    throw new Error("Use a clean HTTPS URL from the chosen Git provider without passwords or query strings.");
  }
  if (/%|\\|\s/.test(parsed.pathname)) {
    throw new Error("Repository paths cannot contain escapes, spaces or backslashes.");
  }
  const rawSegments = parsed.pathname.replace(/\/$/, "").split("/").filter(Boolean);
  if (rawSegments.length < 2 || rawSegments.length > (provider === "gitlab" ? 8 : 2)) {
    throw new Error("Expected an organization and repository name.");
  }
  const segments = [...rawSegments];
  const last = segments.length - 1;
  segments[last] = segments[last].replace(/\.git$/i, "");
  if (segments.some((segment) => !validSegment.test(segment) || segment === "." || segment === ".." || segment.endsWith(".lock"))) {
    throw new Error("Repository path has unsupported characters.");
  }
  const branch = rawBranch.trim();
  if (!/^ryzova\/[A-Za-z0-9][A-Za-z0-9._/-]{0,85}$/.test(branch) ||
      branch.includes("..") || branch.includes("//") || branch.endsWith("/") ||
      branch.split("/").some((part) => part.endsWith(".lock") || part.startsWith(".") || part.endsWith(".")) ||
      branch.includes("@{")) {
    throw new Error("Use an isolated branch such as ryzova/studio-preview. Protected default branches are not supported.");
  }
  return {
    mode: "proposed_pull_request",
    provider,
    repository: `https://${hosts[provider]}/${segments.join("/")}`,
    proposedBranch: branch,
  };
}
