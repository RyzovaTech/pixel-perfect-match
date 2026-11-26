import { describe, expect, test } from "bun:test";
import { parseStudioDeliveryTarget } from "../src/lib/studio-delivery-target";
import { makeStudioDeliveryDraft } from "../api/_studio-delivery-draft";

const target = { provider: "github", repositoryUrl: "https://github.com/example/demo", proposedBranch: "ryzova/studio-preview" };
const files = [
  { name: "index.html", content: '<!doctype html><html><body>Example</body></html>' },
  { name: "README.md", content: "Internal preview, no customer delivery." },
];

describe("Studio Phase 4 repo target validation", () => {
  test("supports ZIP only with no provider or branch", () => {
    expect(parseStudioDeliveryTarget({ provider: "", repositoryUrl: "", proposedBranch: "" }))
      .toEqual({ mode: "zip_only", provider: null, repository: null, proposedBranch: null });
  });

  test("normalizes only supported Git provider URLs and isolated branches", () => {
    expect(parseStudioDeliveryTarget(target).repository).toBe("https://github.com/example/demo");
    expect(parseStudioDeliveryTarget({
      provider: "gitlab", repositoryUrl: "https://gitlab.com/group/team/repo.git", proposedBranch: "ryzova/fix-1",
    }).repository).toBe("https://gitlab.com/group/team/repo");
    expect(parseStudioDeliveryTarget({
      provider: "codeberg", repositoryUrl: "https://codeberg.org/team/site", proposedBranch: "ryzova/website",
    }).mode).toBe("proposed_pull_request");
  });

  test("rejects foreign hosts, credentials, URL query parameters and unsafe branches", () => {
    for (const repositoryUrl of [
      "https://github.com.evil.example/team/repo",
      "https://user:pass@github.com/team/repo",
      "https://github.com/team/repo?token=secret",
      "http://github.com/team/repo",
      "https://github.com/team/%2e%2e/repo",
      "https://github.com/team/repo/extra",
    ]) {
      expect(() => parseStudioDeliveryTarget({ ...target, repositoryUrl })).toThrow();
    }
    for (const proposedBranch of ["main", "master", "ryzova/../main", "ryzova//test", "ryzova/x.lock", "ryzova/a.lock/sub", "ryzova/.hidden", "ryzova/"]) {
      expect(() => parseStudioDeliveryTarget({ ...target, proposedBranch })).toThrow();
    }
  });
});

describe("Studio Phase 4 locked delivery manifests", () => {
  function draft(contents = files) {
    return makeStudioDeliveryDraft({
      packageId: "landing", artifactKind: "static_website", files: contents,
      staffPreviewReviewed: true, target,
    });
  }

  test("produces a deterministic SHA256 inventory without leaking source content", () => {
    const a = draft(files);
    const b = draft([...files].reverse());
    expect(a.bundleSha256).toBe(b.bundleSha256);
    expect(a.bundleSha256).toMatch(/^[a-f0-9]{64}$/);
    expect(a.files.length).toBe(2);
    expect(a.files.every((file) => /^[a-f0-9]{64}$/.test(file.sha256))).toBe(true);
    expect(JSON.stringify(a)).not.toContain("<!doctype html>");
    expect(a.status).toBe("not_authorized_for_delivery");
    expect(a.gates.deliveryAuthorized).toBe(false);
    expect(a.gates.finalPaymentVerified).toBe(false);
    expect(a.gates.customerPreviewApproved).toBe(false);
    expect(a.gates.repositoryAccessGranted).toBe(false);
  });

  test("rejects dangerous file names, duplicates, and credential-bearing sources", () => {
    for (const path of ["../secret.txt", ".env", "src/.env", ".github/workflows/deploy.yml", "src/../hi.ts", "C:\\secrets.txt"]) {
      expect(() => draft([{ name: path, content: "test" }])).toThrow();
    }
    expect(() => draft([{ name: "index.html", content: "A" }, { name: "INDEX.HTML", content: "B" }])).toThrow();
    expect(() => draft([{ name: "index.html", content: "ghp_0123456789ABCDEFGHIJKLMNPQRSTUV" }])).toThrow();
  });

  test("never upgrades staff review into an authorization or payment receipt", () => {
    const document = makeStudioDeliveryDraft({
      packageId: "small-fix", artifactKind: "fix_proposal",
      files: [{ name: "src/example.ts", content: "export const value = 2;" }],
      target: { provider: "", repositoryUrl: "", proposedBranch: "" },
      staffPreviewReviewed: true,
      finalPaymentVerified: true, customerPreviewApproved: true, deliveryAuthorized: true,
    });
    expect(document.staffPreviewReviewed).toBe(true);
    expect(Object.values(document.gates).every((value) => value === false)).toBe(true);
  });
});
